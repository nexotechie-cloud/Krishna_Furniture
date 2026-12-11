"use strict";

const db = require("../models");
const fs = require("fs/promises");
const path = require("path");
const crypto = require("crypto");
const { Op } = require("sequelize");
const { SofaModel, SofaConfiguration, SofaImage, SofaColor, Color, File, User, Variant, Size } = db;
const sofaTypes = ["2_SEATER", "3_SEATER", "5_SEATER", "L_SHAPE", "CHAISE"];
const statuses = ["DRAFT", "ACTIVE", "INACTIVE"];
const variantStatuses = ["DRAFT", "ACTIVE"];
const stockStatuses = ["IN_STOCK", "OUT_OF_STOCK", "LOW_STOCK"];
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
  if (!Buffer.isBuffer(req.body)) return { fields: req.body || {}, file: null, colorFiles: [], defaultFiles: [] };
  const contentType = req.headers["content-type"] || "";
  const boundary = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  if (!boundary)
    throw Object.assign(new Error("Invalid multipart image upload"), {
      status: 400,
    });
  const delimiter = Buffer.from(`--${boundary[1] || boundary[2]}`);
  const fields = {};
  let file = null;
  const colorFiles = [];
  const defaultFiles = [];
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
        const uploaded = {
          buffer: data,
          mime,
          originalName: path.basename(disposition[2]).slice(0, 255),
        };
        const colorMatch = disposition[1].match(/^color_image_(\d+)$/);
        if (colorMatch) colorFiles.push({ ...uploaded, color_id: Number(colorMatch[1]) });
        else if (disposition[1] === "image") { if (!file) file = uploaded; defaultFiles.push(uploaded); }
      } else fields[disposition[1]] = data.toString("utf8");
    }
    cursor = next + delimiter.length;
  }
  return { fields, file, colorFiles, defaultFiles };
};

const parseVariants = (value, colorIds, fallbackPrice, fallbackStock) => {
  let variants = value;
  if (typeof value === "string") {
    try { variants = JSON.parse(value); }
    catch { throw Object.assign(new Error("Enter valid color variant details"), { status: 400 }); }
  }
  if (variants === undefined || variants === null) {
    return colorIds.map((color_id) => ({ color_id, price: fallbackPrice, stock_status: fallbackStock }));
  }
  if (!Array.isArray(variants)) throw Object.assign(new Error("Enter valid color variant details"), { status: 400 });
  const mapped = new Map(variants.map((variant) => [Number(variant.color_id), variant]));
  if (mapped.size !== colorIds.length || colorIds.some((id) => !mapped.has(id)))
    throw Object.assign(new Error("Every selected color must have variant details"), { status: 400 });
  return colorIds.map((color_id) => {
    const variant = mapped.get(color_id);
    const price = Number(variant.price);
    const stock_status = String(variant.stock_status || fallbackStock).toUpperCase();
    if (!Number.isFinite(price) || price < 0 || !stockStatuses.includes(stock_status))
      throw Object.assign(new Error("Each color needs a valid price and stock status"), { status: 400 });
    const status = String(variant.status || "DRAFT").toUpperCase();
    if (!variantStatuses.includes(status)) throw Object.assign(new Error("Each color needs a valid Active or Draft status"), { status: 400 });
    return { color_id, price, stock_status, status };
  });
};

const parseColorIds = (value, required = false) => {
  let parsed = value;
  if (typeof value === "string") {
    try { parsed = JSON.parse(value); }
    catch { throw Object.assign(new Error("Select valid sofa colors"), { status: 400 }); }
  }
  if (parsed === undefined && !required) return null;
  if (!Array.isArray(parsed)) throw Object.assign(new Error("Select valid sofa colors"), { status: 400 });
  const ids = [...new Set(parsed.map(Number))];
  if (ids.some((id) => !Number.isSafeInteger(id) || id < 1) || (required && ids.length === 0)) {
    throw Object.assign(new Error("Select at least one valid sofa color"), { status: 400 });
  }
  return ids;
};

const parseImageIds = (value) => {
  if (value === undefined || value === null || value === "") return [];
  let parsed = value;
  if (typeof value === "string") {
    try { parsed = JSON.parse(value); }
    catch { throw Object.assign(new Error("Select valid images to remove"), { status: 400 }); }
  }
  if (!Array.isArray(parsed)) throw Object.assign(new Error("Select valid images to remove"), { status: 400 });
  const ids = [...new Set(parsed.map(Number))];
  if (ids.some((id) => !Number.isSafeInteger(id) || id < 1)) throw Object.assign(new Error("Select valid images to remove"), { status: 400 });
  return ids;
};

