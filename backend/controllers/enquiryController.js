'use strict';

const db = require('../models');
const { Op } = require('sequelize');
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const { CustomEnquiry, Customer, EnquiryQuotation, EnquiryQuotationAttachment, EnquiryMessage, EnquiryAttachment, File, Notification } = db;
const whatsappService = require('../services/whatsappService');
const statuses = ['NEW', 'IN_DISCUSSION', 'QUOTED', 'ACCEPTED', 'REJECTED', 'CLOSED'];
const imageDirectory = path.join(__dirname, '..', 'uploads', 'enquiries', 'images');
const imageTypes = {
  'image/jpeg': { ext: '.jpg', valid: b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  'image/png': { ext: '.png', valid: b => b.subarray(0, 8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])) },
  'image/gif': { ext: '.gif', valid: b => b.subarray(0, 3).toString() === 'GIF' },
  'image/webp': { ext: '.webp', valid: b => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' }
};
const attachmentInclude = { model: EnquiryAttachment, as: 'Attachments', required: false, include: [{ model: File, as: 'FileId', attributes: ['id', 'original_name', 'storage_path', 'mime_type', 'size_bytes'], required: false }] };
const quoteAttachmentInclude = { model: EnquiryQuotationAttachment, as: 'Attachments', required: false, include: [{ model: File, as: 'FileId', attributes: ['id', 'original_name', 'storage_path', 'mime_type', 'size_bytes'], required: false }] };

const includes = [{ model: Customer, as: 'CustomerId', attributes: ['id', 'full_name', 'email', 'phone'] }];
const fail = (res, error, message) => {
  console.error(`${message}:`, error);
  return res.status(500).json({ success: false, message });
};

exports.list = async (req, res) => {
  try {
    const where = {};
    if (req.query.status && statuses.includes(String(req.query.status).toUpperCase())) where.status = String(req.query.status).toUpperCase();
    if (req.query.search) {
      const term = `%${String(req.query.search).trim()}%`;
      where[Op.or] = [{ enquiry_no: { [Op.like]: term } }, { requirement: { [Op.like]: term } }];
    }
    const enquiries = await CustomEnquiry.findAll({ where, include: [...includes, attachmentInclude], order: [['created_at', 'DESC']] });
    res.json({ success: true, data: enquiries });
  } catch (error) { fail(res, error, 'Failed to retrieve enquiries'); }
};

exports.getOne = async (req, res) => {
  try {
    const enquiry = await CustomEnquiry.findByPk(req.params.id, {
      include: [...includes,
        { model: EnquiryQuotation, as: 'Quotations', required: false, separate: true, order: [['version_no', 'DESC']], include: [quoteAttachmentInclude] },
        { model: EnquiryMessage, as: 'Messages', required: false, separate: true, order: [['created_at', 'ASC']] },
        attachmentInclude
      ]
    });
    if (!enquiry) return res.status(404).json({ success: false, message: 'Enquiry not found' });
    const data = enquiry.toJSON();
    const quotationIds = (data.Quotations || []).map((quotation) => quotation.id);
    if (quotationIds.length) {
      const notifications = await Notification.findAll({
        where: { entity_type: 'ENQUIRY_QUOTATION', entity_id: { [Op.in]: quotationIds }, channel: 'WHATSAPP' },
        attributes: ['id', 'entity_id', 'status', 'error_message', 'provider_ref', 'sent_at'],
        order: [['created_at', 'DESC']]
      });
      const latestByQuotation = new Map();
      notifications.forEach((notification) => {
        if (!latestByQuotation.has(String(notification.entity_id))) latestByQuotation.set(String(notification.entity_id), notification.toJSON());
      });
      data.Quotations = data.Quotations.map((quotation) => ({ ...quotation, WhatsAppNotification: latestByQuotation.get(String(quotation.id)) || null }));
    }
    res.json({ success: true, data });
  } catch (error) { fail(res, error, 'Failed to retrieve enquiry'); }
};

