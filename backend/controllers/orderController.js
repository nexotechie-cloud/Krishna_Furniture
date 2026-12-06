'use strict';

const db = require('../models');
const { Op } = require('sequelize');
const {
  Order, Customer, CustomerAddress, OrderItem, Payment, Delivery, ProductionOrder,
  ProductionStage, ProductionStageLog, OrderStatusHistory, SofaModel, Mattress
} = db;

const orderStatuses = ['NEW', 'AWAITING_ADVANCE', 'CONFIRMED', 'IN_PRODUCTION', 'READY_FOR_DISPATCH', 'DELIVERED', 'CANCELLED'];
const paymentStatuses = ['PENDING', 'PARTIAL', 'PAID', 'REFUNDED'];
const deliveryStatuses = ['NOT_SCHEDULED', 'SCHEDULED', 'DISPATCHED', 'DELIVERED', 'FAILED'];
const productionStatuses = ['PENDING', 'IN_PROGRESS', 'QUALITY_CHECK', 'COMPLETED', 'DELAYED'];

const baseIncludes = [
  { model: Customer, as: 'CustomerId', attributes: ['id', 'full_name', 'email', 'phone'], required: false },
  { model: CustomerAddress, as: 'ShippingAddressId', required: false },
  {
    model: OrderItem, as: 'Items', required: false,
    include: [
      { model: SofaModel, as: 'SofaModelId', attributes: ['id', 'name'], required: false },
      { model: Mattress, as: 'MattressId', attributes: ['id', 'name'], required: false },
      { model: ProductionOrder, as: 'ProductionOrders', required: false, include: [{ model: ProductionStage, as: 'ProductionStageId', attributes: ['id', 'name', 'sequence_no'], required: false }] }
    ]
  },
  { model: Payment, as: 'Payments', required: false },
  { model: Delivery, as: 'Deliveries', required: false },
  { model: OrderStatusHistory, as: 'StatusHistory', required: false }
];

const replyError = (res, error, message) => {
  console.error(`${message}:`, error);
  return res.status(error.status || 500).json({ success: false, message: error.status ? error.message : message });
};

const countSummary = async () => {
  const grouped = await Order.findAll({ attributes: ['order_status', [db.sequelize.fn('COUNT', db.sequelize.col('id')), 'count']], group: ['order_status'], raw: true });
  const counts = Object.fromEntries(grouped.map((row) => [row.order_status, Number(row.count)]));
  return {
    total: Object.values(counts).reduce((sum, value) => sum + value, 0),
    NEW: counts.NEW || 0,
    AWAITING_ADVANCE: counts.AWAITING_ADVANCE || 0,
    IN_PRODUCTION: counts.IN_PRODUCTION || 0,
    READY_FOR_DISPATCH: counts.READY_FOR_DISPATCH || 0,
    DELIVERED: counts.DELIVERED || 0,
    CANCELLED: counts.CANCELLED || 0
  };
};

exports.list = async (req, res) => {
  try {
    const where = {};
    const includes = baseIncludes.map((include) => {
      if (include.as !== 'Items') return { ...include };
      return {
        ...include,
        include: include.include.map((nested) => nested.as === 'ProductionOrders'
          ? { ...nested, include: nested.include.map((stage) => ({ ...stage })) }
          : { ...nested })
      };
    });
    const customerInclude = includes.find((include) => include.as === 'CustomerId');
    const itemsInclude = includes.find((include) => include.as === 'Items');
    const deliveryInclude = includes.find((include) => include.as === 'Deliveries');
    const search = String(req.query.search || '').trim();
    if (search) {
      where[Op.or] = [
        { order_no: { [Op.like]: `%${search}%` } },
        { '$CustomerId.full_name$': { [Op.like]: `%${search}%` } },
        { '$CustomerId.phone$': { [Op.like]: `%${search}%` } },
        { '$CustomerId.email$': { [Op.like]: `%${search}%` } }
      ];
      customerInclude.required = true;
    }
    const status = String(req.query.status || '').toUpperCase();
    const paymentStatus = String(req.query.payment_status || '').toUpperCase();
    if (orderStatuses.includes(status)) where.order_status = status;
    if (paymentStatuses.includes(paymentStatus)) where.payment_status = paymentStatus;

    const productType = String(req.query.product_type || '').toUpperCase();
    if (['SOFA', 'MATTRESS'].includes(productType)) {
      itemsInclude.where = { product_type: productType };
      itemsInclude.required = true;
    }
    const deliveryStatus = String(req.query.delivery_status || '').toUpperCase();
    if (deliveryStatuses.includes(deliveryStatus)) {
      deliveryInclude.where = { status: deliveryStatus };
      deliveryInclude.required = true;
    }
    const productionStage = req.query.production_stage ? Number(req.query.production_stage) : null;
    if (productionStage && Number.isInteger(productionStage)) {
      itemsInclude.required = true;
      const productionInclude = itemsInclude.include.find((include) => include.as === 'ProductionOrders');
      productionInclude.required = true;
      productionInclude.where = { production_stage_id: productionStage };
    }
    if (req.query.from_date || req.query.to_date) {
      where.order_date = {};
      if (req.query.from_date) where.order_date[Op.gte] = new Date(`${req.query.from_date}T00:00:00.000Z`);
      if (req.query.to_date) where.order_date[Op.lte] = new Date(`${req.query.to_date}T23:59:59.999Z`);
    }

    const sort = String(req.query.sort || 'newest');
    const order = sort === 'oldest' ? [['order_date', 'ASC']] : sort === 'highest' ? [['total_amount', 'DESC']] : sort === 'lowest' ? [['total_amount', 'ASC']] : [['order_date', 'DESC']];
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(100, Math.max(1, Number.parseInt(req.query.page_size, 10) || 5));
    const [result, summary, stages] = await Promise.all([
      Order.findAndCountAll({ where, include: includes, order, limit: pageSize, offset: (page - 1) * pageSize, distinct: true, col: 'id' }),
      countSummary(),
      ProductionStage.findAll({ where: { is_active: true }, attributes: ['id', 'name', 'sequence_no'], order: [['sequence_no', 'ASC']] })
    ]);
    const count = Array.isArray(result.count) ? result.count.length : result.count;
    res.json({ success: true, data: result.rows, summary, stages, pagination: { page, page_size: pageSize, total: count, pages: Math.ceil(count / pageSize) } });
  } catch (error) { replyError(res, error, 'Failed to retrieve orders'); }
};

