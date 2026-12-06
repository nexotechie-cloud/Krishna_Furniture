'use strict';

const db = require('../models');
const { Op } = require('sequelize');
const {
  Order, Customer, CustomerAddress, OrderItem, Payment, Delivery, ProductionOrder,
  ProductionStage, ProductionStageLog, OrderStatusHistory, SofaModel, Mattress
} = db;

const orderStatuses = ['NEW', 'AWAITING_ADVANCE', 'CONFIRMED', 'IN_PRODUCTION', 'READY_FOR_DISPATCH', 'DISPATCHED', 'DELIVERED', 'CANCELLED'];
const paymentStatuses = ['PENDING', 'PARTIAL', 'PAID', 'REFUNDED'];
const deliveryStatuses = ['NOT_SCHEDULED', 'SCHEDULED', 'READY_FOR_DISPATCH', 'DISPATCHED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED'];
const productionStatuses = ['PENDING', 'IN_PROGRESS', 'QUALITY_CHECK', 'COMPLETED', 'DELAYED'];
const orderTransitions = {
  NEW: ['AWAITING_ADVANCE', 'CANCELLED'],
  AWAITING_ADVANCE: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['IN_PRODUCTION', 'CANCELLED'],
  IN_PRODUCTION: ['READY_FOR_DISPATCH', 'CANCELLED'],
  READY_FOR_DISPATCH: ['DISPATCHED', 'CANCELLED', 'IN_PRODUCTION'],
  DISPATCHED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: []
};