const parseImageParts = (req) => {
  if (!Buffer.isBuffer(req.body)) throw Object.assign(new Error('Upload images using multipart form data'), { status: 400 });
  const match = (req.headers['content-type'] || '').match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  if (!match) throw Object.assign(new Error('Invalid image upload request'), { status: 400 });
  const delimiter = Buffer.from(`--${match[1] || match[2]}`);
  const files = [];
  let cursor = req.body.indexOf(delimiter) + delimiter.length;
  while (cursor >= delimiter.length) {
    if (req.body.subarray(cursor, cursor + 2).toString() === '--') break;
    if (req.body.subarray(cursor, cursor + 2).toString() === '\r\n') cursor += 2;
    const headerEnd = req.body.indexOf(Buffer.from('\r\n\r\n'), cursor);
    const next = req.body.indexOf(delimiter, headerEnd + 4);
    if (headerEnd < 0 || next < 0) break;
    const header = req.body.subarray(cursor, headerEnd).toString('utf8');
    const disposition = header.match(/content-disposition:\s*form-data;\s*name="([^"]+)"(?:;\s*filename="([^"]*)")?/i);
    if (disposition?.[2]) {
      const mime = (header.match(/content-type:\s*([^\r\n]+)/i)?.[1] || '').toLowerCase();
      const end = next >= 2 && req.body.subarray(next - 2, next).toString() === '\r\n' ? next - 2 : next;
      files.push({ mime, originalName: path.basename(disposition[2]).slice(0, 255), buffer: req.body.subarray(headerEnd + 4, end) });
    }
    cursor = next + delimiter.length;
  }
  if (!files.length) throw Object.assign(new Error('Choose at least one image to upload'), { status: 400 });
  if (files.length > 10) throw Object.assign(new Error('Upload up to 10 images at a time'), { status: 400 });
  for (const file of files) {
    const type = imageTypes[file.mime];
    if (!type || !type.valid(file.buffer)) throw Object.assign(new Error('Only valid JPEG, PNG, GIF, and WebP images are supported'), { status: 400 });
    if (file.buffer.length > 5 * 1024 * 1024) throw Object.assign(new Error('Each image must be 5 MB or smaller'), { status: 413 });
  }
  return files;
};

exports.uploadAttachments = async (req, res) => {
  let files;
  try { files = parseImageParts(req); } catch (error) { return res.status(error.status || 400).json({ success: false, message: error.message }); }
  const transaction = await db.sequelize.transaction();
  const writtenPaths = [];
  try {
    const enquiry = await CustomEnquiry.findByPk(req.params.id, { transaction });
    if (!enquiry) { await transaction.rollback(); return res.status(404).json({ success: false, message: 'Enquiry not found' }); }
    await fs.mkdir(imageDirectory, { recursive: true });
    for (const file of files) {
      const type = imageTypes[file.mime];
      const storedName = `${crypto.randomUUID()}${type.ext}`;
      const localPath = path.join(imageDirectory, storedName);
      await fs.writeFile(localPath, file.buffer, { flag: 'wx' });
      writtenPaths.push(localPath);
      const fileRecord = await File.create({
        stored_name: storedName, original_name: file.originalName || 'Enquiry image',
        storage_path: `/uploads/enquiries/images/${storedName}`, mime_type: file.mime,
        size_bytes: file.buffer.length, checksum_sha256: crypto.createHash('sha256').update(file.buffer).digest('hex'),
        category: 'ENQUIRY_ATTACHMENT', entity_type: 'CUSTOM_ENQUIRY', entity_id: enquiry.id,
        visibility: 'PUBLIC', uploaded_by: req.user?.id || null
      }, { transaction });
      await EnquiryAttachment.create({ enquiry_id: enquiry.id, file_id: fileRecord.id }, { transaction });
    }
    await transaction.commit();
    const result = await CustomEnquiry.findByPk(enquiry.id, { include: [...includes, attachmentInclude] });
    res.status(201).json({ success: true, message: `${files.length} image${files.length === 1 ? '' : 's'} uploaded`, data: result });
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    await Promise.all(writtenPaths.map(file => fs.unlink(file).catch(() => {})));
    fail(res, error, 'Failed to upload enquiry images');
  }
};

