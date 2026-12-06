'use strict';

const { Op } = require('sequelize');
const db = require('../models');
const service = require('../services/customerActivityService');

const clientTypes = new Set(['PAGE_VIEW', 'PRODUCT_VIEW', 'ADD_TO_CART', 'REMOVE_FROM_CART', 'WISHLIST_ADD', 'WISHLIST_REMOVE', 'BUY_NOW', 'CHECKOUT_STARTED', 'ORDER_COMPLETED', 'ORDER_CANCELLED', 'REVIEW_SUBMITTED', 'REVIEW_UPDATED', 'REVIEW_DELETED', 'ENQUIRY_SUBMITTED', 'FEATURE_INTERACTION']);
const validDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`));
const pageSizeOf = (value) => Math.min(100, Math.max(1, Number.parseInt(value, 10) || 25));

async function getCurrentActivitySession(req) {
  const now = new Date();
  const [session] = await db.CustomerActivitySession.findOrCreate({
    where: { user_session_id: req.authSession.id },
    defaults: { session_key: require('node:crypto').randomUUID(), customer_id: req.customer.id, user_session_id: req.authSession.id, started_at: now, last_seen_at: now },
  });
  if (session.ended_at) return null;
  await session.update({ last_seen_at: now });
  return session;
}

function safePageUrl(value) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return null;
  try { return new URL(value, 'http://customer.local').pathname.slice(0, 500); } catch { return null; }
}

exports.record = async (req, res) => {
  const activityType = String(req.body?.activity_type || '').toUpperCase();
  if (!clientTypes.has(activityType)) return res.status(400).json({ success: false, message: 'Unsupported activity type' });
  const eventKey = typeof req.body?.event_key === 'string' && /^[0-9a-f-]{36}$/i.test(req.body.event_key) ? req.body.event_key : null;
  const viewKey = typeof req.body?.view_key === 'string' && /^[0-9a-f-]{36}$/i.test(req.body.view_key) ? req.body.view_key : null;
  const tabKey = typeof req.body?.tab_key === 'string' && /^[0-9a-f-]{36}$/i.test(req.body.tab_key) ? req.body.tab_key : null;
  const pageUrl = safePageUrl(req.body?.page_url);
  const pageName = typeof req.body?.page_name === 'string' ? req.body.page_name.trim().slice(0, 120) : null;
  try {
    const session = await getCurrentActivitySession(req);
    if (!session) return res.status(401).json({ success: false, message: 'Customer session has ended' });
    let product = {};
    if (req.body?.product_id != null) {
      const type = String(req.body?.product_type || '').toUpperCase();
      const id = Number(req.body.product_id);
      if (!['SOFA', 'MATTRESS'].includes(type) || !Number.isSafeInteger(id) || id < 1) return res.status(400).json({ success: false, message: 'Invalid product reference' });
      product = await service.productSnapshot(type, id);
    }
    const feature = typeof req.body?.details?.feature === 'string' ? req.body.details.feature.trim().slice(0, 120) : '';
    const description = activityType === 'PAGE_VIEW' ? `Visited ${pageName || 'a page'}`
      : activityType === 'PRODUCT_VIEW' ? `Viewed ${product.productName || pageName || 'a product'}`
        : activityType === 'FEATURE_INTERACTION' && feature ? `Used ${feature}` : service.descriptions[activityType];
    const activity = await service.appendActivity({
      customerId: req.customer.id, sessionId: session.id, activityType, description,
      pageName, pageUrl, eventKey, viewKey, tabKey, ...product, details: req.body?.details,
    });
    res.status(201).json({ success: true, data: { id: activity.id, session_key: session.session_key } });
  } catch (error) {
    console.error('Record customer activity error:', error);
    res.status(500).json({ success: false, message: 'Unable to record customer activity' });
  }
};

exports.endPageView = async (req, res) => {
  const viewKey = String(req.body?.view_key || '');
  if (!/^[0-9a-f-]{36}$/i.test(viewKey)) return res.status(400).json({ success: false, message: 'A valid view key is required' });
  const tabKey = typeof req.body?.tab_key === 'string' && /^[0-9a-f-]{36}$/i.test(req.body.tab_key) ? req.body.tab_key : null;
  if (!tabKey) return res.status(400).json({ success: false, message: 'A valid tab key is required' });
  try {
    const session = await getCurrentActivitySession(req);
    if (!session) return res.status(401).json({ success: false, message: 'Customer session has ended' });
    const activity = await db.CustomerActivity.findOne({ where: { customer_id: req.customer.id, activity_session_id: session.id, view_key: viewKey, tab_key: tabKey, activity_type: { [Op.in]: ['PAGE_VIEW', 'PRODUCT_VIEW'] }, ended_at: null } });
    if (activity) {
      const endedAt = new Date();
      const duration = Math.max(0, Math.min(86400, Math.floor((endedAt.getTime() - new Date(activity.occurred_at).getTime()) / 1000)));
      await activity.update({ ended_at: endedAt, last_seen_at: endedAt, duration_seconds: duration });
    }
    res.json({ success: true });
  } catch (error) {
    console.error('End customer page view error:', error);
    res.status(500).json({ success: false, message: 'Unable to finish page activity' });
  }
};

exports.heartbeat = async (req, res) => {
  try {
    const session = await getCurrentActivitySession(req);
    if (!session) return res.status(401).json({ success: false, message: 'Customer session has ended' });
    const viewKey = typeof req.body?.view_key === 'string' && /^[0-9a-f-]{36}$/i.test(req.body.view_key) ? req.body.view_key : null;
    const tabKey = typeof req.body?.tab_key === 'string' && /^[0-9a-f-]{36}$/i.test(req.body.tab_key) ? req.body.tab_key : null;
    if (viewKey && tabKey) await db.CustomerActivity.update({ last_seen_at: new Date() }, { where: { customer_id: req.customer.id, activity_session_id: session.id, view_key: viewKey, tab_key: tabKey, ended_at: null } });
    res.json({ success: true, data: { session_key: session.session_key } });
  } catch (error) {
    console.error('Customer activity heartbeat error:', error);
    res.status(500).json({ success: false, message: 'Unable to update activity session' });
  }
};

async function finalizeInterruptedSessions(customerId) {
  const cutoff = new Date(Date.now() - 2 * 60 * 1000);
  const staleViews = await db.CustomerActivity.findAll({ where: { customer_id: customerId, activity_type: { [Op.in]: ['PAGE_VIEW', 'PRODUCT_VIEW'] }, ended_at: null, last_seen_at: { [Op.lt]: cutoff } } });
  for (const view of staleViews) {
    const endedAt = new Date(view.last_seen_at);
    const seconds = Math.max(0, Math.min(86400, Math.floor((endedAt.getTime() - new Date(view.occurred_at).getTime()) / 1000)));
    await view.update({ ended_at: endedAt, duration_seconds: seconds });
  }
  const stale = await db.CustomerActivitySession.findAll({ where: { customer_id: customerId, ended_at: null, last_seen_at: { [Op.lt]: cutoff } } });
  for (const session of stale) {
    const endedAt = new Date(session.last_seen_at);
    await service.closeOpenViews(session.id, endedAt);
    await session.update({ ended_at: endedAt, duration_seconds: Math.max(0, Math.floor((endedAt.getTime() - new Date(session.started_at).getTime()) / 1000)) });
  }
}

exports.history = async (req, res) => {
  const customerId = Number(req.params.id);
  if (!Number.isSafeInteger(customerId) || customerId < 1) return res.status(400).json({ success: false, message: 'Invalid customer ID' });
  try {
    await finalizeInterruptedSessions(customerId);
    const customer = await db.Customer.findOne({ where: { id: customerId, deleted_at: null }, attributes: ['id', 'full_name', 'email', 'phone', 'created_at'] });
    if (!customer) return res.status(404).json({ success: false, message: 'Customer not found' });
    const user = await db.User.findOne({ where: { email: customer.email }, attributes: ['id', 'last_login_at'] });

    const where = { customer_id: customerId };
    if (req.query.from_date || req.query.to_date) {
      const from = String(req.query.from_date || ''); const to = String(req.query.to_date || '');
      if ((from && !validDate(from)) || (to && !validDate(to))) return res.status(400).json({ success: false, message: 'Date range must use YYYY-MM-DD format' });
      if (from && to && from > to) return res.status(400).json({ success: false, message: 'Start date must be before end date' });
      const offset = Number(req.query.timezone_offset_minutes || 0);
      if (!Number.isInteger(offset) || Math.abs(offset) > 840) return res.status(400).json({ success: false, message: 'Invalid timezone offset' });
      where.occurred_at = {};
      if (from) where.occurred_at[Op.gte] = new Date(new Date(`${from}T00:00:00.000Z`).getTime() + offset * 60_000);
      if (to) where.occurred_at[Op.lte] = new Date(new Date(`${to}T23:59:59.999Z`).getTime() + offset * 60_000);
    }
    const activityType = String(req.query.activity_type || '').toUpperCase();
    if (activityType && service.allowedTypes.has(activityType)) where.activity_type = activityType;
    if (req.query.product_id && /^\d+$/.test(String(req.query.product_id))) where.product_id = Number(req.query.product_id);
    const productType = String(req.query.product_type || '').toUpperCase();
    if (['SOFA', 'MATTRESS'].includes(productType)) where.product_type = productType;
    if (req.query.session_id && /^\d+$/.test(String(req.query.session_id))) where.activity_session_id = Number(req.query.session_id);
    const search = String(req.query.search || '').trim().slice(0, 100);
    if (search) where[Op.or] = [{ description: { [Op.like]: `%${search}%` } }, { product_name: { [Op.like]: `%${search}%` } }, { page_name: { [Op.like]: `%${search}%` } }];

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const pageSize = pageSizeOf(req.query.page_size);
    const [result, totalActivities, productsViewed, pagesVisited, sessions, cartWishlist, orderCount, reviewCount, products, sessionRows, journeyRows] = await Promise.all([
      db.CustomerActivity.findAndCountAll({ where, order: [['occurred_at', 'DESC'], ['id', 'DESC']], limit: pageSize, offset: (page - 1) * pageSize }),
      db.CustomerActivity.count({ where: { customer_id: customerId } }),
      db.CustomerActivity.count({ where: { customer_id: customerId, activity_type: 'PRODUCT_VIEW' } }),
      db.CustomerActivity.count({ where: { customer_id: customerId, activity_type: { [Op.in]: ['PAGE_VIEW', 'PRODUCT_VIEW'] } } }),
      db.CustomerActivitySession.findAll({ where: { customer_id: customerId }, order: [['started_at', 'DESC']] }),
      db.CustomerActivity.count({ where: { customer_id: customerId, activity_type: { [Op.in]: ['ADD_TO_CART', 'REMOVE_FROM_CART', 'WISHLIST_ADD', 'WISHLIST_REMOVE'] } } }),
      db.Order.count({ where: { customer_id: customerId } }),
      db.Review.count({ where: { customer_id: customerId } }),
      db.CustomerActivity.findAll({ where: { customer_id: customerId, product_id: { [Op.ne]: null }, activity_type: 'PRODUCT_VIEW' }, attributes: ['product_id', 'product_name', 'product_type', [db.sequelize.fn('COUNT', db.sequelize.col('id')), 'views']], group: ['product_id', 'product_name', 'product_type'], raw: true, order: [['product_name', 'ASC']] }),
      db.CustomerActivitySession.findAll({ where: { customer_id: customerId }, attributes: ['id', 'session_key', 'started_at', 'ended_at'], order: [['started_at', 'DESC']], limit: 100 }),
      db.CustomerActivity.findAll({ where: { customer_id: customerId, activity_session_id: { [Op.ne]: null }, activity_type: { [Op.in]: ['PAGE_VIEW', 'PRODUCT_VIEW'] }, page_url: { [Op.ne]: null } }, attributes: ['id', 'page_url', 'activity_session_id'], order: [['occurred_at', 'ASC'], ['id', 'ASC']] }),
    ]);
    const now = Date.now();
    const totalSessionSeconds = sessions.reduce((sum, session) => sum + (session.ended_at ? Number(session.duration_seconds || 0) : Math.max(0, Math.floor((now - new Date(session.started_at).getTime()) / 1000))), 0);
    const nextPageByActivityId = new Map();
    const pageViewsBySession = new Map();
    for (const view of journeyRows) {
      const views = pageViewsBySession.get(view.activity_session_id) || [];
      views.push(view);
      pageViewsBySession.set(view.activity_session_id, views);
    }
    for (const views of pageViewsBySession.values()) {
      views.forEach((view, index) => nextPageByActivityId.set(view.id, views[index + 1]?.page_url || null));
    }
    const sorted = result.rows;
    const activities = sorted.map((row) => {
      const data = row.toJSON();
      data.next_page_url = nextPageByActivityId.get(data.id) || null;
      if (!data.ended_at && ['PAGE_VIEW', 'PRODUCT_VIEW'].includes(data.activity_type)) data.duration_seconds = Math.max(0, Math.floor((Date.now() - new Date(data.occurred_at).getTime()) / 1000));
      return data;
    });
    res.json({ success: true, data: { customer: { ...customer.toJSON(), last_login_at: user?.last_login_at || null }, activities, products, sessions: sessionRows, summary: {
      total_activities: totalActivities, products_viewed: productsViewed, pages_visited: pagesVisited, total_sessions: sessions.length,
      total_time_seconds: totalSessionSeconds, cart_wishlist_interactions: cartWishlist, total_orders: orderCount, reviews_submitted: reviewCount,
    }, pagination: { page, page_size: pageSize, total: result.count, pages: Math.ceil(result.count / pageSize) } } });
  } catch (error) {
    console.error('Customer activity history error:', error);
    res.status(500).json({ success: false, message: 'Unable to retrieve customer activity history' });
  }
};
