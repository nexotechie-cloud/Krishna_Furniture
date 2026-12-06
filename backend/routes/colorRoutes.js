'use strict';

const express = require('express');
const colorController = require('../controllers/colorController');
const router = express.Router();
router.use(require('../middleware/authorizeModule')('colors', { publicRead: true }));

router.get('/', colorController.listColors);
router.post('/', colorController.createColor);
router.get('/:id', colorController.getColorById);
router.put('/:id', colorController.updateColor);
router.patch('/:id/status', colorController.setColorStatus);
router.delete('/:id', colorController.deleteColor);

module.exports = router;