const parseQuotationRequest = (req) => {
  if (!Buffer.isBuffer(req.body)) return { fields: req.body || {}, images: [] };
  const match = (req.headers['content-type'] || '').match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  if (!match) throw Object.assign(new Error('Invalid quotation form data'), { status: 400 });
  const delimiter = Buffer.from(`--${match[1] || match[2]}`);
  const fields = {};
  const images = [];
  let cursor = req.body.indexOf(delimiter) + delimiter.length;
  while (cursor >= delimiter.length) {
    if (req.body.subarray(cursor, cursor + 2).toString() === '--') break;
    if (req.body.subarray(cursor, cursor + 2).toString() === '\r\n') cursor += 2;
    const headerEnd = req.body.indexOf(Buffer.from('\r\n\r\n'), cursor);
    if (headerEnd < 0) break;
    const next = req.body.indexOf(delimiter, headerEnd + 4);
    if (next < 0) break;
    const header = req.body.subarray(cursor, headerEnd).toString('utf8');
    const disposition = header.match(/content-disposition:\s*form-data;\s*name="([^"]+)"(?:;\s*filename="([^"]*)")?/i);
    const end = next >= 2 && req.body.subarray(next - 2, next).toString() === '\r\n' ? next - 2 : next;
    const content = req.body.subarray(headerEnd + 4, end);
    if (disposition?.[2]) {
      if (disposition[1] !== 'images') throw Object.assign(new Error('Quotation images must use the images upload field'), { status: 400 });
      const mime = (header.match(/content-type:\s*([^\r\n]+)/i)?.[1] || '').toLowerCase();
      images.push({ mime, originalName: path.basename(disposition[2]).slice(0, 255), buffer: content });
    } else if (disposition) fields[disposition[1]] = content.toString('utf8');
    cursor = next + delimiter.length;
  }
  if (images.length > 10) throw Object.assign(new Error('Attach up to 10 quotation images'), { status: 400 });
  for (const image of images) {
    const type = imageTypes[image.mime];
    if (!['image/jpeg', 'image/png'].includes(image.mime) || !type?.valid(image.buffer)) throw Object.assign(new Error('Quotation images must be valid JPEG or PNG files'), { status: 400 });
    if (image.buffer.length > 5 * 1024 * 1024) throw Object.assign(new Error('Each quotation image must be 5 MB or smaller'), { status: 413 });
  }
  return { fields, images };
};

const saveQuotationImages = async (quote, images, transaction) => {
  const saved = [];
  let currentPath = null;
  try {
    await fs.mkdir(imageDirectory, { recursive: true });
    for (const image of images) {
      const type = imageTypes[image.mime];
      const storedName = `${crypto.randomUUID()}${type.ext}`;
      currentPath = path.join(imageDirectory, storedName);
      await fs.writeFile(currentPath, image.buffer, { flag: 'wx' });
      const file = await File.create({
        stored_name: storedName, original_name: image.originalName || 'Quotation image',
        storage_path: `/uploads/enquiries/images/${storedName}`, mime_type: image.mime,
        size_bytes: image.buffer.length, checksum_sha256: crypto.createHash('sha256').update(image.buffer).digest('hex'),
        category: 'ENQUIRY_ATTACHMENT', entity_type: 'ENQUIRY_QUOTATION', entity_id: quote.id,
        visibility: 'PUBLIC', uploaded_by: null
      }, { transaction });
      await EnquiryQuotationAttachment.create({ quotation_id: quote.id, file_id: file.id }, { transaction });
      saved.push({ localPath: currentPath, file });
      currentPath = null;
    }
    return saved;
  } catch (error) {
    if (currentPath) await fs.unlink(currentPath).catch(() => {});
    await Promise.all(saved.map((entry) => fs.unlink(entry.localPath).catch(() => {})));
    throw error;
  }
};

const trySendQuotationWhatsApp = async ({ enquiry, customer, quotation, images }) => {
  const body = whatsappService.buildQuotationText({ enquiry, customer, amount: quotation.amount, message: quotation.message });
  let notification;
  try {
    notification = await Notification.create({
      customer_id: customer.id, channel: 'WHATSAPP', template_key: 'ENQUIRY_QUOTATION',
      recipient: String(customer.phone || '').slice(0, 254), subject: `Quotation for ${enquiry.enquiry_no}`,
      body, entity_type: 'ENQUIRY_QUOTATION', entity_id: quotation.id, status: 'QUEUED'
    });
  } catch (error) {
    console.error('Unable to record quotation WhatsApp delivery:', error);
    return { sent: false, message: 'Quotation was saved, but WhatsApp delivery could not be recorded.' };
  }
  try {
    const sent = await whatsappService.sendQuotation({ enquiry, customer, amount: quotation.amount, message: quotation.message, images });
    await notification.update({ recipient: sent.recipient, status: 'SENT', provider_ref: sent.providerRef, sent_at: new Date(), error_message: null });
    return { sent: true, message: 'Quotation sent by WhatsApp.', notificationId: notification.id };
  } catch (error) {
    await notification.update({ status: 'FAILED', error_message: String(error.message || 'WhatsApp send failed').slice(0, 255) });
    return { sent: false, message: String(error.message || 'WhatsApp send failed').slice(0, 255), notificationId: notification.id };
  }
};