const baseIncludes = [
  { model: Customer, as: 'CustomerId', attributes: ['id', 'full_name', 'email', 'phone'], required: false },
  { model: CustomerAddress, as: 'ShippingAddressId', required: false },
  {
    model: OrderItem, as: 'Items', required: false,
    include: [
      { model: SofaModel, as: 'SofaModelId', attributes: ['id', 'name'], required: false },
      { model: Mattress, as: 'MattressId', attributes: ['id', 'name'], required: false },
      { model: ProductionOrder, as: 'ProductionOrders', required: false, include: [{ model: ProductionStage, as: 'ProductionStageId', attributes: ['id', 'name', 'sequence_no'], required: false }, { model: ProductionStageLog, as: 'Logs', required: false, include: [{ model: ProductionStage, as: 'ProductionStageId', attributes: ['id', 'name', 'sequence_no'], required: false }] }] }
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

const isValidDateOnly = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`)) && new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value;

const getProductionCompletion = async (orderId, transaction) => {
  const items = await OrderItem.findAll({ where: { order_id: orderId }, attributes: ['id'], raw: true, transaction });
  const finalStage = await ProductionStage.findOne({ where: { is_active: true }, order: [['sequence_no', 'DESC']], transaction });
  if (!items.length || !finalStage) return { items, finalStage, complete: false };
  const itemIds = items.map((item) => item.id);
  const jobs = await ProductionOrder.findAll({ where: { order_item_id: { [Op.in]: itemIds } }, attributes: ['id', 'order_item_id', 'production_stage_id', 'status'], transaction });
  const everyItemHasJob = items.every((item) => jobs.some((job) => String(job.order_item_id) === String(item.id)));
  const complete = everyItemHasJob && jobs.length > 0 && jobs.every((job) => job.status === 'COMPLETED' && Number(job.production_stage_id) === Number(finalStage.id));
  return { items, finalStage, jobs, complete };
};

const ensureProductionJobs = async (order, transaction) => {
  const items = await OrderItem.findAll({ where: { order_id: order.id }, attributes: ['id'], transaction });
  if (!items.length) throw Object.assign(new Error('Add at least one product to this order before starting production'), { status: 400 });
  const firstStage = await ProductionStage.findOne({ where: { is_active: true }, order: [['sequence_no', 'ASC']], transaction });
  if (!firstStage) throw Object.assign(new Error('Add an active production stage before starting production'), { status: 400 });
  const itemIds = items.map((item) => item.id);
  const existingJobs = await ProductionOrder.findAll({ where: { order_item_id: { [Op.in]: itemIds } }, attributes: ['order_item_id'], transaction });
  const existingItemIds = new Set(existingJobs.map((job) => String(job.order_item_id)));
  const expectedDate = order.expected_delivery_date || (() => {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() + 14);
    return date.toISOString().slice(0, 10);
  })();
  const missingItems = items.filter((item) => !existingItemIds.has(String(item.id)));
  if (missingItems.length) await ProductionOrder.bulkCreate(missingItems.map((item) => ({
    order_item_id: item.id,
    production_stage_id: firstStage.id,
    priority: 'NORMAL',
    status: 'PENDING',
    expected_completion_date: expectedDate
  })), { transaction });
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
      if ((req.query.from_date && !isValidDateOnly(String(req.query.from_date))) || (req.query.to_date && !isValidDateOnly(String(req.query.to_date)))) {
        return res.status(400).json({ success: false, message: 'Date filters must use valid YYYY-MM-DD dates' });
      }
      if (req.query.from_date && req.query.to_date && String(req.query.from_date) > String(req.query.to_date)) {
        return res.status(400).json({ success: false, message: 'From date must be on or before the to date' });
      }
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
    if (date && !isValidDateOnly(date)) return res.status(400).json({ success: false, message: 'Expected delivery date must be a valid YYYY-MM-DD date' });
    updates.expected_delivery_date = date;
  }
  if (req.body.cancel_reason !== undefined) updates.cancel_reason = String(req.body.cancel_reason).trim().slice(0, 255) || null;
  if (updates.order_status === 'CANCELLED' && !updates.cancel_reason) return res.status(400).json({ success: false, message: 'Enter a reason for cancelling this order' });
  if (!Object.keys(updates).length) return res.status(400).json({ success: false, message: 'No order changes were provided' });
  const transaction = await db.sequelize.transaction();
  try {
    const order = await Order.findByPk(req.params.id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!order) { await transaction.rollback(); return res.status(404).json({ success: false, message: 'Order not found' }); }
    if (order.order_status === 'DELIVERED' && updates.order_status && updates.order_status !== 'DELIVERED') {
      await transaction.rollback();
      return res.status(400).json({ success: false, message: 'A delivered order cannot return to an earlier order status' });
    }
    if (updates.order_status && updates.order_status !== order.order_status) {
      const resumingIncompleteProduction = order.order_status === 'READY_FOR_DISPATCH' && updates.order_status === 'IN_PRODUCTION';
      if (!(orderTransitions[order.order_status] || []).includes(updates.order_status)) {
        await transaction.rollback();
        return res.status(400).json({ success: false, message: `Order cannot move from ${order.order_status.replaceAll('_', ' ')} to ${updates.order_status.replaceAll('_', ' ')}` });
      }
      if (resumingIncompleteProduction) {
        const production = await getProductionCompletion(order.id, transaction);
        if (production.complete) { await transaction.rollback(); return res.status(400).json({ success: false, message: 'Production is complete; this order is already ready for dispatch' }); }
      }
      if (updates.order_status === 'READY_FOR_DISPATCH') {
        const production = await getProductionCompletion(order.id, transaction);
        if (!production.complete) { await transaction.rollback(); return res.status(400).json({ success: false, message: 'Complete the final production stage for every order item before marking the order ready for dispatch' }); }
      }
      if (updates.order_status === 'DELIVERED') {
        const delivered = await Delivery.findOne({ where: { order_id: order.id, status: 'DELIVERED' }, transaction });
        if (!delivered) { await transaction.rollback(); return res.status(400).json({ success: false, message: 'Complete delivery tracking before marking this order delivered' }); }
      }
      if (updates.order_status === 'DISPATCHED') {
        const dispatched = await Delivery.findOne({ where: { order_id: order.id, status: { [Op.in]: ['DISPATCHED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'] } }, transaction });
        if (!dispatched) { await transaction.rollback(); return res.status(400).json({ success: false, message: 'Update delivery tracking to Dispatched before changing the order status' }); }
      }
      await OrderStatusHistory.create({ order_id: order.id, from_status: order.order_status, to_status: updates.order_status, remarks: updates.cancel_reason || null, changed_by: req.user?.id || null }, { transaction });
    }
    await order.update(updates, { transaction });
    if (order.order_status === 'IN_PRODUCTION') await ensureProductionJobs(order, transaction);
    if (updates.expected_delivery_date !== undefined) {
      const delivery = await Delivery.findOne({ where: { order_id: order.id }, transaction, lock: transaction.LOCK.UPDATE });
      if (delivery && updates.expected_delivery_date === null && ['SCHEDULED', 'READY_FOR_DISPATCH'].includes(delivery.status)) {
        await transaction.rollback();
        return res.status(400).json({ success: false, message: 'Keep an expected delivery date while delivery is scheduled' });
      }
      if (delivery && !['DISPATCHED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(delivery.status)) {
        await delivery.update({ scheduled_date: updates.expected_delivery_date }, { transaction });
      }
    }
    await transaction.commit();
    res.json({ success: true, message: 'Order updated successfully', data: await Order.findByPk(order.id, { include: baseIncludes }) });
  } catch (error) { if (!transaction.finished) await transaction.rollback(); replyError(res, error, 'Failed to update order'); }
};

exports.updateDelivery = async (req, res) => {
  const status = String(req.body.status || '').toUpperCase();
  const scheduledDate = req.body.scheduled_date || null;
  if (!deliveryStatuses.includes(status)) return res.status(400).json({ success: false, message: 'Invalid delivery status' });
  if (scheduledDate && !isValidDateOnly(scheduledDate)) return res.status(400).json({ success: false, message: 'Scheduled date must be a valid YYYY-MM-DD date' });
  if (status === 'SCHEDULED' && !scheduledDate) return res.status(400).json({ success: false, message: 'Choose a scheduled delivery date' });
  const transaction = await db.sequelize.transaction();
  try {
    const order = await Order.findByPk(req.params.id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!order) { await transaction.rollback(); return res.status(404).json({ success: false, message: 'Order not found' }); }
    if (order.order_status === 'CANCELLED') { await transaction.rollback(); return res.status(400).json({ success: false, message: 'Delivery cannot be updated for a cancelled order' }); }
    if (order.order_status === 'DELIVERED' && status !== 'DELIVERED') { await transaction.rollback(); return res.status(400).json({ success: false, message: 'A delivered order cannot return to an earlier delivery status' }); }
    const fields = {
      status, scheduled_date: scheduledDate,
      carrier_name: String(req.body.carrier_name || '').trim() || null,
      tracking_reference: String(req.body.tracking_reference || '').trim() || null,
      vehicle_no: String(req.body.vehicle_no || '').trim() || null,
      received_by: String(req.body.received_by || '').trim() || null,
      remarks: String(req.body.remarks || '').trim() || null,
      updated_by: req.user?.id || null
    };
    const delivery = await Delivery.findOne({ where: { order_id: order.id }, transaction, lock: transaction.LOCK.UPDATE });
    const previousStatus = delivery?.status || 'NOT_SCHEDULED';
    const deliveryFlow = {
      NOT_SCHEDULED: ['NOT_SCHEDULED', 'SCHEDULED', 'FAILED'],
      SCHEDULED: ['SCHEDULED', 'NOT_SCHEDULED', 'READY_FOR_DISPATCH', 'FAILED'],
      READY_FOR_DISPATCH: ['READY_FOR_DISPATCH', 'DISPATCHED', 'FAILED'],
      DISPATCHED: ['DISPATCHED', 'IN_TRANSIT', 'FAILED'],
      IN_TRANSIT: ['IN_TRANSIT', 'OUT_FOR_DELIVERY', 'FAILED'],
      OUT_FOR_DELIVERY: ['OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED'],
      DELIVERED: ['DELIVERED'],
      FAILED: ['FAILED', 'SCHEDULED']
    };
    if (!(deliveryFlow[previousStatus] || []).includes(status)) {
      await transaction.rollback();
      return res.status(400).json({ success: false, message: `Delivery must advance from ${previousStatus.replaceAll('_', ' ')} one step at a time` });
    }
    if (status === 'READY_FOR_DISPATCH' && order.order_status !== 'READY_FOR_DISPATCH') {
      await transaction.rollback();
      return res.status(400).json({ success: false, message: 'Complete production and mark the order ready for dispatch before updating delivery readiness' });
    }
    if (status === 'NOT_SCHEDULED') fields.scheduled_date = null;
    if (status === 'DISPATCHED' && !['READY_FOR_DISPATCH', 'DISPATCHED'].includes(order.order_status)) {
      await transaction.rollback();
      return res.status(400).json({ success: false, message: 'Complete production and mark the order ready for dispatch before dispatching it' });
    }
    if (status === 'DISPATCHED' && !delivery?.dispatched_at) fields.dispatched_at = new Date();
    if (status === 'SCHEDULED' && previousStatus === 'FAILED') { fields.dispatched_at = null; fields.delivered_at = null; }
    if (status === 'DELIVERED') fields.delivered_at = delivery?.delivered_at || new Date();
    if (['DISPATCHED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(status) && (!fields.carrier_name || !fields.tracking_reference)) {
      await transaction.rollback();
      return res.status(400).json({ success: false, message: 'Carrier and tracking reference are required from dispatch onward' });
    }
    if (status === 'DELIVERED') {
      if (!delivery || !['OUT_FOR_DELIVERY', 'DELIVERED'].includes(delivery.status)) {
        await transaction.rollback();
        return res.status(400).json({ success: false, message: 'Move the delivery to Out for Delivery before confirming delivery' });
      }
    }
    if (delivery) await delivery.update(fields, { transaction });
    else await Delivery.create({ order_id: order.id, ...fields }, { transaction });
    if (status === 'DISPATCHED' && order.order_status === 'READY_FOR_DISPATCH') {
      await OrderStatusHistory.create({ order_id: order.id, from_status: order.order_status, to_status: 'DISPATCHED', remarks: 'Order dispatched', changed_by: req.user?.id || null }, { transaction });
      await order.update({ order_status: 'DISPATCHED' }, { transaction });
    }
    if (fields.scheduled_date && !['DISPATCHED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(status)) await order.update({ expected_delivery_date: fields.scheduled_date }, { transaction });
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
  if (!expectedDate || !isValidDateOnly(expectedDate)) return res.status(400).json({ success: false, message: 'Expected completion date must be a valid YYYY-MM-DD date' });
  const transaction = await db.sequelize.transaction();
  try {
    const job = await ProductionOrder.findByPk(req.params.productionOrderId, { include: [{ model: OrderItem, as: 'OrderItemId', attributes: ['id', 'order_id'] }], transaction, lock: transaction.LOCK.UPDATE });
    if (!job || String(job.OrderItemId?.order_id) !== String(req.params.id)) { await transaction.rollback(); return res.status(404).json({ success: false, message: 'Production job not found for this order' }); }
    const linkedOrder = await Order.findByPk(req.params.id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!linkedOrder) { await transaction.rollback(); return res.status(404).json({ success: false, message: 'Order not found' }); }
    const productionState = await getProductionCompletion(linkedOrder.id, transaction);
    const finalStage = productionState.finalStage;
    const canResumePrematureReady = linkedOrder.order_status === 'READY_FOR_DISPATCH' && !productionState.complete;
    if (!['CONFIRMED', 'IN_PRODUCTION'].includes(linkedOrder.order_status) && !canResumePrematureReady) {
      await transaction.rollback();
      return res.status(400).json({ success: false, message: `Production cannot be updated while the order is ${linkedOrder.order_status.replaceAll('_', ' ').toLowerCase()}` });
    }
    const stage = await ProductionStage.findByPk(stageId, { transaction });
    if (!stage || !stage.is_active) { await transaction.rollback(); return res.status(400).json({ success: false, message: 'Choose an active production stage' }); }
    const previousStageId = job.production_stage_id;
    const previousStatus = job.status;
    const previousNotes = job.notes || '';
    const previousStage = await ProductionStage.findByPk(previousStageId, { transaction });
    const productionStatusTransitions = {
      PENDING: ['PENDING', 'IN_PROGRESS', 'DELAYED'],
      IN_PROGRESS: ['PENDING', 'IN_PROGRESS', 'QUALITY_CHECK', 'COMPLETED', 'DELAYED'],
      QUALITY_CHECK: ['PENDING', 'QUALITY_CHECK', 'IN_PROGRESS', 'COMPLETED', 'DELAYED'],
      DELAYED: ['PENDING', 'DELAYED', 'IN_PROGRESS', 'QUALITY_CHECK', 'COMPLETED'],
      COMPLETED: ['COMPLETED']
    };
    if (stageId !== previousStageId) {
      if (previousStatus !== 'COMPLETED') {
        await transaction.rollback();
        return res.status(400).json({ success: false, message: 'Complete the current production stage before moving to the next stage' });
      }
      if (!previousStage || stage.sequence_no !== previousStage.sequence_no + 1) {
        await transaction.rollback();
        return res.status(400).json({ success: false, message: 'Production stages must be completed in sequence' });
      }
      if (!['PENDING', 'IN_PROGRESS', 'DELAYED', 'COMPLETED'].includes(status)) {
        await transaction.rollback();
        return res.status(400).json({ success: false, message: 'Choose a valid status for the next production stage' });
      }
      const completionLog = await ProductionStageLog.findOne({ where: { production_order_id: job.id, production_stage_id: previousStageId, completed_at: { [Op.ne]: null } }, order: [['completed_at', 'DESC']], transaction });
      if (!completionLog) await ProductionStageLog.create({ production_order_id: job.id, production_stage_id: previousStageId, started_at: job.start_date || new Date(), completed_at: new Date(), remarks: String(job.notes || '').trim().slice(0, 300) || null, updated_by: req.user?.id || null }, { transaction });
    } else if (!(productionStatusTransitions[previousStatus] || []).includes(status)) {
      await transaction.rollback();
      return res.status(400).json({ success: false, message: `Production status cannot move from ${previousStatus.replaceAll('_', ' ')} to ${status.replaceAll('_', ' ')}` });
    }
    const fields = { status, production_stage_id: stageId, expected_completion_date: expectedDate, notes: String(req.body.notes || '').trim() || null };
    if (status === 'IN_PROGRESS' && !job.start_date) fields.start_date = new Date().toISOString().slice(0, 10);
    if (status === 'PENDING') fields.start_date = null;
    if (status === 'COMPLETED') fields.completed_at = job.completed_at || new Date();
    else fields.completed_at = null;
    await job.update(fields, { transaction });
    if (status !== 'PENDING' && (stageId !== previousStageId || status !== previousStatus || String(req.body.notes || '').trim() !== String(previousNotes).trim())) {
      await ProductionStageLog.create({ production_order_id: job.id, production_stage_id: stageId, started_at: new Date(), completed_at: status === 'COMPLETED' ? new Date() : null, remarks: String(req.body.notes || '').trim().slice(0, 300) || null, updated_by: req.user?.id || null }, { transaction });
    }
    const transitionOrder = async (nextStatus, remarks) => {
      if (linkedOrder && linkedOrder.order_status !== nextStatus) {
        await OrderStatusHistory.create({ order_id: linkedOrder.id, from_status: linkedOrder.order_status, to_status: nextStatus, remarks, changed_by: req.user?.id || null }, { transaction });
        await linkedOrder.update({ order_status: nextStatus }, { transaction });
      }
    };
    if (canResumePrematureReady) await transitionOrder('IN_PRODUCTION', 'Production resumed because remaining stages were incomplete');
    if (status === 'IN_PROGRESS' && !['DELIVERED', 'CANCELLED'].includes(linkedOrder?.order_status)) await transitionOrder('IN_PRODUCTION', 'Production started');
    const finalProductionState = await getProductionCompletion(linkedOrder.id, transaction);
    if (finalProductionState.complete && linkedOrder.order_status === 'IN_PRODUCTION') await transitionOrder('READY_FOR_DISPATCH', 'All production stages completed for all order items');
    await transaction.commit();
    res.json({ success: true, message: 'Production job updated successfully', data: await Order.findByPk(req.params.id, { include: baseIncludes }) });
  } catch (error) { if (!transaction.finished) await transaction.rollback(); replyError(res, error, 'Failed to update production job'); }
};
