"use strict";

const { Op } = require("sequelize");
const db = require("../models");
const fs = require("fs/promises");
const path = require("path");
const crypto = require("crypto");

const IMAGE_DIR = path.join(__dirname, "..", "uploads", "mattresses", "images");
const IMAGE_TYPES = {
  "image/jpeg": {
    ext: ".jpg",
    ok: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  "image/png": {
    ext: ".png",
    ok: (b) =>
      b
        .subarray(0, 8)
        .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  "image/gif": {
    ext: ".gif",
    ok: (b) =>
      ["GIF87a", "GIF89a"].includes(b.subarray(0, 6).toString("ascii")),
  },
  "image/webp": {
    ext: ".webp",
    ok: (b) =>
      b.subarray(0, 4).toString("ascii") === "RIFF" &&
      b.subarray(8, 12).toString("ascii") === "WEBP",
  },
  "video/mp4": {
    ext: ".mp4",
    ok: (b) => b.subarray(4, 8).toString("ascii") === "ftyp",
  },
  "video/quicktime": {
    ext: ".mov",
    ok: (b) => b.subarray(4, 8).toString("ascii") === "ftyp",
  },
  "video/webm": {
    ext: ".webm",
    ok: (b) => b.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])),
  },
};
const { Mattress, MattressCategory, Size, Variant, Color, File } = db;
const includes = [
  {
    model: MattressCategory,
    as: "CategoryId",
    attributes: ["id", "name"],
    required: false,
  },
  {
    model: Size,
    as: "SizeId",
    attributes: ["id", "name", "dimensions"],
    required: false,
  },
  {
    model: Variant,
    as: "VariantId",
    attributes: ["id", "name"],
    required: false,
  },
  {
    model: Color,
    as: "ColorId",
    attributes: ["id", "name", "hex_code"],
    required: false,
  },
];

function fail(res, error) {
  if (
    error.name === "SequelizeUniqueConstraintError" ||
    error.original?.code === "ER_DUP_ENTRY"
  ) {
    return res.status(409).json({
      success: false,
      message: "Product code or slug already exists.",
    });
  }
  if (error.name === "SequelizeValidationError") {
    return res.status(400).json({
      success: false,
      message: error.errors.map((item) => item.message).join(" "),
    });
  }
  console.error("Mattress API error:", error);
  return res
    .status(500)
    .json({ success: false, message: "Unable to process mattress request." });
}

function validate(body, partial = false) {
  const errors = [];
  const required = ["name", "size_id", "variant_id", "price"];
  if (
    (!partial || "category_name" in body || "category_id" in body) &&
    !body.category_name &&
    !body.category_id
  )
    errors.push("Thickness is required.");
  for (const field of required) {
    if (
      (!partial || Object.prototype.hasOwnProperty.call(body, field)) &&
      (body[field] === undefined ||
        body[field] === null ||
        String(body[field]).trim() === "")
    ) {
      errors.push(`${field.replaceAll("_", " ")} is required.`);
    }
  }
  if (body.product_code && String(body.product_code).trim().length > 30)
    errors.push("Product code must be 30 characters or fewer.");
  if (body.name && String(body.name).trim().length > 120)
    errors.push("Mattress name must be 120 characters or fewer.");
  if (
    body.price !== undefined &&
    (!Number.isFinite(Number(body.price)) || Number(body.price) < 0)
  )
    errors.push("Price must be a valid non-negative number.");
  if (
    body.warranty_months !== undefined &&
    (!Number.isInteger(Number(body.warranty_months)) ||
      Number(body.warranty_months) < 0)
  )
    errors.push("Warranty must be a non-negative whole number.");
  if (
    body.stock_status !== undefined &&
    !["IN_STOCK", "LOW_STOCK", "OUT_OF_STOCK", "MADE_TO_ORDER"].includes(
      body.stock_status,
    )
  )
    errors.push("Invalid stock status.");
  if (
    body.status !== undefined &&
    !["ACTIVE", "INACTIVE"].includes(body.status)
  )
    errors.push("Invalid mattress status.");
  return errors;
}

const FIXED_CATEGORIES = ["4", "5", "6", "12"];

async function ensureFixedCategories(transaction) {
  const rows = [];
  for (const name of FIXED_CATEGORIES) {
    const [row] = await MattressCategory.findOrCreate({
      where: { name },
      defaults: { name, is_active: true },
      transaction,
    });
    if (!row.is_active) await row.update({ is_active: true }, { transaction });
    rows.push(row);
  }
  return rows;
}

