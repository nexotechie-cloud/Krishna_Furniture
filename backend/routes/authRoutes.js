'use strict';

const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/authenticate');
const { requireCsrfProtection } = require('../middleware/requestSecurity');

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

router.get('/config', authController.getConfig);
router.post('/register', requireCsrfProtection, authController.register);
router.post('/login', requireCsrfProtection, authController.login);
router.get('/me', authenticate, authController.getCurrentUser);
router.post('/logout', authenticate, requireCsrfProtection, authController.logout);

module.exports = router;