const localImagePathFor = (storagePath) => {
  const prefix = "/uploads/sofa-management/images/";
  if (!String(storagePath || "").startsWith(prefix)) return null;
  const directory = path.resolve(imageDirectory);
  const candidate = path.resolve(directory, path.basename(storagePath));
  return path.dirname(candidate) === directory ? candidate : null;
};

const validateColorIds = async (colorIds, transaction) => {
  if (colorIds === null) return;
  const colors = await Color.findAll({ where: { id: colorIds, is_active: true }, attributes: ["id"], transaction });
  if (colors.length !== colorIds.length) throw Object.assign(new Error("One or more selected colors are unavailable"), { status: 400 });
};

const validateSofaVariant = async (value, transaction) => {
  const variantId = Number(value);
  if (!Number.isSafeInteger(variantId) || variantId < 1)
    throw Object.assign(new Error("Select a valid sofa variant"), { status: 400 });
  const variant = await Variant.findOne({
    where: { id: variantId, product_type: "SOFA", is_active: true },
    attributes: ["id"],
    transaction,
  });
  if (!variant)
    throw Object.assign(new Error("Select an active sofa variant"), { status: 400 });
  return variantId;
};

const validateSofaSize = async (value, transaction) => {
  const sizeId = Number(value);
  if (!Number.isSafeInteger(sizeId) || sizeId < 1)
    throw Object.assign(new Error("Select a valid sofa size"), { status: 400 });
  const size = await Size.findOne({
    where: { id: sizeId, product_type: "SOFA", is_active: true },
    attributes: ["id"],
    transaction,
  });
  if (!size)
    throw Object.assign(new Error("Select an active sofa size"), { status: 400 });
  return sizeId;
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

const saveColorImages = async (sofa, colorFiles, colorIds, transaction) => {
  if (colorFiles.length > 20) throw Object.assign(new Error("Upload no more than 20 color images at once"), { status: 413 });
  const paths = [];
  for (const [index, uploadedFile] of colorFiles.entries()) {
    if (uploadedFile.color_id !== null && !colorIds.includes(uploadedFile.color_id)) throw Object.assign(new Error("An image belongs to an unselected color"), { status: 400 });
    const type = imageTypes[uploadedFile.mime];
    if (!type || !type.signature(uploadedFile.buffer)) throw Object.assign(new Error("Upload a valid JPEG, PNG, GIF, or WebP image"), { status: 400 });
    if (uploadedFile.buffer.length > 5 * 1024 * 1024) throw Object.assign(new Error("Each image must be 5 MB or smaller"), { status: 413 });
    const storedName = `${crypto.randomUUID()}${type.extension}`;
    const localPath = path.join(imageDirectory, storedName);
    await fs.mkdir(imageDirectory, { recursive: true });
    await fs.writeFile(localPath, uploadedFile.buffer, { flag: "wx" });
    paths.push(localPath);
    const checksum = crypto.createHash("sha256").update(uploadedFile.buffer).digest("hex");
    const fileRecord = await File.create({
      stored_name: storedName, original_name: uploadedFile.originalName || storedName,
      storage_path: `/uploads/sofa-management/images/${storedName}`, mime_type: uploadedFile.mime,
      size_bytes: uploadedFile.buffer.length, checksum_sha256: checksum, category: "PRODUCT_IMAGE",
      entity_type: "SOFA_MODEL", entity_id: sofa.id, visibility: "PUBLIC",
      uploaded_by: await getUploaderId(transaction),
    }, { transaction });
    const existingCount = await SofaImage.count({ where: { sofa_model_id: sofa.id, color_id: uploadedFile.color_id }, transaction });
    await SofaImage.create({ sofa_model_id: sofa.id, color_id: uploadedFile.color_id, file_id: fileRecord.id, is_primary: false, sort_order: existingCount + index }, { transaction });
  }
  return paths;
};

const include = [
  { model: Variant, as: "VariantId", attributes: ["id", "name"], required: false },
  { model: Size, as: "SizeId", attributes: ["id", "name", "dimensions"], required: false },
  {
    model: Color,
    as: "Colors",
    attributes: ["id", "name", "hex_code"],
    through: { attributes: ["price", "stock_status", "status"] },
    required: false,
  },
  {
    model: SofaConfiguration,
    as: "Configurations",
    attributes: ["id"],
    required: false,
  },
  {
    model: SofaImage,
    as: "Images",
    attributes: ["id", "color_id", "is_primary", "sort_order"],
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
  result.color_ids = (result.Colors || []).map((color) => color.id);
  result.variant_id = result.variant_id || result.VariantId?.id || null;
  result.size_id = result.size_id || result.SizeId?.id || null;
  const defaultImages = (result.Images || []).filter((image) => image.color_id == null);
  result.image_url = defaultImages.find((image) => image.is_primary)?.FileId?.storage_path || defaultImages[0]?.FileId?.storage_path || null;
  result.default_images = defaultImages.map((image) => ({ id: image.id, url: image.FileId?.storage_path || null }));
  result.color_variants = (result.Colors || []).map((color) => ({
    color_id: color.id,
    price: color.SofaColor?.price ?? result.starting_price,
    stock_status: color.SofaColor?.stock_status || result.stock_status,
    status: color.SofaColor?.status || "DRAFT",
    images: (result.Images || []).filter((image) => Number(image.color_id) === Number(color.id)).map((image) => ({ id: image.id, url: image.FileId?.storage_path || null })),
  }));
  return result;
};

exports.listColors = async (_req, res) => {
  try {
    const colors = await Color.findAll({
      where: { is_active: true },
      attributes: ["id", "name", "hex_code"],
      order: [["name", "ASC"]],
    });
    res.json({ success: true, data: colors });
  } catch (error) {
    console.error("List sofa colors error:", error);
    res.status(500).json({ success: false, message: "Failed to retrieve colors" });
  }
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
  const { fields, file, colorFiles, defaultFiles } = parsed;
  if (defaultFiles.length + colorFiles.length > 20) return res.status(413).json({ success: false, message: "Upload no more than 20 images per sofa" });
  const name = String(fields.name || "").trim();
  const sofaType = String(fields.sofa_type || "").toUpperCase();
  const price = Number(fields.starting_price);
  const stockStatus = String(fields.stock_status || "IN_STOCK").toUpperCase();
  let variantId;
  try { variantId = await validateSofaVariant(fields.variant_id); }
  catch (error) { return res.status(error.status || 400).json({ success: false, message: error.message }); }
  let sizeId;
  try { sizeId = await validateSofaSize(fields.size_id); }
  catch (error) { return res.status(error.status || 400).json({ success: false, message: error.message }); }
  let colorIds;
  try { colorIds = parseColorIds(fields.color_ids) || []; }
  catch (error) { return res.status(error.status || 400).json({ success: false, message: error.message }); }
  if (
    !name ||
    !sofaTypes.includes(sofaType) ||
    !Number.isFinite(price) ||
    price < 0 ||
    !stockStatuses.includes(stockStatus)
  ) {
    return res
      .status(400)
      .json({
        success: false,
        message:
          "Name, valid sofa type, and a non-negative starting price are required",
      });
  }
  let variants;
  try { variants = parseVariants(fields.color_variants, colorIds, price, stockStatus); }
  catch (error) { return res.status(error.status || 400).json({ success: false, message: error.message }); }
  let localImagePath = null;
  let colorImagePaths = [];
  const transaction = await db.sequelize.transaction();
  try {
    await validateColorIds(colorIds, transaction);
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
        variant_id: variantId,
        size_id: sizeId,
        description: String(fields.description || "").trim() || null,
        starting_price: price,
        stock_status: stockStatus,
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
    if (variants.length) await SofaColor.bulkCreate(variants.map((variant) => ({ sofa_model_id: sofa.id, ...variant })), { transaction });
    localImagePath = await saveImage(sofa, fields, file, transaction);
    colorImagePaths = await saveColorImages(sofa, [...defaultFiles.slice(1).map((uploaded) => ({ ...uploaded, color_id: null })), ...colorFiles], colorIds, transaction);
    await transaction.commit();
    localImagePath = null;
    colorImagePaths = [];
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
    await Promise.all(colorImagePaths.map((imagePath) => fs.unlink(imagePath).catch(() => {})));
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
  const { fields, file, colorFiles, defaultFiles } = parsed;
  if (defaultFiles.length + colorFiles.length > 20) return res.status(413).json({ success: false, message: "Upload no more than 20 images per sofa" });
  let removeImageIds;
  try { removeImageIds = parseImageIds(fields.remove_image_ids); }
  catch (error) { return res.status(error.status || 400).json({ success: false, message: error.message }); }
  const updates = {};
  if (fields.name !== undefined) updates.name = String(fields.name).trim();
  if (fields.sofa_type !== undefined)
    updates.sofa_type = String(fields.sofa_type).toUpperCase();
  if (fields.variant_id !== undefined) {
    const variantId = Number(fields.variant_id);
    if (!Number.isSafeInteger(variantId) || variantId < 1)
      return res.status(400).json({ success: false, message: "Select a valid sofa variant" });
    updates.variant_id = variantId;
  }
  if (fields.size_id !== undefined) {
    const sizeId = Number(fields.size_id);
    if (!Number.isSafeInteger(sizeId) || sizeId < 1)
      return res.status(400).json({ success: false, message: "Select a valid sofa size" });
    updates.size_id = sizeId;
  }
  if (fields.starting_price !== undefined)
    updates.starting_price = Number(fields.starting_price);
  if (fields.stock_status !== undefined)
    updates.stock_status = String(fields.stock_status).toUpperCase();
  let colorIds;
  try { colorIds = parseColorIds(fields.color_ids); }
  catch (error) { return res.status(error.status || 400).json({ success: false, message: error.message }); }
  let variants;
  try {
    if (colorIds !== null) variants = parseVariants(fields.color_variants, colorIds, Number(fields.starting_price), String(fields.stock_status || "IN_STOCK").toUpperCase());
  } catch (error) { return res.status(error.status || 400).json({ success: false, message: error.message }); }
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
    (updates.stock_status !== undefined && !stockStatuses.includes(updates.stock_status)) ||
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
  let colorImagePaths = [];
  let removedImagePaths = [];
  const transaction = await db.sequelize.transaction();
  try {
    const sofa = await SofaModel.findOne({
      where: { id: req.params.id, deleted_at: null },
      transaction,
    });
    if (!sofa) {
      await transaction.rollback();
      return res
        .status(404)
        .json({ success: false, message: "Sofa model not found" });
    }
    await validateColorIds(colorIds, transaction);
    if (updates.variant_id !== undefined) {
      const variant = await Variant.findOne({
        where: { id: updates.variant_id, product_type: "SOFA", is_active: true },
        attributes: ["id"],
        transaction,
      });
      if (!variant) throw Object.assign(new Error("Select an active sofa variant"), { status: 400 });
    }
    if (updates.size_id !== undefined) {
      const size = await Size.findOne({
        where: { id: updates.size_id, product_type: "SOFA", is_active: true },
        attributes: ["id"],
        transaction,
      });
      if (!size) throw Object.assign(new Error("Select an active sofa size"), { status: 400 });
    }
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
    if (removeImageIds.length) {
      const imagesToRemove = await SofaImage.findAll({
        where: { id: removeImageIds, sofa_model_id: sofa.id },
        attributes: ["id", "file_id"],
        include: [{ model: File, as: "FileId", attributes: ["id", "storage_path"], required: false }],
        transaction,
      });
      if (imagesToRemove.length !== removeImageIds.length) {
        throw Object.assign(new Error("One or more images no longer belong to this sofa. Refresh and try again."), { status: 409 });
      }
      const imageIds = imagesToRemove.map((image) => image.id);
      const fileIds = imagesToRemove.map((image) => image.file_id);
      removedImagePaths = imagesToRemove.map((image) => localImagePathFor(image.FileId?.storage_path)).filter(Boolean);
      if (imageIds.length) await SofaImage.destroy({ where: { id: { [Op.in]: imageIds }, sofa_model_id: sofa.id }, force: true, transaction });
      if (fileIds.length) await File.update({ deleted_at: new Date() }, { where: { id: fileIds }, transaction });
    }
    if (colorIds !== null) {
      await SofaColor.destroy({ where: { sofa_model_id: sofa.id }, transaction });
      if (colorIds.length) await SofaColor.bulkCreate(variants.map((variant) => ({ sofa_model_id: sofa.id, ...variant })), { transaction });
    }
    localImagePath = await saveImage(sofa, fields, file, transaction);
    colorImagePaths = await saveColorImages(sofa, [...defaultFiles.slice(file ? 1 : 0).map((uploaded) => ({ ...uploaded, color_id: null })), ...colorFiles], colorIds || [], transaction);
    await transaction.commit();
    localImagePath = null;
    colorImagePaths = [];
    await Promise.all(removedImagePaths.map((imagePath) => fs.unlink(imagePath).catch(() => {})));
    const updated = await SofaModel.findByPk(sofa.id, { include });
    res.json({
      success: true,
      message: "Sofa model updated successfully",
      removed_image_count: removeImageIds.length,
      data: present(updated),
    });
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    if (localImagePath) await fs.unlink(localImagePath).catch(() => {});
    await Promise.all(colorImagePaths.map((imagePath) => fs.unlink(imagePath).catch(() => {})));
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
