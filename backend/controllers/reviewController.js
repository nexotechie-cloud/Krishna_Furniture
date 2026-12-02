"use strict";

const db = require("../models");
const { Op } = require("sequelize");
const { randomInt } = require("node:crypto");
const { Review, Customer, Order, SofaModel, Mattress, SofaImage, User, ReviewImage, File } = db;
const statuses = ["PENDING", "PUBLISHED", "HIDDEN"];
const penNames = ["Aarav", "Anaya", "Ishaan", "Meera", "Kabir", "Diya", "Reyansh", "Saanvi", "Vihaan", "Aditi", "Arjun", "Kiara", "Rohan", "Tara", "Dev", "Nisha", "Advik", "Ira", "Neil", "Mira"];

const includes = [
  { model: Customer, as: "CustomerId", attributes: ["id", "full_name", "email"], required: false },
  { model: Order, as: "OrderId", attributes: ["id", "order_no"], required: false },
  { model: SofaModel, as: "SofaModelId", attributes: ["id", "name"], required: false },
  { model: Mattress, as: "MattressId", attributes: ["id", "name"], required: false },
  { model: User, as: "RepliedBy", attributes: ["id", "first_name", "last_name"], required: false },
  { model: ReviewImage, as: "Images", attributes: ["id", "sort_order"], required: false,
    include: [{ model: File, as: "FileId", attributes: ["id", "original_name", "storage_path", "visibility"], required: false }] },
];

exports.list = async (req, res) => {
  try {
    const where = {};
    const status = String(req.query.status || "").toUpperCase();
    if (statuses.includes(status)) where.status = status;
    const rating = Number(req.query.rating);
    if (rating >= 1 && rating <= 5) where.rating = rating;
    const search = String(req.query.search || "").trim();
    if (search) where.comment = { [Op.like]: `%${search}%` };
    const [reviews, sofas, mattresses] = await Promise.all([
      Review.findAll({ where, include: includes, order: [["created_at", "DESC"]] }),
      SofaModel.findAll({ where: { status: "ACTIVE", deleted_at: null }, attributes: ["id", "name", "model_code", "starting_price", "slug"], include: [{ model: SofaImage, as: "Images", attributes: ["id", "color_id", "is_primary", "sort_order"], required: false, separate: true, order: [["is_primary", "DESC"], ["sort_order", "ASC"]], include: [{ model: File, as: "FileId", attributes: ["storage_path"], required: false }] }], order: [["name", "ASC"]] }),
      Mattress.findAll({ where: { status: "ACTIVE", deleted_at: null }, attributes: ["id", "name", "product_code", "price", "slug", "image_url"], order: [["name", "ASC"]] }),
    ]);
    const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
    const [total, average, monthAverage, answered, monthTotal] = await Promise.all([
      Review.count(), Review.aggregate("rating", "avg"),
      Review.aggregate("rating", "avg", { where: { created_at: { [Op.gte]: monthStart } } }),
      Review.count({ where: { replied_at: { [Op.ne]: null } } }),
      Review.count({ where: { created_at: { [Op.gte]: monthStart } } }),
    ]);
    const [sofaCounts, mattressCounts] = await Promise.all([
      Review.findAll({ attributes: [[db.sequelize.col("sofa_model_id"), "product_id"], [db.sequelize.fn("COUNT", db.sequelize.col("id")), "review_count"]], where: { sofa_model_id: { [Op.ne]: null } }, group: ["sofa_model_id"], raw: true }),
      Review.findAll({ attributes: [[db.sequelize.col("mattress_id"), "product_id"], [db.sequelize.fn("COUNT", db.sequelize.col("id")), "review_count"]], where: { mattress_id: { [Op.ne]: null } }, group: ["mattress_id"], raw: true }),
    ]);
    const countMap = (rows) => new Map(rows.map((row) => [String(row.product_id), Number(row.review_count)]));
    const sofaCountMap = countMap(sofaCounts);
    const mattressCountMap = countMap(mattressCounts);
    const products = [
      ...sofas.map((p) => { const image = (p.Images || []).find((item) => item.color_id == null); return { id: p.id, type: "SOFA", name: p.name, code: p.model_code, price: p.starting_price, slug: p.slug, image_url: image?.FileId?.storage_path || null, review_count: sofaCountMap.get(String(p.id)) || 0 }; }),
      ...mattresses.map((p) => ({ id: p.id, type: "MATTRESS", name: p.name, code: p.product_code, price: p.price, slug: p.slug, image_url: p.image_url, review_count: mattressCountMap.get(String(p.id)) || 0 })),
    ];
    res.json({ success: true, data: reviews, products, stats: { total, average: Number(average || 0), monthAverage: Number(monthAverage || 0), answered, monthTotal, responseRate: total ? Math.round(answered / total * 100) : 0 } });
  } catch (error) {
    console.error("List reviews error:", error);
    res.status(500).json({ success: false, message: "Failed to retrieve reviews" });
  }
};

