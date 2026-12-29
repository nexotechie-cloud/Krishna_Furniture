'use strict';
const { Op } = require('sequelize');
const { Quality, SofaModel, SofaConfiguration, Price } = require('../models');

exports.list = async (req, res) => {
  try {
    const where = {};
    if (req.query.search) where.name = { [Op.like]: `%${String(req.query.search).trim()}%` };
    if (req.query.status === 'active') where.is_active = true;
    if (req.query.status === 'inactive') where.is_active = false;
    const data = await Quality.findAll({ where, order: [['name', 'ASC']] });
    res.json({ success: true, data });
  } catch (e) { res.status(500).json({ success: false, message: 'Unable to load qualities.' }); }
};
function values(body) {
  const name = String(body.name || '').trim();
  if (!name || name.length > 80 || typeof body.is_active !== 'boolean')
    throw Object.assign(new Error('Enter a quality name and status.'), { status: 400 });
  return { name, is_active: body.is_active, updated_at: new Date() };
}
function failure(res, e) {
  if (e.name === 'SequelizeUniqueConstraintError') return res.status(409).json({ success: false, message: 'A quality with this name already exists.' });
  return res.status(e.status || 500).json({ success: false, message: e.status ? e.message : 'Unable to save quality.' });
}
exports.create = async (req, res) => {
  try { const data = await Quality.create({ ...values(req.body || {}), rank_order: 0 }); res.status(201).json({ success: true, data }); }
  catch (e) { failure(res, e); }
};
exports.update = async (req, res) => {
  try {
    const row = await Quality.findByPk(req.params.id);
    if (!row) return res.status(404).json({ success: false, message: 'Quality not found.' });
    await row.update(values(req.body || {}));
    res.json({ success: true, data: row });
  } catch (e) { failure(res, e); }
};
exports.remove = async (req, res) => {
  try {
    const row = await Quality.findByPk(req.params.id);
    if (!row) return res.status(404).json({ success: false, message: 'Quality not found.' });
    const counts = await Promise.all([SofaModel.count({ where: { quality_id: row.id } }), SofaConfiguration.count({ where: { quality_id: row.id } }), Price.count({ where: { quality_id: row.id } })]);
    if (counts.some(Boolean)) return res.status(409).json({ success: false, message: 'This quality is in use. Set it inactive instead.' });
    await row.destroy();
    res.json({ success: true });
  } catch (e) { failure(res, e); }
};
