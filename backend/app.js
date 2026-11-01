
const express = require('express');
const cors = require('cors');
const { getAllowedOrigins } = require('./security/authConfig');
const { validateOrigin } = require('./middleware/requestSecurity');

const app = express();

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('X-Frame-Options', 'DENY');
  res.set('Referrer-Policy', 'same-origin');
  next();
});
app.use(validateOrigin);
app.use(cors({
  origin(origin, callback) {
    callback(null, !origin || getAllowedOrigins().has(origin));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'X-CSRF-Protection']
}));
app.use(express.json({ limit: '20kb', strict: true }));

const userRoutes = require('./routes/userRoutes');
app.use('/api/users', userRoutes);

const roleRoutes = require('./routes/roleRoutes');
app.use('/api/roles', roleRoutes);

const authRoutes = require('./routes/authRoutes');
app.use('/api/auth', authRoutes);

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Krishna Furnitures API is connected!'
  });
});

module.exports = app;
