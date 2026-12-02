'use strict';

const { randomUUID } = require('node:crypto');
const { Op } = require('sequelize');
const db = require('../models');

const descriptions = {
  CUSTOMER_REGISTERED: 'Created a customer account', LOGIN: 'Logged in', LOGIN_FAILED: 'Unsuccessful login attempt', LOGOUT: 'Logged out',
  PAGE_VIEW: 'Viewed a page', PRODUCT_VIEW: 'Viewed a product', ADD_TO_CART: 'Added a product to cart', REMOVE_FROM_CART: 'Removed a product from cart',
  WISHLIST_ADD: 'Added a product to wishlist', WISHLIST_REMOVE: 'Removed a product from wishlist', BUY_NOW: 'Selected Buy Now', CHECKOUT_STARTED: 'Started checkout',
  ORDER_COMPLETED: 'Completed an order', ORDER_CANCELLED: 'Cancelled an order', REVIEW_SUBMITTED: 'Submitted a product review', REVIEW_UPDATED: 'Updated a product review',
  REVIEW_DELETED: 'Deleted a product review', ENQUIRY_SUBMITTED: 'Submitted an enquiry', FEATURE_INTERACTION: 'Interacted with a website feature',
};
const allowedTypes = new Set(Object.keys(descriptions));
const sensitiveKey = /(password|payment|card|cvv|cvc|secret|token|authorization|credential)/i;

async function findCustomerForUser(user) {
  if (!user?.email) return null;
  const assignment = await db.UserRole.findOne({ where: { user_id: user.id }, include: [{ model: db.Role, as: 'RoleId', attributes: ['id', 'name'], where: { name: 'customer', is_active: true }, required: true }] });
  if (!assignment) return null;
  return db.Customer.findOne({ where: { email: user.email, is_active: true, deleted_at: null } });
}

function safeDetails(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const output = {};
  for (const [key, item] of Object.entries(value).slice(0, 25)) {
    if (sensitiveKey.test(key) || item == null) continue;
    if (typeof item === 'string') output[key.slice(0, 60)] = item.slice(0, 300);
    else if (typeof item === 'number' && Number.isFinite(item)) output[key.slice(0, 60)] = item;
    else if (typeof item === 'boolean') output[key.slice(0, 60)] = item;
  }
  return Object.keys(output).length ? output : null;
}

async function appendActivity({ customerId, sessionId = null, activityType, description, pageName = null, pageUrl = null, productType = null, productId = null, productName = null, productImageUrl = null, eventKey = null, viewKey = null, tabKey = null, details = null }) {
  if (!allowedTypes.has(activityType)) return null;
  if (eventKey) {
    const existing = await db.CustomerActivity.findOne({ where: { event_key: eventKey } });
    if (existing) return existing;
  }
  return db.CustomerActivity.create({
    customer_id: customerId, activity_session_id: sessionId, event_key: eventKey || null, view_key: viewKey || null, tab_key: tabKey || null,
    activity_type: activityType, description: String(description || descriptions[activityType]).slice(0, 500),
    page_name: pageName ? String(pageName).slice(0, 120) : null,
    page_url: pageUrl ? String(pageUrl).slice(0, 500) : null,
    product_type: productType, product_id: productId || null, product_name: productName ? String(productName).slice(0, 160) : null,
    product_image_url: productImageUrl ? String(productImageUrl).slice(0, 500) : null,
    occurred_at: new Date(), last_seen_at: viewKey ? new Date() : null, details: safeDetails(details),
  });
}

async function startSession(customer, userSession) {
  const now = new Date();
  const [activitySession] = await db.CustomerActivitySession.findOrCreate({
    where: { user_session_id: userSession.id },
    defaults: { session_key: randomUUID(), customer_id: customer.id, user_session_id: userSession.id, started_at: now, last_seen_at: now },
  });
  if (!activitySession.ended_at) await appendActivity({ customerId: customer.id, sessionId: activitySession.id, activityType: 'LOGIN' });
  return activitySession;
}

async function recordRegistration(customer) {
  return appendActivity({ customerId: customer.id, activityType: 'CUSTOMER_REGISTERED' });
}

async function recordFailedLogin(email) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedEmail || normalizedEmail.length > 254) return;
  const user = await db.User.findOne({ where: { email: normalizedEmail, deleted_at: null }, attributes: ['id', 'email'] });
  if (!user) return;
  const customer = await findCustomerForUser(user);
  if (customer) await appendActivity({ customerId: customer.id, activityType: 'LOGIN_FAILED', details: { reason: 'invalid_credentials' } });
}

async function closeOpenViews(sessionId, endTime) {
  const openViews = await db.CustomerActivity.findAll({ where: { activity_session_id: sessionId, activity_type: { [Op.in]: ['PAGE_VIEW', 'PRODUCT_VIEW'] }, ended_at: null, view_key: { [Op.ne]: null } } });
  for (const view of openViews) {
    const seconds = Math.max(0, Math.min(86400, Math.floor((endTime.getTime() - new Date(view.occurred_at).getTime()) / 1000)));
    await view.update({ ended_at: endTime, last_seen_at: endTime, duration_seconds: seconds });
  }
}

async function endSession(customer, userSession) {
  const session = await db.CustomerActivitySession.findOne({ where: { customer_id: customer.id, user_session_id: userSession.id, ended_at: null } });
  if (!session) return null;
  const endedAt = new Date();
  await closeOpenViews(session.id, endedAt);
  await session.update({ ended_at: endedAt, last_seen_at: endedAt, duration_seconds: Math.max(0, Math.floor((endedAt.getTime() - new Date(session.started_at).getTime()) / 1000)) });
  await appendActivity({ customerId: customer.id, sessionId: session.id, activityType: 'LOGOUT' });
  return session;
}

async function productSnapshot(productType, productId) {
  if (!productType || !productId) return {};
  const model = productType === 'SOFA' ? db.SofaModel : productType === 'MATTRESS' ? db.Mattress : null;
  if (!model) return {};
  const attributes = productType === 'SOFA' ? ['id', 'name'] : ['id', 'name', 'image_url'];
  const product = await model.findByPk(productId, { attributes });
  if (!product) return {};
  let imageUrl = product.image_url || null;
  if (productType === 'SOFA') {
    const image = await db.SofaImage.findOne({ where: { sofa_model_id: product.id, color_id: null }, include: [{ model: db.File, as: 'FileId', attributes: ['storage_path'], required: false }], order: [['is_primary', 'DESC'], ['sort_order', 'ASC']] });
    imageUrl = image?.FileId?.storage_path || null;
  }
  return { productType, productId: product.id, productName: product.name, productImageUrl: imageUrl };
}

module.exports = { allowedTypes, descriptions, findCustomerForUser, appendActivity, startSession, recordRegistration, recordFailedLogin, closeOpenViews, endSession, productSnapshot, safeDetails };
