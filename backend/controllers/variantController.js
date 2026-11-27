"use strict";
const { Op } = require("sequelize");
const db = require("../models");
const { Variant, Mattress, SofaConfiguration, Price, OrderItem } = db;
const validType = (v) => v === "SOFA" || v === "MATTRESS";
const shape = (x) => ({
  id: x.id,
  product_type: x.product_type,
  name: x.name,
  is_active: Boolean(x.is_active),
  created_at: x.created_at,
  updated_at: x.updated_at,
});
function err(res, e) {
  if (
    e.name === "SequelizeForeignKeyConstraintError" ||
    e.original?.code === "ER_ROW_IS_REFERENCED_2"
  )
    return res.status(409).json({
      success: false,
      message:
        "This variant is used in products or prices. Deactivate it instead of deleting.",
    });
  if (
    e.name === "SequelizeUniqueConstraintError" ||
    e.original?.code === "ER_DUP_ENTRY"
  )
    return res.status(409).json({
      success: false,
      message: "A variant with these details already exists.",
    });
  if (e.name === "SequelizeValidationError")
    return res.status(400).json({
      success: false,
      message: e.errors.map((x) => x.message).join(" "),
    });
  console.error("Variant API error:", e.message);
  return res
    .status(500)
    .json({ success: false, message: "Unable to process variant request." });
}
function validate(b, partial = false) {
  const errors = [];
  if (!partial || "name" in b) {
    if (typeof b.name !== "string" || !b.name.trim())
      errors.push("Variant name is required.");
    else if (b.name.trim().length > 80)
      errors.push("Variant name must be 80 characters or fewer.");
  }
  if (!partial || "product_type" in b) {
    if (!validType(b.product_type))
      errors.push("Product type must be SOFA or MATTRESS.");
  }
  if ("is_active" in b && typeof b.is_active !== "boolean")
    errors.push("is_active must be a boolean.");
  return errors;
}
exports.list = async (req, res) => {
  try {
    const where = {};
    const search = String(req.query.search || "").trim();
    const status = String(req.query.status || "all").toLowerCase();
    if (search) where.name = { [Op.like]: `%${search}%` };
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
    const rows = await Variant.findAll({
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
    const x = await Variant.findByPk(req.params.id);
    if (!x)
      return res
        .status(404)
        .json({ success: false, message: "Variant not found." });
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
    const dup = await Variant.findOne({
      where: { name, product_type: b.product_type },
    });
    if (dup)
      return res.status(409).json({
        success: false,
        message:
          "A variant with this name already exists for this product type.",
      });
    const x = await Variant.create({
      name,
      product_type: b.product_type,
      is_active: typeof b.is_active === "boolean" ? b.is_active : true,
    });
    res
      .status(201)
      .json({ success: true, message: "Variant created.", data: shape(x) });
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
    const x = await Variant.findByPk(req.params.id);
    if (!x)
      return res
        .status(404)
        .json({ success: false, message: "Variant not found." });
    const name = "name" in b ? b.name.trim() : x.name,
      type = "product_type" in b ? b.product_type : x.product_type;
    const dup = await Variant.findOne({
      where: { id: { [Op.ne]: x.id }, name, product_type: type },
    });
    if (dup)
      return res.status(409).json({
        success: false,
        message:
          "A variant with this name already exists for this product type.",
      });
    const u = {};
    if ("name" in b) u.name = name;
    if ("product_type" in b) u.product_type = type;
    if ("is_active" in b) u.is_active = b.is_active;
    await x.update(u);
    res.json({ success: true, message: "Variant updated.", data: shape(x) });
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
    const x = await Variant.findByPk(req.params.id);
    if (!x)
      return res
        .status(404)
        .json({ success: false, message: "Variant not found." });
    await x.update({ is_active: req.body.is_active });
    res.json({
      success: true,
      message: "Variant status updated.",
      data: shape(x),
    });
  } catch (e) {
    err(res, e);
  }
};

// Mattresses "deleted" earlier were only hidden and still block the variant.
// They count as deleted, so remove them here (unless an order uses them).
async function purgeArchivedMattresses(variantId, transaction) {
  const archived = await Mattress.findAll({
    where: { variant_id: variantId, deleted_at: { [Op.ne]: null } },
    attributes: ["id"],
    transaction,
  });
  if (!archived.length) return;
  const ids = archived.map((row) => row.id);
  const ordered = OrderItem
    ? await OrderItem.findAll({
        where: { mattress_id: ids },
        attributes: ["mattress_id"],
        group: ["mattress_id"],
        transaction,
      })
    : [];
  const keep = new Set(ordered.map((row) => Number(row.mattress_id)));
  const removable = ids.filter((id) => !keep.has(Number(id)));
  if (removable.length)
    await Mattress.destroy({ where: { id: removable }, transaction });
}

exports.deleteById = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0)
    return res
      .status(400)
      .json({ success: false, message: "Invalid variant id." });

  const transaction = await db.sequelize.transaction();
  try {
    const x = await Variant.findByPk(id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!x) {
      await transaction.rollback();
      return res
        .status(404)
        .json({ success: false, message: "Variant not found." });
    }

    await purgeArchivedMattresses(id, transaction);

    const [mattresses, archivedOrdered, sofaConfigurations, prices] =
      await Promise.all([
        Mattress.count({
          where: { variant_id: id, deleted_at: null },
          transaction,
        }),
        Mattress.count({
          where: { variant_id: id, deleted_at: { [Op.ne]: null } },
          transaction,
        }),
        SofaConfiguration.count({ where: { variant_id: id }, transaction }),
        Price.count({ where: { variant_id: id }, transaction }),
      ]);
    const parts = [];
    if (mattresses)
      parts.push(`${mattresses} mattress${mattresses === 1 ? "" : "es"}`);
    if (archivedOrdered)
      parts.push(
        `${archivedOrdered} removed mattress${archivedOrdered === 1 ? "" : "es"} kept for order history`,
      );
    if (sofaConfigurations)
      parts.push(
        `${sofaConfigurations} sofa configuration${sofaConfigurations === 1 ? "" : "s"}`,
      );
    if (prices) parts.push(`${prices} price${prices === 1 ? "" : "s"}`);
    if (parts.length) {
      await transaction.rollback();
      return res.status(409).json({
        success: false,
        message: `"${x.name}" is still used by ${parts.join(", ")}. Remove or change those first, or deactivate the variant instead of deleting it.`,
      });
    }

    await x.destroy({ transaction });
    await transaction.commit();
    return res.json({
      success: true,
      message: "Variant deleted successfully.",
    });
  } catch (e) {
    if (!transaction.finished) await transaction.rollback();
    err(res, e);
  }
};
