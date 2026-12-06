'use strict';
const express = require('express');
const controller = require('../controllers/reviewController');
const router = express.Router();
router.use(require('../middleware/authorizeModule')('reviews'));
router.get('/', controller.list);
router.patch('/:id/status', controller.updateStatus);
router.post('/:id/reply', controller.reply);
module.exports = router;
