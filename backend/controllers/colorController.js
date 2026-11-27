"use strict";

const { Op } = require("sequelize");
const db = require("../models");
const { Color, ColorGroup, SofaColor, CartItem, OrderItem, Mattress } = db;
const isValidHex = (value) =>
  typeof value === "string" && /^#[0-9A-Fa-f]{6}$/.test(value.trim());
const normalizeColor = (color) => {
  const value = color.get ? color.get({ plain: true }) : color;
  return {
    id: value.id,
    color_group_id: value.color_group_id,
    name: value.name,
    hex_code: String(value.hex_code || "").toUpperCase(),
    is_active: Boolean(value.is_active),
    created_at: value.created_at,
    updated_at: value.updated_at,
  };
};
const findHexDuplicate = (hex_code, excludeId, transaction) =>
  Color.findOne({
    where: {
      hex_code,
      ...(excludeId ? { id: { [Op.ne]: excludeId } } : {}),
    },
    transaction,
  });

async function getDefaultColorGroupId(transaction) {
  let group = await ColorGroup.findOne({
    where: { is_active: true },
    order: [["id", "ASC"]],
    transaction,
  });
  if (!group) {
    [group] = await ColorGroup.findOrCreate({
      where: { name: "Upholstery" },
      defaults: {
        name: "Upholstery",
        description: "Default group for upholstery colors",
        is_active: true,
      },
      transaction,
    });
    if (!group.is_active) {
      await group.update({ is_active: true }, { transaction });
    }
  }
  return group.id;
}

function validatePayload(body, { partial = false } = {}) {
  const errors = [];
  if (!partial || Object.prototype.hasOwnProperty.call(body, "name")) {
    if (typeof body.name !== "string" || !body.name.trim())
      errors.push("Color name is required.");
    else if (body.name.trim().length > 80)
      errors.push("Color name must be 80 characters or fewer.");
  }
  if (!partial || Object.prototype.hasOwnProperty.call(body, "hex_code")) {
    if (!isValidHex(body.hex_code))
      errors.push(
        "Color code must be a valid 6-digit hex value, such as #315C4A.",
      );
  }
  if (
    Object.prototype.hasOwnProperty.call(body, "is_active") &&
    typeof body.is_active !== "boolean"
  ) {
    errors.push("is_active must be a boolean.");
  }
  return errors;
}
function sendError(res, error) {
  if (error.name === "SequelizeForeignKeyConstraintError") {
    return res.status(409).json({
      success: false,
      message:
        "This color is used in products. Deactivate it instead of deleting.",
    });
  }
  if (
    error.name === "SequelizeUniqueConstraintError" ||
    error.original?.code === "ER_DUP_ENTRY"
  ) {
    return res.status(409).json({
      success: false,
      message: "A color with this name already exists.",
    });
  }
  if (error.name === "SequelizeValidationError") {
    return res.status(400).json({
      success: false,
      message: error.errors.map((item) => item.message).join(" "),
    });
  }
  console.error("Color API error:", error.message);
  return res.status(500).json({
    success: false,
    message: "An unexpected error occurred while processing the color.",
  });
}

exports.listColors = async (req, res) => {
  try {
    const where = {};
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";
    const status =
      typeof req.query.status === "string"
        ? req.query.status.toLowerCase()
        : "all";
    if (search) {
      where[Op.or] = [
        { name: { [Op.like]: `%${search}%` } },
        { hex_code: { [Op.like]: `%${search}%` } },
      ];
    }
    if (status === "active") where.is_active = true;
    else if (status === "inactive") where.is_active = false;
    else if (status !== "all")
      return res.status(400).json({
        success: false,
        message: "Status must be all, active, or inactive.",
      });

    const colors = await Color.findAll({
      where,
      order: [
        ["updated_at", "DESC"],
        ["id", "DESC"],
      ],
    });
    return res.json({ success: true, data: colors.map(normalizeColor) });
  } catch (error) {
    return sendError(res, error);
  }
};

exports.getColorById = async (req, res) => {
  try {
    const color = await Color.findByPk(req.params.id);
    if (!color)
      return res
        .status(404)
        .json({ success: false, message: "Color not found." });
    return res.json({ success: true, data: normalizeColor(color) });
  } catch (error) {
    return sendError(res, error);
  }
};