exports.sendQuotation = async (req, res) => {
  let parsed;
  try { parsed = parseQuotationRequest(req); }
  catch (error) { return res.status(error.status || 400).json({ success: false, message: error.message }); }
  const amount = Number(parsed.fields.amount);
  const message = String(parsed.fields.message || '').trim();
  if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ success: false, message: 'Enter a quotation amount greater than zero' });
  let savedImages = [];
  try {
    const enquiry = await CustomEnquiry.findByPk(req.params.id, { include: includes });
    if (!enquiry) return res.status(404).json({ success: false, message: 'Enquiry not found' });
    const customer = enquiry.CustomerId;
    if (!customer) return res.status(400).json({ success: false, message: 'The enquiry customer could not be found' });
    const transaction = await db.sequelize.transaction();
    try {
      const latest = await EnquiryQuotation.max('version_no', { where: { enquiry_id: enquiry.id }, transaction });
      const quotation = await EnquiryQuotation.create({ enquiry_id: enquiry.id, version_no: (latest || 0) + 1, amount, message: message || null, valid_until: parsed.fields.valid_until || null, status: 'SENT', quoted_by: req.user?.id || null }, { transaction });
      savedImages = await saveQuotationImages(quotation, parsed.images, transaction);
      await enquiry.update({ status: 'QUOTED', quotation_amount: amount, quotation_message: message || null, quoted_by: req.user?.id || null, quoted_at: new Date() }, { transaction });
      if (message) await EnquiryMessage.create({ enquiry_id: enquiry.id, sender_type: 'STAFF', user_id: req.user?.id || null, message }, { transaction });
      await transaction.commit();
      const quotationWithImage = await EnquiryQuotation.findByPk(quotation.id, { include: [quoteAttachmentInclude] });
      const whatsapp = await trySendQuotationWhatsApp({ enquiry, customer, quotation, images: parsed.images });
      res.status(201).json({ success: true, message: whatsapp.sent ? 'Quotation saved and sent by WhatsApp.' : 'Quotation saved, but WhatsApp was not sent.', data: quotationWithImage, whatsapp });
    } catch (error) {
      if (!transaction.finished) await transaction.rollback();
      await Promise.all(savedImages.map((image) => fs.unlink(image.localPath).catch(() => {})));
      throw error;
    }
  } catch (error) { fail(res, error, 'Failed to save quotation'); }
};

exports.retryQuotationWhatsApp = async (req, res) => {
  try {
    const enquiry = await CustomEnquiry.findByPk(req.params.id, { include: includes });
    if (!enquiry) return res.status(404).json({ success: false, message: 'Enquiry not found' });
    const quotation = await EnquiryQuotation.findOne({ where: { id: req.params.quotationId, enquiry_id: enquiry.id }, include: [quoteAttachmentInclude] });
    if (!quotation) return res.status(404).json({ success: false, message: 'Quotation not found' });
    if (!enquiry.CustomerId) return res.status(400).json({ success: false, message: 'The enquiry customer could not be found' });
    const images = [];
    for (const attachment of quotation.Attachments || []) {
      const file = attachment.FileId;
      if (file?.storage_path?.startsWith('/uploads/enquiries/images/')) {
        const localPath = path.join(imageDirectory, path.basename(file.storage_path));
        images.push({ buffer: await fs.readFile(localPath), mime: file.mime_type, originalName: file.original_name });
      }
    }
    const whatsapp = await trySendQuotationWhatsApp({ enquiry, customer: enquiry.CustomerId, quotation, images });
    res.json({ success: whatsapp.sent, message: whatsapp.sent ? 'Quotation sent by WhatsApp.' : 'WhatsApp message was not sent.', whatsapp });
  } catch (error) { fail(res, error, 'Failed to send quotation by WhatsApp'); }
};

exports.addMessage = async (req, res) => {
  const message = String(req.body.message || '').trim();
  if (!message) return res.status(400).json({ success: false, message: 'Message is required' });
  try {
    const enquiry = await CustomEnquiry.findByPk(req.params.id);
    if (!enquiry) return res.status(404).json({ success: false, message: 'Enquiry not found' });
    const item = await EnquiryMessage.create({ enquiry_id: enquiry.id, sender_type: 'STAFF', user_id: req.user?.id || null, message });
    if (enquiry.status === 'NEW') await enquiry.update({ status: 'IN_DISCUSSION' });
    res.status(201).json({ success: true, data: item });
  } catch (error) { fail(res, error, 'Failed to add message'); }
};

exports.updateStatus = async (req, res) => {
  const status = String(req.body.status || '').toUpperCase();
  if (!statuses.includes(status)) return res.status(400).json({ success: false, message: 'Invalid enquiry status' });
  try {
    const enquiry = await CustomEnquiry.findByPk(req.params.id);
    if (!enquiry) return res.status(404).json({ success: false, message: 'Enquiry not found' });
    await enquiry.update({ status });
    res.json({ success: true, data: enquiry });
  } catch (error) { fail(res, error, 'Failed to update enquiry status'); }
};
