// server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');

const app = express();
app.use(express.json());
app.use(cors({
  origin: process.env.FRONTEND_BASE_URL || '*',
  credentials: true
}));

app.use('/api/auth', authRoutes);

app.get('/', (req, res) => res.send('LMS Auth Module is running'));

const PORT = process.env.PORT || 5000;
connectDB().then(() => {
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
}).catch(err => {
  console.error('Failed to connect DB', err);
  process.exit(1);
});
