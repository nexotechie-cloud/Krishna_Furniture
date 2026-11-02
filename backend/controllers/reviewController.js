"use strict";

const db = require("../models");
const { Op } = require("sequelize");
const {
  Review,
  Customer,
  Order,
  SofaModel,
  Mattress,
  User,
  ReviewImage,
  File,
} = db;
const statuses = ["PENDING", "PUBLISHED", "HIDDEN"];

const includes = [
  {
    model: Customer,
    as: "CustomerId",
    attributes: ["id", "full_name", "email"],
    required: false,
  },
  {
    model: Order,
    as: "OrderId",
    attributes: ["id", "order_no"],
    required: false,
  },
  {
    model: SofaModel,
    as: "SofaModelId",
    attributes: ["id", "name"],
    required: false,
  },
  {
    model: Mattress,
    as: "MattressId",
    attributes: ["id", "name"],
    required: false,
  },
  {
    model: User,
    as: "RepliedBy",
    attributes: ["id", "first_name", "last_name"],
    required: false,
  },
  {
    model: ReviewImage,
    as: "Images",
    attributes: ["id", "sort_order"],
    required: false,
    include: [
      {
        model: File,
        as: "FileId",
        attributes: ["id", "original_name", "storage_path", "visibility"],
        required: false,
      },
    ],
  },
];

exports.list = async (req, res) => {
  try {
    const where = {};
    if (
      req.query.status &&
      statuses.includes(String(req.query.status).toUpperCase())
    )
      where.status = String(req.query.status).toUpperCase();
    const rating = Number(req.query.rating);
    if (rating >= 1 && rating <= 5) where.rating = rating;
    const search = String(req.query.search || "").trim();
    if (search) where[Op.or] = [{ comment: { [Op.like]: `%${search}%` } }];
    const reviews = await Review.findAll({
      where,
      include: includes,
      order: [["created_at", "DESC"]],
    });
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const [total, average, monthAverage, answered, monthTotal] =
      await Promise.all([
        Review.count(),
        Review.aggregate("rating", "avg"),
        Review.aggregate("rating", "avg", {
          where: { created_at: { [Op.gte]: monthStart } },
        }),
        Review.count({ where: { replied_at: { [Op.ne]: null } } }),
        Review.count({ where: { created_at: { [Op.gte]: monthStart } } }),
      ]);
    res.json({
      success: true,
      data: reviews,
      stats: {
        total,
        average: Number(average || 0),
        monthAverage: Number(monthAverage || 0),
        answered,
        monthTotal,
        responseRate: total ? Math.round((answered / total) * 100) : 0,
      },
    });
  } catch (error) {
    console.error("List reviews error:", error);
    res
      .status(500)
      .json({ success: false, message: "Failed to retrieve reviews" });
  }
};

exports.updateStatus = async (req, res) => {
  const status = String(req.body.status || "").toUpperCase();
  if (!statuses.includes(status))
    return res
      .status(400)
      .json({
        success: false,
        message: "Status must be PENDING, PUBLISHED, or HIDDEN",
      });
  try {
    const review = await Review.findByPk(req.params.id);
    if (!review)
      return res
        .status(404)
        .json({ success: false, message: "Review not found" });
    await review.update({
      status,
      published_at:
        status === "PUBLISHED"
          ? review.published_at || new Date()
          : review.published_at,
    });
    res.json({ success: true, data: review });
  } catch (error) {
    console.error("Update review status error:", error);
    res
      .status(500)
      .json({ success: false, message: "Failed to update review status" });
  }
};

exports.reply = async (req, res) => {
  const reply = String(req.body.reply || "").trim();
  if (!reply)
    return res
      .status(400)
      .json({ success: false, message: "Reply is required" });
  try {
    const review = await Review.findByPk(req.params.id);
    if (!review)
      return res
        .status(404)
        .json({ success: false, message: "Review not found" });
    await review.update({
      reply_text: reply,
      replied_by: req.user?.id || null,
      replied_at: new Date(),
    });
    res.json({ success: true, data: review });
  } catch (error) {
    console.error("Reply to review error:", error);
    res
      .status(500)
      .json({ success: false, message: "Failed to save review reply" });
  }
};