async function nextProductCode(transaction) {
  const rows = await Mattress.findAll({
    attributes: ["product_code"],
    order: [["id", "DESC"]],
    transaction,
    ...(transaction ? { lock: transaction.LOCK.UPDATE } : {}),
  });
  let max = 0;
  for (const row of rows) {
    const match = /^MAT-(\d+)$/i.exec(row.product_code || "");
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `MAT-${String(max + 1).padStart(3, "0")}`;
}

function slugify(value) {
  return String(value)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const cleanMedia = (list) =>
  (Array.isArray(list) ? list : [])
    .map((i) => String(i?.url || "").trim())
    .filter((u) => u.startsWith("/uploads/") || /^https?:\/\//i.test(u))
    .map((url) => ({ url }));

const cleanIds = (list) =>
  [...new Set((Array.isArray(list) ? list : []).map(Number))].filter(
    (n) => n > 0,
  );
const cleanSpecs = (list) =>
  (Array.isArray(list) ? list : [])
    .map((s) => ({
      label: String(s?.label || "")
        .trim()
        .slice(0, 60),
      value: String(s?.value || "")
        .trim()
        .slice(0, 200),
    }))
    .filter((s) => s.label && s.value);
async function validSizes(ids, transaction) {
  const count = await Size.count({
    where: { id: ids, product_type: "MATTRESS", is_active: true },
    transaction,
  });
  return ids.length > 0 && count === ids.length;
}
async function cleanVariants(list, transaction) {
  const out = [];
  for (const v of Array.isArray(list) ? list : []) {
    const color = await Color.findOne({
      where: { id: v?.color_id ?? null, is_active: true },
      transaction,
    });
    const price = Number(v?.price);
    if (
      !color ||
      !Number.isFinite(price) ||
      price < 0 ||
      !["IN_STOCK", "LOW_STOCK", "OUT_OF_STOCK", "MADE_TO_ORDER"].includes(
        v.stock_status,
      )
    )
      return null;
    const size_ids = cleanIds(v.size_ids);
    if (!(await validSizes(size_ids, transaction))) return null;
    out.push({
      color_id: color.id,
      size_ids,
      price,
      stock_status: v.stock_status,
      images: cleanMedia(v.images),
    });
  }
  return out;
}

async function withColors(row) {
  const data = row.toJSON();
  const ids = (data.color_variants || []).map((v) => v.color_id);
  data.Colors = ids.length
    ? await Color.findAll({
        where: { id: ids },
        attributes: ["id", "name", "hex_code"],
      })
    : [];
  return data;
}

exports.list = async (req, res) => {
  try {
    const where = { deleted_at: null };
    const search = String(req.query.search || "").trim();
    const status = String(req.query.status || "all").toLowerCase();
    if (search)
      where[Op.or] = [
        { product_code: { [Op.like]: `%${search}%` } },
        { name: { [Op.like]: `%${search}%` } },
      ];
    if (status === "active") where.status = "ACTIVE";
    else if (status === "inactive") where.status = "INACTIVE";
    else if (status !== "all")
      return res
        .status(400)
        .json({ success: false, message: "Invalid status filter." });
    if (req.query.category_id) where.category_id = req.query.category_id;
    if (req.query.size_id) where.size_id = req.query.size_id;
    if (req.query.variant_id) where.variant_id = req.query.variant_id;
    const rows = await Mattress.findAll({
      where,
      include: includes,
      order: [
        ["updated_at", "DESC"],
        ["id", "DESC"],
      ],
    });
    return res.json({
      success: true,
      data: await Promise.all(rows.map(withColors)),
    });
  } catch (error) {
    return fail(res, error);
  }
};

exports.getById = async (req, res) => {
  try {
    const row = await Mattress.findOne({
      where: { id: req.params.id, deleted_at: null },
      include: includes,
    });
    if (!row)
      return res
        .status(404)
        .json({ success: false, message: "Mattress not found." });
    return res.json({ success: true, data: await withColors(row) });
  } catch (error) {
    return fail(res, error);
  }
};

exports.listCategories = async (_req, res) => {
  try {
    const rows = await MattressCategory.findAll({
      where: { is_active: true },
      order: [["name", "ASC"]],
    });
    return res.json({ success: true, data: rows });
  } catch (error) {
    return fail(res, error);
  }
};

exports.nextProductCode = async (_req, res) => {
  try {
    return res.json({
      success: true,
      data: { product_code: await nextProductCode() },
    });
  } catch (error) {
    return fail(res, error);
  }
};

exports.create = async (req, res) => {
  const body = req.body || {};
  const errors = validate({
    ...body,
    product_code: body.product_code || "AUTO",
  });
  if (errors.length)
    return res
      .status(400)
      .json({ success: false, message: errors.join(" "), errors });
  const transaction = await db.sequelize.transaction();
  try {
    const categories = await ensureFixedCategories(transaction);
    const categoryName = String(body.category_name || "").trim();
    const category = categories.find(
      (item) => item.name.toLowerCase() === categoryName.toLowerCase(),
    );
    const size = await Size.findOne({
      where: { id: body.size_id, product_type: "MATTRESS", is_active: true },
      transaction,
    });
    const variant = await Variant.findOne({
      where: { id: body.variant_id, product_type: "MATTRESS", is_active: true },
      transaction,
    });
    console.log({
      categoryName,
      category: !!category,
      size: !!size,
      variant: !!variant,
    });
    if (!category || !size || !variant) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message:
          "Select a valid category, active mattress size, and active mattress variant.",
      });
    }
    await MattressCategory.findOne({
      where: { id: categories[0].id },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    const productCode = await nextProductCode(transaction);
    const slug = `${slugify(body.name)}-${Date.now().toString(36)}`;
    const variants = await cleanVariants(body.color_variants, transaction);
    if (
      !variants ||
      !(await validSizes(cleanIds(body.size_ids), transaction))
    ) {
      await transaction.rollback();
      return res
        .status(400)
        .json({ success: false, message: "Invalid color details." });
    }
    const row = await Mattress.create(
      {
        product_code: productCode,
        name: String(body.name).trim(),
        category_id: category.id,
        size_id: size.id,
        variant_id: variant.id,
        color_id: body.color_id ? Number(body.color_id) : null,
        price: Number(body.price),
        stock_status: body.stock_status || "IN_STOCK",
        slug,
        warranty_months:
          body.warranty_months === undefined
            ? 12
            : Number(body.warranty_months),
        status: body.status || "ACTIVE",
        image_url: body.image_url ? String(body.image_url).trim() : null,
        images: cleanMedia(body.images),
        color_variants: variants,
        size_ids: cleanIds(body.size_ids),
        specs: cleanSpecs(body.specs),
        meta_description: body.meta_description
          ? String(body.meta_description).trim().slice(0, 255)
          : null,
        created_by: req.user?.id || null,
      },
      { transaction },
    );
    await transaction.commit();
    const saved = await Mattress.findByPk(row.id, { include: includes });
    return res.status(201).json({
      success: true,
      message: "Mattress created successfully.",
      data: await withColors(saved),
    });
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    return fail(res, error);
  }
};

exports.update = async (req, res) => {
  const body = req.body || {};
  const errors = validate(body, true);
  if (errors.length)
    return res
      .status(400)
      .json({ success: false, message: errors.join(" "), errors });
  try {
    const row = await Mattress.findOne({
      where: { id: req.params.id, deleted_at: null },
    });
    if (!row)
      return res
        .status(404)
        .json({ success: false, message: "Mattress not found." });
    const updates = {};
    for (const field of [
      "product_code",
      "name",
      "stock_status",
      "status",
      "image_url",
      "meta_title",
      "meta_description",
    ]) {
      if (Object.prototype.hasOwnProperty.call(body, field))
        updates[field] =
          body[field] === null ? null : String(body[field]).trim();
    }
    if ("price" in body) updates.price = Number(body.price);
    if ("warranty_months" in body)
      updates.warranty_months = Number(body.warranty_months);
    if (Object.prototype.hasOwnProperty.call(body, "category_name")) {
      const allowed = FIXED_CATEGORIES.find(
        (name) =>
          name.toLowerCase() ===
          String(body.category_name).trim().toLowerCase(),
      );
      if (!allowed)
        return res
          .status(400)
          .json({ success: false, message: "Invalid mattress category." });
      const category = await MattressCategory.findOne({
        where: { name: allowed, is_active: true },
      });
      if (!category)
        return res.status(400).json({
          success: false,
          message: "Fixed mattress categories have not been initialized yet.",
        });
      updates.category_id = category.id;
    }
    for (const [field, Model, extra] of [
      ["category_id", MattressCategory, { is_active: true }],
      ["size_id", Size, { product_type: "MATTRESS", is_active: true }],
      ["variant_id", Variant, { product_type: "MATTRESS", is_active: true }],
    ]) {
      if (field in body) {
        const found = await Model.findOne({
          where: { id: body[field], ...extra },
        });
        if (!found)
          return res.status(400).json({
            success: false,
            message: `Selected ${field.replace("_id", "")} is invalid or inactive.`,
          });
        updates[field] = found.id;
      }
    }
    if ("color_id" in body) {
      if (body.color_id) {
        const color = await Color.findOne({
          where: { id: body.color_id, is_active: true },
        });
        if (!color)
          return res.status(400).json({
            success: false,
            message: "Selected color is invalid or inactive.",
          });
        updates.color_id = color.id;
      } else {
        updates.color_id = null;
      }
    }
    if ("images" in body) updates.images = cleanMedia(body.images);
    if ("color_variants" in body) {
      const variants = await cleanVariants(body.color_variants);
      if (!variants)
        return res
          .status(400)
          .json({ success: false, message: "Invalid color details." });
      updates.color_variants = variants;
    }
    if ("size_ids" in body) {
      const ids = cleanIds(body.size_ids);
      if (!(await validSizes(ids)))
        return res
          .status(400)
          .json({ success: false, message: "Invalid size." });
      updates.size_ids = ids;
    }
    if ("specs" in body) updates.specs = cleanSpecs(body.specs);
    await row.update(updates);
    const saved = await Mattress.findByPk(row.id, { include: includes });
    return res.json({
      success: true,
      message: "Mattress updated successfully.",
      data: await withColors(saved),
    });
  } catch (error) {
    return fail(res, error);
  }
};

exports.setStatus = async (req, res) => {
  if (!["ACTIVE", "INACTIVE"].includes(req.body?.status))
    return res
      .status(400)
      .json({ success: false, message: "Status must be ACTIVE or INACTIVE." });
  try {
    const row = await Mattress.findOne({
      where: { id: req.params.id, deleted_at: null },
    });
    if (!row)
      return res
        .status(404)
        .json({ success: false, message: "Mattress not found." });
    await row.update({ status: req.body.status });
    return res.json({
      success: true,
      message: `Mattress ${req.body.status.toLowerCase()} successfully.`,
      data: row,
    });
  } catch (error) {
    return fail(res, error);
  }
};

exports.remove = async (req, res) => {
  const transaction = await db.sequelize.transaction();
  try {
    const row = await Mattress.findOne({
      where: { id: req.params.id, deleted_at: null },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!row) {
      await transaction.rollback();
      return res
        .status(404)
        .json({ success: false, message: "Mattress not found." });
    }
    const linked = db.OrderItem
      ? await db.OrderItem.count({
          where: { mattress_id: row.id },
          transaction,
        })
      : 0;
    if (linked > 0) {
      await transaction.rollback();
      return res.status(409).json({
        success: false,
        message:
          "This mattress is referenced by an order and cannot be deleted. Deactivate it instead.",
      });
    }
    await row.destroy({ transaction }); // real delete
    await transaction.commit();
    return res.json({
      success: true,
      message: "Mattress deleted successfully.",
    });
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    return fail(res, error);
  }
};
exports.uploadImage = async (req, res) => {
  try {
    const mime = String(req.headers["content-type"] || "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    const type = IMAGE_TYPES[mime];
    const buf = req.body;
    if (!type || !Buffer.isBuffer(buf) || !buf.length || !type.ok(buf))
      return res.status(400).json({
        success: false,
        message: "Upload a valid JPEG, PNG, GIF, or WebP image.",
      });
    const maxMb = mime.startsWith("video/") ? 50 : 5;
    if (buf.length > maxMb * 1024 * 1024)
      return res.status(400).json({
        success: false,
        message: `File must be ${maxMb} MB or smaller.`,
      });

    await fs.mkdir(IMAGE_DIR, { recursive: true });
    const name = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${type.ext}`;
    await fs.writeFile(path.join(IMAGE_DIR, name), buf, { flag: "wx" });
    return res.json({
      success: true,
      data: { image_url: `/uploads/mattresses/images/${name}` },
    });
  } catch (error) {
    return fail(res, error);
  }
};