exports.myOrders = async (req, res) => {
  try {
    const customerRole = await db.UserRole.findOne({
      where: { user_id: req.user.id }, attributes: [],
      include: [{ model: db.Role, as: 'RoleId', where: { name: 'customer', is_active: true }, attributes: ['id'], required: true }]
    });
    if (!customerRole || !req.user.phone) return res.status(403).json({ success: false, message: 'Customer account required' });
    const normalizedPhone = String(req.user.phone).trim();
    const phoneMatches = [normalizedPhone, normalizedPhone.replace(/^\+91/, '')];
    const customers = await Customer.findAll({ where: { phone: { [Op.in]: phoneMatches }, is_active: true, deleted_at: null }, attributes: ['id'], limit: 2 });
    if (customers.length !== 1) return res.json({ success: true, data: [] });
    const orders = await Order.findAll({ where: { customer_id: customers[0].id }, include: baseIncludes, order: [['order_date', 'DESC']] });
    return res.json({ success: true, data: orders });
  } catch (error) { replyError(res, error, 'Failed to retrieve customer orders'); }
};

exports.getOne = async (req, res) => {
  try {
    const order = await Order.findByPk(req.params.id, { include: baseIncludes });
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
    res.json({ success: true, data: order });
  } catch (error) { replyError(res, error, 'Failed to retrieve order details'); }
};

exports.update = async (req, res) => {
  const updates = {};
  if (req.body.order_status !== undefined) {
    updates.order_status = String(req.body.order_status).toUpperCase();
    if (!orderStatuses.includes(updates.order_status)) return res.status(400).json({ success: false, message: 'Invalid order status' });
  }
  if (req.body.expected_delivery_date !== undefined) {
    const date = req.body.expected_delivery_date || null;
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ success: false, message: 'Expected delivery date must use YYYY-MM-DD format' });
    updates.expected_delivery_date = date;
  }
  if (req.body.cancel_reason !== undefined) updates.cancel_reason = String(req.body.cancel_reason).trim().slice(0, 255) || null;
  if (!Object.keys(updates).length) return res.status(400).json({ success: false, message: 'No order changes were provided' });
  const transaction = await db.sequelize.transaction();
  try {
    const order = await Order.findByPk(req.params.id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!order) { await transaction.rollback(); return res.status(404).json({ success: false, message: 'Order not found' }); }
    if (updates.order_status && updates.order_status !== order.order_status) {
      await OrderStatusHistory.create({ order_id: order.id, from_status: order.order_status, to_status: updates.order_status, remarks: updates.cancel_reason || null, changed_by: req.user?.id || null }, { transaction });
    }
    await order.update(updates, { transaction });
    await transaction.commit();
    res.json({ success: true, message: 'Order updated successfully', data: await Order.findByPk(order.id, { include: baseIncludes }) });
  } catch (error) { if (!transaction.finished) await transaction.rollback(); replyError(res, error, 'Failed to update order'); }
};

