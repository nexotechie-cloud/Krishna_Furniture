'use strict';
const express = require('express');
const controller = require('../controllers/customerController');
const router = express.Router();
router.use(require('../middleware/authorizeModule')('customers'));
router.get('/', controller.list);
router.get('/:id', controller.getOne);
module.exports = router;