exports.publicProductReviews = async (req, res) => {
  const type = String(req.params.productType || "").toUpperCase();
  const id = Number(req.params.productId);
  if (!["SOFA", "MATTRESS"].includes(type) || !Number.isSafeInteger(id) || id < 1)
    return res.status(400).json({ success: false, message: "Invalid product" });
  try {
    const productModel = type === "SOFA" ? SofaModel : Mattress;
    const product = await productModel.findOne({ where: { id, status: "ACTIVE", deleted_at: null }, attributes: ["id", "name", "model_code", "product_code", "description", "starting_price", "price", "slug"] });
    if (!product) return res.status(404).json({ success: false, message: "Product not found" });
    const foreignKey = type === "SOFA" ? "sofa_model_id" : "mattress_id";
    const reviews = await Review.findAll({
      where: { [foreignKey]: id, status: "PUBLISHED" },
      attributes: ["id", "author_type", "display_name", "customer_id", "rating", "comment", "reply_text", "created_at"],
      include: [{ model: Customer, as: "CustomerId", attributes: ["full_name"], required: false }],
      order: [["created_at", "DESC"]],
    });
    res.json({ success: true, data: { product, reviews: reviews.map((review) => {
      const row = review.toJSON();
      row.author_name = row.author_type === "ADMIN" ? row.display_name : (row.CustomerId?.full_name || "Customer");
      return row;
    }) } });
  } catch (error) {
    console.error("List product reviews error:", error);
    res.status(500).json({ success: false, message: "Failed to retrieve product reviews" });
  }
};

exports.manageProductReviews = async (req, res) => {
  const type = String(req.params.productType || "").toUpperCase();
  const id = Number(req.params.productId);
  if (!["SOFA", "MATTRESS"].includes(type) || !Number.isSafeInteger(id) || id < 1)
    return res.status(400).json({ success: false, message: "Invalid product" });
  try {
    const model = type === "SOFA" ? SofaModel : Mattress;
    const attributes = type === "SOFA"
      ? ["id", "name", "model_code", "description", "starting_price", "slug"]
      : ["id", "name", "product_code", "description", "price", "slug", "image_url"];
    const product = await model.findOne({ where: { id, status: "ACTIVE", deleted_at: null }, attributes });
    if (!product) return res.status(404).json({ success: false, message: "Product not found" });
    const foreignKey = type === "SOFA" ? "sofa_model_id" : "mattress_id";
    const reviews = await Review.findAll({ where: { [foreignKey]: id }, include: includes, order: [["created_at", "DESC"]] });
    let productData = product.toJSON();
    if (type === "SOFA") {
      const images = await SofaImage.findAll({ where: { sofa_model_id: id, color_id: null }, include: [{ model: File, as: "FileId", attributes: ["storage_path"], required: false }], order: [["is_primary", "DESC"], ["sort_order", "ASC"]] });
      productData.image_url = images[0]?.FileId?.storage_path || null;
    }
    res.json({ success: true, data: { product: { ...productData, type }, reviews } });
  } catch (error) {
    console.error("Manage product reviews error:", error);
    res.status(500).json({ success: false, message: "Failed to retrieve product reviews" });
  }
};

exports.createAdminReview = async (req, res) => {
  const type = String(req.body.product_type || "").toUpperCase();
  const productId = Number(req.body.product_id);
  const rating = Number(req.body.rating);
  const comment = String(req.body.comment || "").trim();
  if (!["SOFA", "MATTRESS"].includes(type) || !Number.isSafeInteger(productId) || productId < 1)
    return res.status(400).json({ success: false, message: "Choose a valid product" });
  if (!Number.isInteger(rating) || rating < 1 || rating > 5)
    return res.status(400).json({ success: false, message: "Rating must be between 1 and 5" });
  if (!comment || comment.length > 5000)
    return res.status(400).json({ success: false, message: "Review text is required (up to 5000 characters)" });
  try {
    const model = type === "SOFA" ? SofaModel : Mattress;
    const product = await model.findOne({ where: { id: productId, status: "ACTIVE", deleted_at: null }, attributes: ["id"] });
    if (!product) return res.status(404).json({ success: false, message: "Published product not found" });
    const usedNames = new Set((await Review.findAll({ where: { author_type: "ADMIN" }, attributes: ["display_name"], raw: true })).map((r) => r.display_name));
    let displayName;
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const candidate = `${penNames[randomInt(penNames.length)]} ${randomInt(100000, 1000000)}`;
      if (!usedNames.has(candidate)) { displayName = candidate; break; }
    }
    if (!displayName) displayName = `Guest ${Date.now()} ${randomInt(100000, 1000000)}`;
    const review = await Review.create({ customer_id: null, author_type: "ADMIN", display_name: displayName, [type === "SOFA" ? "sofa_model_id" : "mattress_id"]: productId, rating, comment, status: "PUBLISHED", published_at: new Date() });
    res.status(201).json({ success: true, data: review });
  } catch (error) {
    console.error("Create admin review error:", error);
    res.status(500).json({ success: false, message: "Failed to add product review" });
  }
};

exports.updateStatus = async (req, res) => {
  const status = String(req.body.status || "").toUpperCase();
  if (!["PUBLISHED", "HIDDEN"].includes(status)) return res.status(400).json({ success: false, message: "Status must be PUBLISHED or HIDDEN" });
  try {
    const review = await Review.findByPk(req.params.id);
    if (!review) return res.status(404).json({ success: false, message: "Review not found" });
    await review.update({ status, published_at: status === "PUBLISHED" ? review.published_at || new Date() : review.published_at });
    res.json({ success: true, data: review });
  } catch (error) {
    console.error("Update review status error:", error);
    res.status(500).json({ success: false, message: "Failed to update review status" });
  }
};

exports.reply = async (req, res) => {
  const reply = String(req.body.reply || "").trim();
  if (!reply) return res.status(400).json({ success: false, message: "Reply is required" });
  try {
    const review = await Review.findByPk(req.params.id);
    if (!review) return res.status(404).json({ success: false, message: "Review not found" });
    await review.update({ reply_text: reply, replied_by: req.user?.id || null, replied_at: new Date() });
    res.json({ success: true, data: review });
  } catch (error) {
    console.error("Reply to review error:", error);
    res.status(500).json({ success: false, message: "Failed to save review reply" });
  }
};
