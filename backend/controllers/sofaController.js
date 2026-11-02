"use strict";

const db = require("../models");
const fs = require("fs/promises");
const path = require("path");
const crypto = require("crypto");
const { Op } = require("sequelize");
const { SofaModel, SofaConfiguration, SofaImage, File, User } = db;
const sofaTypes = ["2_SEATER", "3_SEATER", "5_SEATER", "L_SHAPE", "CHAISE"];
const statuses = ["DRAFT", "ACTIVE", "INACTIVE"];
const imageDirectory = path.join(
  __dirname,
  "..",
  "uploads",
  "sofa-management",
  "images",
);
const imageTypes = {
  "image/jpeg": {
    extension: ".jpg",
    signature: (data) =>
      data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff,
  },
  "image/png": {
    extension: ".png",
    signature: (data) =>
      data
        .subarray(0, 8)
        .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  "image/gif": {
    extension: ".gif",
    signature: (data) => data.subarray(0, 3).toString() === "GIF",
  },
  "image/webp": {
    extension: ".webp",
    signature: (data) =>
      data.subarray(0, 4).toString() === "RIFF" &&
      data.subarray(8, 12).toString() === "WEBP",
  },
};

const parseBody = (req) => {
  if (!Buffer.isBuffer(req.body)) return { fields: req.body || {}, file: null };
  const contentType = req.headers["content-type"] || "";
  const boundary = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  if (!boundary)
    throw Object.assign(new Error("Invalid multipart image upload"), {
      status: 400,
    });
  const delimiter = Buffer.from(`--${boundary[1] || boundary[2]}`);
  const fields = {};
  let file = null;
  let cursor = req.body.indexOf(delimiter) + delimiter.length;
  while (cursor >= delimiter.length) {
    if (req.body.subarray(cursor, cursor + 2).toString() === "--") break;
    if (req.body.subarray(cursor, cursor + 2).toString() === "\r\n")
      cursor += 2;
    const headerEnd = req.body.indexOf(Buffer.from("\r\n\r\n"), cursor);
    if (headerEnd < 0) break;
    const header = req.body.subarray(cursor, headerEnd).toString("utf8");
    const next = req.body.indexOf(delimiter, headerEnd + 4);
    if (next < 0) break;
    const dataEnd =
      next >= 2 && req.body.subarray(next - 2, next).toString() === "\r\n"
        ? next - 2
        : next;
    const data = req.body.subarray(headerEnd + 4, dataEnd);
    const disposition = header.match(
      /content-disposition:\s*form-data;\s*name="([^"]+)"(?:;\s*filename="([^"]*)")?/i,
    );
    if (disposition) {
      if (disposition[2] !== undefined && disposition[2] !== "") {
        const mime = (
          header.match(/content-type:\s*([^\r\n]+)/i)?.[1] || ""
        ).toLowerCase();
        file = {
          buffer: data,
          mime,
          originalName: path.basename(disposition[2]).slice(0, 255),
        };
      } else fields[disposition[1]] = data.toString("utf8");
    }
    cursor = next + delimiter.length;
  }
  return { fields, file };
};

const getUploaderId = async (transaction) => {
  if (User && User.sequelize) {
    // Temporary: user attribution is optional until admin authentication is wired in.
    const user = await User.findOne({
      attributes: ["id"],
      order: [["id", "ASC"]],
      transaction,
    });
    return user?.id || null;
  }
  return null;
};

