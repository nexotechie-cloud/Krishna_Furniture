'use strict';

const express = require('express');
const controller = require('../controllers/customerActivityController');
const { authenticateCustomer } = require('../middleware/authenticateCustomer');
const { requireCsrfProtection } = require('../middleware/requestSecurity');
const router = express.Router();

router.post('/events', authenticateCustomer, requireCsrfProtection, controller.record);
router.post('/page-exit', authenticateCustomer, requireCsrfProtection, controller.endPageView);
router.post('/heartbeat', authenticateCustomer, requireCsrfProtection, controller.heartbeat);
module.exports = router;