exports.createColor = async (req, res) => {
  const errors = validatePayload(req.body || {});
  if (errors.length)
    return res
      .status(400)
      .json({ success: false, message: errors.join(" "), errors });

  const transaction = await db.sequelize.transaction();
  try {
    const name = req.body.name.trim();
    const hex_code = req.body.hex_code.trim().toUpperCase();
    const existing = await Color.findOne({ where: { name }, transaction });
    if (existing) {
      await transaction.rollback();
      return res.status(409).json({
        success: false,
        message: "A color with this name already exists.",
      });
    }
    const hexDuplicate = await findHexDuplicate(hex_code, null, transaction);
    if (hexDuplicate) {
      await transaction.rollback();
      return res.status(409).json({
        success: false,
        message: `Color code ${hex_code} already exists.`,
      });
    }
    const color_group_id = await getDefaultColorGroupId(transaction);
    const color = await Color.create(
      {
        color_group_id,
        name,
        hex_code,
        is_active:
          typeof req.body.is_active === "boolean" ? req.body.is_active : true,
      },
      { transaction },
    );
    await transaction.commit();
    return res.status(201).json({
      success: true,
      message: "Color created successfully.",
      data: normalizeColor(color),
    });
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    return sendError(res, error);
  }
};

exports.updateColor = async (req, res) => {
  const errors = validatePayload(req.body || {}, { partial: true });
  if (errors.length)
    return res
      .status(400)
      .json({ success: false, message: errors.join(" "), errors });
  if (
    !Object.keys(req.body || {}).some((key) =>
      ["name", "hex_code", "is_active"].includes(key),
    )
  ) {
    return res.status(400).json({
      success: false,
      message: "Provide at least one supported field to update.",
    });
  }

  try {
    const color = await Color.findByPk(req.params.id);
    if (!color)
      return res
        .status(404)
        .json({ success: false, message: "Color not found." });
    const updates = {};
    if (Object.prototype.hasOwnProperty.call(req.body, "name"))
      updates.name = req.body.name.trim();
    if (Object.prototype.hasOwnProperty.call(req.body, "hex_code"))
      updates.hex_code = req.body.hex_code.trim().toUpperCase();
    if (Object.prototype.hasOwnProperty.call(req.body, "is_active"))
      updates.is_active = req.body.is_active;
    if (updates.hex_code) {
      const hexDuplicate = await findHexDuplicate(updates.hex_code, color.id);
      if (hexDuplicate) {
        return res.status(409).json({
          success: false,
          message: `Color code ${updates.hex_code} already exists.`,
        });
      }
    }
    await color.update(updates);
    return res.json({
      success: true,
      message: "Color updated successfully.",
      data: normalizeColor(color),
    });
  } catch (error) {
    return sendError(res, error);
  }
};

exports.setColorStatus = async (req, res) => {
  if (typeof req.body?.is_active !== "boolean") {
    return res
      .status(400)
      .json({ success: false, message: "is_active must be true or false." });
  }
  try {
    const color = await Color.findByPk(req.params.id);
    if (!color)
      return res
        .status(404)
        .json({ success: false, message: "Color not found." });
    await color.update({ is_active: req.body.is_active });
    return res.json({
      success: true,
      message: `Color ${color.is_active ? "activated" : "deactivated"} successfully.`,
      data: normalizeColor(color),
    });
  } catch (error) {
    return sendError(res, error);
  }
};
exports.deleteColor = async (req, res) => {
  try {
    const color = await Color.findByPk(req.params.id);
    if (!color)
      return res
        .status(404)
        .json({ success: false, message: "Color not found." });

    // Block delete if the color is used by any sofa, mattress, cart, or order
    const usedIn = [];
    const checks = [
      [SofaColor, "Sofa Management"],
      [Mattress, "Mattress Management"],
      [CartItem, "carts"],
      [OrderItem, "orders"],
    ];
    for (const [Model, label] of checks) {
      if (Model && (await Model.count({ where: { color_id: color.id } })) > 0) {
        usedIn.push(label);
      }
    }
    if (usedIn.length > 0) {
      return res.status(409).json({
        success: false,
        message: `This color is used in ${usedIn.join(", ")}. Deactivate it instead of deleting.`,
      });
    }

    await color.destroy();
    return res.json({ success: true, message: "Color deleted successfully." });
  } catch (error) {
    return sendError(res, error);
  }
};