const saveImage = async (sofa, fields, uploadedFile, transaction) => {
  const imageUrl = String(fields.image_url || "").trim();
  if (!uploadedFile && !imageUrl) return null;
  if (!uploadedFile) {
    const existingPrimary = await SofaImage.findOne({
      where: { sofa_model_id: sofa.id, is_primary: true },
      include: [
        {
          model: File,
          as: "FileId",
          attributes: ["storage_path"],
          required: false,
        },
      ],
      transaction,
    });
    if (existingPrimary?.FileId?.storage_path === imageUrl) return null;
  }
  if (uploadedFile) {
    const type = imageTypes[uploadedFile.mime];
    if (!type || !type.signature(uploadedFile.buffer))
      throw Object.assign(
        new Error("Upload a valid JPEG, PNG, GIF, or WebP image"),
        { status: 400 },
      );
    if (uploadedFile.buffer.length > 5 * 1024 * 1024)
      throw Object.assign(new Error("Image must be 5 MB or smaller"), {
        status: 413,
      });
  } else {
    let parsed;
    try {
      parsed = new URL(imageUrl);
    } catch {
      throw Object.assign(new Error("Enter a valid image URL"), {
        status: 400,
      });
    }
    if (!["http:", "https:"].includes(parsed.protocol))
      throw Object.assign(new Error("Image URL must use HTTP or HTTPS"), {
        status: 400,
      });
  }

  const uploadedBy = await getUploaderId(transaction);
  let storagePath;
  let storedName;
  let mimeType;
  let sizeBytes;
  let checksum;
  let localPath = null;
  if (uploadedFile) {
    const type = imageTypes[uploadedFile.mime];
    storedName = `${crypto.randomUUID()}${type.extension}`;
    localPath = path.join(imageDirectory, storedName);
    await fs.mkdir(imageDirectory, { recursive: true });
    await fs.writeFile(localPath, uploadedFile.buffer, { flag: "wx" });
    storagePath = `/uploads/sofa-management/images/${storedName}`;
    mimeType = uploadedFile.mime;
    sizeBytes = uploadedFile.buffer.length;
    checksum = crypto
      .createHash("sha256")
      .update(uploadedFile.buffer)
      .digest("hex");
  } else {
    checksum = crypto.createHash("sha256").update(imageUrl).digest("hex");
    storedName = `external-${checksum}-${crypto.randomUUID()}.url`;
    storagePath = imageUrl;
    mimeType = "image/url";
    sizeBytes = 0;
  }

  try {
    const fileRecord = await File.create(
      {
        stored_name: storedName,
        original_name:
          uploadedFile?.originalName ||
          (imageUrl
            ? path.basename(new URL(imageUrl).pathname).slice(0, 255)
            : "") ||
          "External image",
        storage_path: storagePath,
        mime_type: mimeType,
        size_bytes: sizeBytes,
        checksum_sha256: checksum,
        category: "PRODUCT_IMAGE",
        entity_type: "SOFA_MODEL",
        entity_id: sofa.id,
        visibility: "PUBLIC",
        uploaded_by: uploadedBy,
      },
      { transaction },
    );
    await SofaImage.update(
      { is_primary: false },
      { where: { sofa_model_id: sofa.id }, transaction },
    );
    await SofaImage.create(
      {
        sofa_model_id: sofa.id,
        file_id: fileRecord.id,
        is_primary: true,
        sort_order: 0,
      },
      { transaction },
    );
    return localPath;
  } catch (error) {
    if (localPath) await fs.unlink(localPath).catch(() => {});
    throw error;
  }
};

const include = [
  {
    model: SofaConfiguration,
    as: "Configurations",
    attributes: ["id"],
    required: false,
  },
  {
    model: SofaImage,
    as: "Images",
    attributes: ["id", "is_primary", "sort_order"],
    required: false,
    separate: true,
    order: [
      ["is_primary", "DESC"],
      ["sort_order", "ASC"],
    ],
    include: [
      {
        model: File,
        as: "FileId",
        attributes: ["id", "storage_path", "mime_type", "visibility"],
        required: false,
      },
    ],
  },
];

const slugify = (value) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 145) || "sofa";
const modelCode = () => `SF-${Date.now().toString(36).toUpperCase()}`;
const present = (sofa) => {
  const result = sofa.toJSON();
  result.configuration_count = result.Configurations?.length || 0;
  result.image_url =
    result.Images?.find((image) => image.is_primary)?.FileId?.storage_path ||
    result.Images?.[0]?.FileId?.storage_path ||
    null;
  return result;
};

