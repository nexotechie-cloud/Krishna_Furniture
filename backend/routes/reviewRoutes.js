'use strict';
const express = require('express');
const controller = require('../controllers/reviewController');
const router = express.Router();

router.get('/product/:productType/:productId', controller.publicProductReviews);
router.get('/product/:productType/:productId/manage', controller.manageProductReviews);
router.get('/', controller.list);
router.post('/', controller.createAdminReview);
router.patch('/:id/status', controller.updateStatus);
router.post('/:id/reply', controller.reply);
module.exports = router;
