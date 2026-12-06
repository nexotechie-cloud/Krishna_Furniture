'use strict';
const express = require('express');
const controller = require('../controllers/pricingController');
const router = express.Router();
router.use(require('../middleware/authorizeModule')('pricing'));
router.get('/', controller.list);
router.get('/:id/history', controller.history);
router.put('/:id', controller.update);
module.exports = router;
