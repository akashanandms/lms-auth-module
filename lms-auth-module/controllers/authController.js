// controllers/authController.js
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const bcrypt = require('bcryptjs');

const User = require('../models/User');
const sendEmail = require('../utils/sendEmail');

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

function signJWT(user) {
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1d' });
}

/** Register (local) */
exports.register = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    if (!name || !email || !password) return res.status(400).json({ message: 'name, email and password required' });

    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ message: 'Email already registered' });

    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email,
      password: hashed,
      role: role || 'student',
      provider: 'local',
      isVerified: false
    });

    // create email verification token (raw token sent to user; hashed saved)
    const rawToken = crypto.randomBytes(32).toString('hex');
    user.emailVerifyToken = crypto.createHash('sha256').update(rawToken).digest('hex');
    user.emailVerifyExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await user.save();

    const verifyUrl = `${process.env.FRONTEND_BASE_URL}/verify-email?token=${rawToken}&email=${encodeURIComponent(email)}`;

    await sendEmail({
      to: email,
      subject: 'Verify your email',
      html: `<p>Hi ${user.name},</p>
             <p>Click to verify your email: <a href="${verifyUrl}">Verify Email</a></p>
             <p>This link expires in 1 hour.</p>`
    });

    return res.status(201).json({ message: 'Registered. Check email to verify.' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
};

/** Verify email */
exports.verifyEmail = async (req, res) => {
  try {
    const { token, email } = req.body; // accepts JSON body { token, email }
    if (!token || !email) return res.status(400).json({ message: 'token and email required' });

    const hashed = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      email,
      emailVerifyToken: hashed,
      emailVerifyExpires: { $gt: new Date() }
    }).select('+emailVerifyToken +emailVerifyExpires');

    if (!user) return res.status(400).json({ message: 'Invalid or expired verification token' });

    user.isVerified = true;
    user.emailVerifyToken = undefined;
    user.emailVerifyExpires = undefined;
    await user.save();

    return res.json({ message: 'Email verified successfully' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
};

/** Login (local) */
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'email and password required' });

    const user = await User.findOne({ email }).select('+password +isVerified');
    if (!user) return res.status(404).json({ message: 'User not found' });

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(400).json({ message: 'Invalid credentials' });

    if (!user.isVerified) return res.status(403).json({ message: 'Please verify your email first' });

    const token = signJWT(user);
    return res.json({ token, role: user.role });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
};

/** Forgot password */
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'email required' });

    const user = await User.findOne({ email });
    if (user) {
      const raw = crypto.randomBytes(32).toString('hex');
      user.resetPasswordToken = crypto.createHash('sha256').update(raw).digest('hex');
      user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
      await user.save();

      const resetUrl = `${process.env.FRONTEND_BASE_URL}/reset-password?token=${raw}&email=${encodeURIComponent(email)}`;
      await sendEmail({
        to: email,
        subject: 'Reset your password',
        html: `<p>Click to reset password: <a href="${resetUrl}">Reset password</a></p>
               <p>This link expires in 15 minutes.</p>`
      });
    }
    // Always return generic message
    return res.json({ message: 'If that email exists, a reset link has been sent.' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
};

/** Reset password */
exports.resetPassword = async (req, res) => {
  try {
    const { token, email, newPassword } = req.body;
    if (!token || !email || !newPassword) return res.status(400).json({ message: 'token, email, newPassword required' });

    const hashed = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      email,
      resetPasswordToken: hashed,
      resetPasswordExpires: { $gt: new Date() }
    }).select('+resetPasswordToken +resetPasswordExpires');

    if (!user) return res.status(400).json({ message: 'Invalid or expired reset token' });

    user.password = await bcrypt.hash(newPassword, 10);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    return res.json({ message: 'Password reset successful' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
};

/** Google Sign-In */
exports.googleSignIn = async (req, res) => {
  try {
    const { idToken } = req.body;
    if (!idToken) return res.status(400).json({ message: 'idToken required' });

    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID
    });

    const payload = ticket.getPayload();
    const googleId = payload.sub;
    const email = (payload.email || '').toLowerCase();
    const name = payload.name || email.split('@')[0];

    // try to find user by providerId first
    let user = await User.findOne({ provider: 'google', providerId: googleId });
    if (!user) {
      // if local user exists with same email, link accounts
      user = await User.findOne({ email });
      if (user) {
        user.provider = 'google';
        user.providerId = googleId;
        user.isVerified = true;
      } else {
        user = new User({
          name,
          email,
          password: crypto.randomBytes(24).toString('hex'), // not used
          provider: 'google',
          providerId: googleId,
          isVerified: true,
          role: 'student'
        });
      }
      await user.save();
    }

    const token = signJWT(user);
    return res.json({ token, role: user.role });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
};
