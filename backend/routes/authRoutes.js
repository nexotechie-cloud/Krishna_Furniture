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
router.post('/register/request-otp', requireCsrfProtection, authController.requestRegisterOtp);
router.post('/register/verify-otp', requireCsrfProtection, authController.verifyRegisterOtp);
router.post('/login/request-otp', requireCsrfProtection, authController.requestLoginOtp);
router.post('/login/verify-otp', requireCsrfProtection, authController.verifyLoginOtp);
router.post('/resend-otp', requireCsrfProtection, authController.resendOtp);
router.post('/register', requireCsrfProtection, authController.register);
router.post('/login', requireCsrfProtection, authController.login);
router.post('/admin-test-session', requireCsrfProtection, authController.createAdminTestSession);
router.get('/me', authenticate, authController.getCurrentUser);
router.post('/logout', authenticate, requireCsrfProtection, authController.logout);

module.exports = router;
