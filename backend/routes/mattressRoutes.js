'use strict';
const express = require('express');
const controller = require('../controllers/mattressController');
const router = express.Router();

router.get('/next-product-code', controller.nextProductCode);
router.get('/', controller.list);
router.post('/', controller.create);
router.get('/:id', controller.getById);
router.put('/:id', controller.update);
router.patch('/:id/status', controller.setStatus);
router.delete('/:id', controller.remove);

module.exports = router;