exports.list = async (req, res) => {
  try {
    const where = { deleted_at: null };
    const search = String(req.query.search || "").trim();
    if (search)
      where[Op.or] = [
        { name: { [Op.like]: `%${search}%` } },
        { model_code: { [Op.like]: `%${search}%` } },
        { description: { [Op.like]: `%${search}%` } },
      ];
    const status = String(req.query.status || "").toUpperCase();
    if (statuses.includes(status)) where.status = status;
    const sofas = await SofaModel.findAll({
      where,
      include,
      order: [["created_at", "DESC"]],
    });
    res.json({ success: true, data: sofas.map(present) });
  } catch (error) {
    console.error("List sofas error:", error);
    res
      .status(500)
      .json({ success: false, message: "Failed to retrieve sofa models" });
  }
};

exports.getOne = async (req, res) => {
  try {
    const sofa = await SofaModel.findOne({
      where: { id: req.params.id, deleted_at: null },
      include,
    });
    if (!sofa)
      return res
        .status(404)
        .json({ success: false, message: "Sofa model not found" });
    res.json({ success: true, data: present(sofa) });
  } catch (error) {
    console.error("Get sofa error:", error);
    res
      .status(500)
      .json({ success: false, message: "Failed to retrieve sofa model" });
  }
};

exports.create = async (req, res) => {
  let parsed;
  try {
    parsed = parseBody(req);
  } catch (error) {
    return res
      .status(error.status || 400)
      .json({ success: false, message: error.message });
  }
  const { fields, file } = parsed;
  const name = String(fields.name || "").trim();
  const sofaType = String(fields.sofa_type || "").toUpperCase();
  const price = Number(fields.starting_price);
  if (
    !name ||
    !sofaTypes.includes(sofaType) ||
    !Number.isFinite(price) ||
    price < 0
  ) {
    return res
      .status(400)
      .json({
        success: false,
        message:
          "Name, valid sofa type, and a non-negative starting price are required",
      });
  }
  let localImagePath = null;
  const transaction = await db.sequelize.transaction();
  try {
    const baseSlug = slugify(fields.slug || name);
    let slug = baseSlug;
    let suffix = 2;
    while (await SofaModel.findOne({ where: { slug } }))
      slug = `${baseSlug.slice(0, 140)}-${suffix++}`;
    const sofa = await SofaModel.create(
      {
        model_code: modelCode(),
        name,
        sofa_type: sofaType,
        description: String(fields.description || "").trim() || null,
        starting_price: price,
        slug,
        status: statuses.includes(String(fields.status || "").toUpperCase())
          ? String(fields.status).toUpperCase()
          : "DRAFT",
        badge: String(fields.badge || "").trim() || null,
        warranty_months: Number(fields.warranty_months) || 12,
        created_by: req.user?.id || null,
      },
      { transaction },
    );
    localImagePath = await saveImage(sofa, fields, file, transaction);
    await transaction.commit();
    localImagePath = null;
    const created = await SofaModel.findByPk(sofa.id, { include });
    res
      .status(201)
      .json({
        success: true,
        message: "Sofa model created successfully",
        data: present(created),
      });
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    if (localImagePath) await fs.unlink(localImagePath).catch(() => {});
    console.error("Create sofa error:", error);
    res
      .status(error.status || 500)
      .json({
        success: false,
        message: error.status ? error.message : "Failed to create sofa model",
      });
  }
};

