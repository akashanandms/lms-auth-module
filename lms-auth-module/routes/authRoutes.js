// routes/authRoutes.js
const express = require('express');
const router = express.Router();

const {
  register,
  verifyEmail,
  login,
  forgotPassword,
  resetPassword,
  googleSignIn
} = require('../controllers/authController');

const { protect, allowRoles } = require('../middleware/authMiddleware');
const { authLimiter } = require('../middleware/limiters');

// Public
router.post('/register', authLimiter, register);
router.post('/verify-email', verifyEmail); // body: { token, email }
router.post('/login', authLimiter, login);
router.post('/forgot-password', authLimiter, forgotPassword);
router.post('/reset-password', authLimiter, resetPassword);
router.post('/google', authLimiter, googleSignIn);

// Example protected routes
router.get('/student-dashboard', protect, allowRoles('student'), (req, res) => res.json({ message: 'Welcome Student' }));
router.get('/instructor-dashboard', protect, allowRoles('instructor'), (req, res) => res.json({ message: 'Welcome Instructor' }));
router.get('/admin-dashboard', protect, allowRoles('admin'), (req, res) => res.json({ message: 'Welcome Admin' }));

module.exports = router;
