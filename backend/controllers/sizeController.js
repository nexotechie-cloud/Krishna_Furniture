"use strict";
const { Op } = require("sequelize");
const db = require("../models");
const { Size } = db;
const validType = (v) => v === "SOFA" || v === "MATTRESS";
const shape = (x) => ({
  id: x.id,
  product_type: x.product_type,
  name: x.name,
  dimensions: x.dimensions,
  is_active: Boolean(x.is_active),
  created_at: x.created_at,
  updated_at: x.updated_at,
});
function err(res, e) {
  if (
    e.name === "SequelizeForeignKeyConstraintError" ||
    e.original?.code === "ER_ROW_IS_REFERENCED_2"
  )
    return res
      .status(409)
      .json({
        success: false,
        message:
          "This size is used in products or prices. Deactivate it instead of deleting.",
      });
  if (
    e.name === "SequelizeUniqueConstraintError" ||
    e.original?.code === "ER_DUP_ENTRY"
  )
    return res.status(409).json({
      success: false,
      message: "A size with these details already exists.",
    });
  if (e.name === "SequelizeValidationError")
    return res.status(400).json({
      success: false,
      message: e.errors.map((x) => x.message).join(" "),
    });
  console.error("Size API error:", e.message);
  return res
    .status(500)
    .json({ success: false, message: "Unable to process size request." });
}
function validate(b, partial = false) {
  const errors = [];
  if (!partial || "name" in b) {
    if (typeof b.name !== "string" || !b.name.trim())
      errors.push("Size name is required.");
    else if (b.name.trim().length > 80)
      errors.push("Size name must be 80 characters or fewer.");
  }
  if (!partial || "product_type" in b) {
    if (!validType(b.product_type))
      errors.push("Product type must be SOFA or MATTRESS.");
  }
  if (
    "dimensions" in b &&
    b.dimensions !== null &&
    b.dimensions !== undefined &&
    (typeof b.dimensions !== "string" || b.dimensions.length > 60)
  )
    errors.push("Dimensions must be 60 characters or fewer.");
  if ("is_active" in b && typeof b.is_active !== "boolean")
    errors.push("is_active must be a boolean.");
  return errors;
}
exports.list = async (req, res) => {
  try {
    const where = {};
    const search = String(req.query.search || "").trim();
    const status = String(req.query.status || "all").toLowerCase();
    if (search)
      where[Op.or] = [
        { name: { [Op.like]: `%${search}%` } },
        { dimensions: { [Op.like]: `%${search}%` } },
      ];
    if (req.query.product_type) {
      if (!validType(req.query.product_type))
        return res
          .status(400)
          .json({ success: false, message: "Invalid product_type." });
      where.product_type = req.query.product_type;
    }
    if (status === "active") where.is_active = true;
    else if (status === "inactive") where.is_active = false;
    else if (status !== "all")
      return res
        .status(400)
        .json({ success: false, message: "Invalid status filter." });
    const rows = await Size.findAll({
      where,
      order: [
        ["updated_at", "DESC"],
        ["id", "DESC"],
      ],
    });
    res.json({ success: true, data: rows.map(shape) });
  } catch (e) {
    err(res, e);
  }
};
exports.getById = async (req, res) => {
  try {
    const x = await Size.findByPk(req.params.id);
    if (!x)
      return res
        .status(404)
        .json({ success: false, message: "Size not found." });
    res.json({ success: true, data: shape(x) });
  } catch (e) {
    err(res, e);
  }
};
exports.create = async (req, res) => {
  const b = req.body || {},
    errors = validate(b);
  if (errors.length)
    return res
      .status(400)
      .json({ success: false, message: errors.join(" "), errors });
  try {
    const name = b.name.trim();
    const dup = await Size.findOne({
      where: { name, product_type: b.product_type },
    });
    if (dup)
      return res.status(409).json({
        success: false,
        message: "A size with this name already exists for this product type.",
      });
    const x = await Size.create({
      name,
      product_type: b.product_type,
      dimensions: b.dimensions?.trim() || null,
      is_active: typeof b.is_active === "boolean" ? b.is_active : true,
    });
    res
      .status(201)
      .json({ success: true, message: "Size created.", data: shape(x) });
  } catch (e) {
    err(res, e);
  }
};
exports.update = async (req, res) => {
  const b = req.body || {},
    errors = validate(b, true);
  if (errors.length)
    return res
      .status(400)
      .json({ success: false, message: errors.join(" "), errors });
  try {
    const x = await Size.findByPk(req.params.id);
    if (!x)
      return res
        .status(404)
        .json({ success: false, message: "Size not found." });
    const nextName = "name" in b ? b.name.trim() : x.name,
      nextType = "product_type" in b ? b.product_type : x.product_type;
    const dup = await Size.findOne({
      where: { id: { [Op.ne]: x.id }, name: nextName, product_type: nextType },
    });
    if (dup)
      return res.status(409).json({
        success: false,
        message: "A size with this name already exists for this product type.",
      });
    const u = {};
    if ("name" in b) u.name = nextName;
    if ("product_type" in b) u.product_type = nextType;
    if ("dimensions" in b) u.dimensions = b.dimensions?.trim() || null;
    if ("is_active" in b) u.is_active = b.is_active;
    await x.update(u);
    res.json({ success: true, message: "Size updated.", data: shape(x) });
  } catch (e) {
    err(res, e);
  }
};
exports.setStatus = async (req, res) => {
  if (typeof req.body?.is_active !== "boolean")
    return res
      .status(400)
      .json({ success: false, message: "is_active must be a boolean." });
  try {
    const x = await Size.findByPk(req.params.id);
    if (!x)
      return res
        .status(404)
        .json({ success: false, message: "Size not found." });
    await x.update({ is_active: req.body.is_active });
    res.json({
      success: true,
      message: "Size status updated.",
      data: shape(x),
    });
  } catch (e) {
    err(res, e);
  }
};

exports.deleteById = async (req, res) => {
  try {
    const x = await Size.findByPk(req.params.id);
    if (!x)
      return res
        .status(404)
        .json({ success: false, message: "Size not found." });
    await x.destroy();
    return res.json({ success: true, message: "Size deleted successfully." });
  } catch (e) {
    err(res, e);
  }
};
