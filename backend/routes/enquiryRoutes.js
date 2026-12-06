'use strict';

const express = require('express');
const controller = require('../controllers/enquiryController');
const router = express.Router();
router.use(require('../middleware/authorizeModule')('enquiries'));

router.get('/', controller.list);
router.get('/:id', controller.getOne);
router.post('/:id/attachments', express.raw({ type: 'multipart/form-data', limit: '52mb' }), controller.uploadAttachments);
router.post('/:id/quotations', express.raw({ type: 'multipart/form-data', limit: '52mb' }), controller.sendQuotation);
router.post('/:id/quotations/:quotationId/whatsapp', controller.retryQuotationWhatsApp);
router.post('/:id/messages', controller.addMessage);
router.patch('/:id/status', controller.updateStatus);

module.exports = router;