exports.update = async (req, res) => {
  let parsed;
  try {
    parsed = parseBody(req);
  } catch (error) {
    return res
      .status(error.status || 400)
      .json({ success: false, message: error.message });
  }
  const { fields, file } = parsed;
  const updates = {};
  if (fields.name !== undefined) updates.name = String(fields.name).trim();
  if (fields.sofa_type !== undefined)
    updates.sofa_type = String(fields.sofa_type).toUpperCase();
  if (fields.starting_price !== undefined)
    updates.starting_price = Number(fields.starting_price);
  if (fields.description !== undefined)
    updates.description = String(fields.description).trim() || null;
  if (fields.status !== undefined)
    updates.status = String(fields.status).toUpperCase();
  if (fields.badge !== undefined)
    updates.badge = String(fields.badge).trim() || null;
  if (fields.warranty_months !== undefined)
    updates.warranty_months = Number(fields.warranty_months);
  if (
    (updates.name !== undefined && !updates.name) ||
    (updates.sofa_type !== undefined &&
      !sofaTypes.includes(updates.sofa_type)) ||
    (updates.starting_price !== undefined &&
      (!Number.isFinite(updates.starting_price) ||
        updates.starting_price < 0)) ||
    (updates.status !== undefined && !statuses.includes(updates.status)) ||
    (updates.warranty_months !== undefined &&
      (!Number.isInteger(updates.warranty_months) ||
        updates.warranty_months < 1))
  ) {
    return res
      .status(400)
      .json({
        success: false,
        message: "One or more sofa model fields are invalid",
      });
  }
  let localImagePath = null;
  const transaction = await db.sequelize.transaction();
  try {
    const sofa = await SofaModel.findOne({
      where: { id: req.params.id, deleted_at: null },
      transaction,
    });
    if (!sofa)
      return res
        .status(404)
        .json({ success: false, message: "Sofa model not found" });
    if (updates.name && updates.name !== sofa.name) {
      const baseSlug = slugify(updates.name);
      let slug = baseSlug;
      let suffix = 2;
      while (
        await SofaModel.findOne({
          where: { slug, id: { [Op.ne]: sofa.id } },
          transaction,
        })
      )
        slug = `${baseSlug.slice(0, 140)}-${suffix++}`;
      updates.slug = slug;
    }
    await sofa.update(updates, { transaction });
    localImagePath = await saveImage(sofa, fields, file, transaction);
    await transaction.commit();
    localImagePath = null;
    const updated = await SofaModel.findByPk(sofa.id, { include });
    res.json({
      success: true,
      message: "Sofa model updated successfully",
      data: present(updated),
    });
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    if (localImagePath) await fs.unlink(localImagePath).catch(() => {});
    console.error("Update sofa error:", error);
    res
      .status(error.status || 500)
      .json({
        success: false,
        message: error.status ? error.message : "Failed to update sofa model",
      });
  }
};

exports.updateStatus = async (req, res) => {
  const status = String(req.body.status || "").toUpperCase();
  if (!statuses.includes(status))
    return res
      .status(400)
      .json({ success: false, message: "Invalid sofa model status" });
  try {
    const sofa = await SofaModel.findOne({
      where: { id: req.params.id, deleted_at: null },
    });
    if (!sofa)
      return res
        .status(404)
        .json({ success: false, message: "Sofa model not found" });
    await sofa.update({ status });
    res.json({
      success: true,
      data: present(await SofaModel.findByPk(sofa.id, { include })),
    });
  } catch (error) {
    console.error("Update sofa status error:", error);
    res
      .status(500)
      .json({ success: false, message: "Failed to update sofa status" });
  }
};

exports.remove = async (req, res) => {
  try {
    const sofa = await SofaModel.findOne({
      where: { id: req.params.id, deleted_at: null },
    });
    if (!sofa)
      return res
        .status(404)
        .json({ success: false, message: "Sofa model not found" });
    await sofa.update({ deleted_at: new Date(), status: "INACTIVE" });
    res.json({ success: true, message: "Sofa model archived successfully" });
  } catch (error) {
    console.error("Archive sofa error:", error);
    res
      .status(500)
      .json({ success: false, message: "Failed to archive sofa model" });
  }
};
