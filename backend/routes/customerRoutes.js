'use strict';
const express = require('express');
const controller = require('../controllers/customerController');
const activityController = require('../controllers/customerActivityController');
const router = express.Router();
router.get('/', controller.list);
router.get('/:id/activity', activityController.history);
router.get('/:id', controller.getOne);
module.exports = router;