exports.updateDelivery = async (req, res) => {
  const status = String(req.body.status || '').toUpperCase();
  const scheduledDate = req.body.scheduled_date || null;
  if (!deliveryStatuses.includes(status)) return res.status(400).json({ success: false, message: 'Invalid delivery status' });
  if (scheduledDate && !/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate)) return res.status(400).json({ success: false, message: 'Scheduled date must use YYYY-MM-DD format' });
  if (status === 'SCHEDULED' && !scheduledDate) return res.status(400).json({ success: false, message: 'Choose a scheduled delivery date' });
  const transaction = await db.sequelize.transaction();
  try {
    const order = await Order.findByPk(req.params.id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!order) { await transaction.rollback(); return res.status(404).json({ success: false, message: 'Order not found' }); }
    const fields = {
      status, scheduled_date: scheduledDate,
      carrier_name: String(req.body.carrier_name || '').trim() || null,
      vehicle_no: String(req.body.vehicle_no || '').trim() || null,
      received_by: String(req.body.received_by || '').trim() || null,
      remarks: String(req.body.remarks || '').trim() || null,
      updated_by: req.user?.id || null
    };
    if (status === 'DISPATCHED') fields.dispatched_at = new Date();
    if (status === 'DELIVERED') fields.delivered_at = new Date();
    const delivery = await Delivery.findOne({ where: { order_id: order.id }, transaction, lock: transaction.LOCK.UPDATE });
    if (delivery) await delivery.update(fields, { transaction });
    else await Delivery.create({ order_id: order.id, ...fields }, { transaction });
    if (status === 'DELIVERED' && order.order_status !== 'DELIVERED') {
      await OrderStatusHistory.create({ order_id: order.id, from_status: order.order_status, to_status: 'DELIVERED', remarks: 'Delivery marked delivered', changed_by: req.user?.id || null }, { transaction });
      await order.update({ order_status: 'DELIVERED' }, { transaction });
    }
    await transaction.commit();
    res.json({ success: true, message: 'Delivery updated successfully', data: await Order.findByPk(order.id, { include: baseIncludes }) });
  } catch (error) { if (!transaction.finished) await transaction.rollback(); replyError(res, error, 'Failed to update delivery'); }
};

exports.updateProduction = async (req, res) => {
  const status = String(req.body.status || '').toUpperCase();
  const stageId = Number(req.body.production_stage_id);
  if (!productionStatuses.includes(status)) return res.status(400).json({ success: false, message: 'Invalid production status' });
  if (!Number.isInteger(stageId) || stageId <= 0) return res.status(400).json({ success: false, message: 'Choose a valid production stage' });
  const expectedDate = req.body.expected_completion_date;
  if (!expectedDate || !/^\d{4}-\d{2}-\d{2}$/.test(expectedDate)) return res.status(400).json({ success: false, message: 'Expected completion date must use YYYY-MM-DD format' });
  const transaction = await db.sequelize.transaction();
  try {
    const job = await ProductionOrder.findByPk(req.params.productionOrderId, { include: [{ model: OrderItem, as: 'OrderItemId', attributes: ['id', 'order_id'] }], transaction, lock: transaction.LOCK.UPDATE });
    if (!job || String(job.OrderItemId?.order_id) !== String(req.params.id)) { await transaction.rollback(); return res.status(404).json({ success: false, message: 'Production job not found for this order' }); }
    const stage = await ProductionStage.findByPk(stageId, { transaction });
    if (!stage) { await transaction.rollback(); return res.status(400).json({ success: false, message: 'Production stage not found' }); }
    const previousStageId = job.production_stage_id;
    const previousStatus = job.status;
    const fields = { status, production_stage_id: stageId, expected_completion_date: expectedDate, notes: String(req.body.notes || '').trim() || null };
    if (status === 'IN_PROGRESS' && !job.start_date) fields.start_date = new Date().toISOString().slice(0, 10);
    if (status === 'COMPLETED') fields.completed_at = job.completed_at || new Date();
    else fields.completed_at = null;
    await job.update(fields, { transaction });
    if (stageId !== previousStageId || status !== previousStatus) {
      await ProductionStageLog.create({ production_order_id: job.id, production_stage_id: stageId, started_at: new Date(), completed_at: status === 'COMPLETED' ? new Date() : null, remarks: String(req.body.notes || '').trim().slice(0, 300) || null, updated_by: req.user?.id || null }, { transaction });
    }
    const linkedOrder = await Order.findByPk(req.params.id, { transaction, lock: transaction.LOCK.UPDATE });
    const transitionOrder = async (nextStatus, remarks) => {
      if (linkedOrder && linkedOrder.order_status !== nextStatus) {
        await OrderStatusHistory.create({ order_id: linkedOrder.id, from_status: linkedOrder.order_status, to_status: nextStatus, remarks, changed_by: req.user?.id || null }, { transaction });
        await linkedOrder.update({ order_status: nextStatus }, { transaction });
      }
    };
    if (status === 'IN_PROGRESS' && !['DELIVERED', 'CANCELLED'].includes(linkedOrder?.order_status)) await transitionOrder('IN_PRODUCTION', 'Production started');
    if (status === 'COMPLETED') {
      const itemIds = await OrderItem.findAll({ where: { order_id: req.params.id }, attributes: ['id'], raw: true, transaction });
      const incompleteJobs = await ProductionOrder.count({ where: { order_item_id: { [Op.in]: itemIds.map((item) => item.id) }, status: { [Op.ne]: 'COMPLETED' } }, transaction });
      if (incompleteJobs === 0 && linkedOrder?.order_status === 'IN_PRODUCTION') await transitionOrder('READY_FOR_DISPATCH', 'All production jobs completed');
    }
    await transaction.commit();
    res.json({ success: true, message: 'Production job updated successfully', data: await Order.findByPk(req.params.id, { include: baseIncludes }) });
  } catch (error) { if (!transaction.finished) await transaction.rollback(); replyError(res, error, 'Failed to update production job'); }
};
