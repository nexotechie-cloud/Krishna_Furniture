'use strict';

const { Op } = require('sequelize');
const db = require('../models');

const associations = [
  { model: db.SofaModel, as: 'SofaModelId', attributes: ['id', 'name', 'sofa_type'], required: false },
  { model: db.Mattress, as: 'MattressId', attributes: ['id', 'name'], required: false },
  { model: db.Variant, as: 'VariantId', attributes: ['id', 'name'], required: false },
  { model: db.Size, as: 'SizeId', attributes: ['id', 'name'], required: false },
  { model: db.Quality, as: 'QualityId', attributes: ['id', 'name'], required: false }
];

const tupleWhere = (price) => ({
  product_type: price.product_type,
  sofa_model_id: price.sofa_model_id,
  mattress_id: price.mattress_id,
  variant_id: price.variant_id,
  quality_id: price.quality_id,
  size_id: price.size_id,
  color_group_id: price.color_group_id
});

const getProductName = price => price.product_type === 'SOFA'
  ? price.SofaModelId?.name
  : price.MattressId?.name;

exports.list = async (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const rows = await db.Price.findAll({
      where: { status: 'ACTIVE', effective_date: { [Op.lte]: today } },
      include: associations,
      order: [['effective_date', 'DESC'], ['id', 'DESC']]
    });
    const latest = new Map();
    for (const row of rows) {
      const key = [row.product_type, row.sofa_model_id, row.mattress_id, row.variant_id, row.quality_id, row.size_id, row.color_group_id].join(':');
      if (!latest.has(key)) latest.set(key, row);
    }
    return res.json({ success: true, data: [...latest.values()].map(row => ({
      id: row.id,
      productType: row.product_type,
      productName: getProductName(row) || 'Unnamed product',
      variant: row.VariantId?.name || '—',
      size: row.SizeId?.name || '—',
      currentPrice: row.amount,
      effectiveDate: row.effective_date,
      status: row.status,
      sofaModelId: row.sofa_model_id,
      mattressId: row.mattress_id,
      qualityId: row.quality_id,
      colorGroupId: row.color_group_id
    })) });
  } catch (error) {
    console.error('Pricing list failed:', error);
    return res.status(500).json({ success: false, message: 'Unable to load pricing records' });
  }
};

exports.history = async (req, res) => {
  try {
    const selected = await db.Price.findByPk(req.params.id, { include: associations });
    if (!selected) return res.status(404).json({ success: false, message: 'Pricing record not found' });
    const records = await db.Price.findAll({
      where: tupleWhere(selected),
      attributes: ['id', 'amount', 'effective_date', 'created_at'],
      order: [['effective_date', 'DESC'], ['id', 'DESC']]
    });
    return res.json({
      success: true,
      data: {
        productName: getProductName(selected) || 'Unnamed product',
        records: records.map(record => ({ id: record.id, price: record.amount, effectiveDate: record.effective_date }))
      }
    });
  } catch (error) {
    console.error('Pricing history failed:', error);
    return res.status(500).json({ success: false, message: 'Unable to load pricing history' });
  }
};

exports.update = async (req, res) => {
  const amount = Number(req.body?.amount);
  const effectiveDate = String(req.body?.effectiveDate || '');
  if (!Number.isFinite(amount) || amount <= 0 || amount > 9999999999.99) {
    return res.status(400).json({ success: false, message: 'Enter a valid positive price amount' });
  }
  const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(effectiveDate) ? new Date(`${effectiveDate}T00:00:00Z`) : null;
  if (!parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== effectiveDate) {
    return res.status(400).json({ success: false, message: 'Choose a valid effective date' });
  }
  const today = new Date().toISOString().slice(0, 10);
  if (effectiveDate < today) return res.status(400).json({ success: false, message: 'Effective date cannot be in the past' });

  const transaction = await db.sequelize.transaction();
  try {
    const selected = await db.Price.findByPk(req.params.id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!selected || selected.status !== 'ACTIVE') {
      await transaction.rollback();
      return res.status(404).json({ success: false, message: 'Active pricing record not found' });
    }
    const duplicate = await db.Price.findOne({
      where: { ...tupleWhere(selected), effective_date: effectiveDate, status: 'ACTIVE' },
      transaction,
      lock: transaction.LOCK.UPDATE
    });
    if (duplicate) {
      await transaction.rollback();
      return res.status(409).json({ success: false, message: 'A price is already scheduled for this effective date' });
    }
    const next = await db.Price.create({
      ...tupleWhere(selected),
      amount: amount.toFixed(2),
      effective_date: effectiveDate,
      status: 'ACTIVE',
      created_by: req.user.id
    }, { transaction });
    await db.PriceHistory.create({
      price_id: next.id,
      old_amount: selected.amount,
      new_amount: amount.toFixed(2),
      change_type: 'UPDATED',
      changed_by: req.user.id
    }, { transaction });
    await transaction.commit();
    return res.json({ success: true, message: 'Price updated successfully' });
  } catch (error) {
    await transaction.rollback();
    console.error('Price update failed:', error);
    return res.status(500).json({ success: false, message: 'Unable to save price update' });
  }
};
