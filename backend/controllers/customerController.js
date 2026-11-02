"use strict";

const db = require("../models");
const { Op } = require("sequelize");
const { Customer, Order, CustomerAddress } = db;

const customerAttributes = [
  "id",
  "full_name",
  "email",
  "phone",
  "is_active",
  "created_at",
];
const orderInclude = {
  model: Order,
  as: "Orders",
  attributes: ["id", "order_no", "total_amount", "order_status", "order_date"],
  required: false,
  separate: true,
  order: [["order_date", "DESC"]],
};
const formatCustomer = (customer) => {
  const data = customer.toJSON();
  const orders = data.Orders || [];
  return {
    ...data,
    order_count: orders.length,
    total_spent: orders.reduce(
      (sum, order) => sum + Number(order.total_amount || 0),
      0,
    ),
  };
};

exports.list = async (req, res) => {
  try {
    const where = { deleted_at: null };
    const search = String(req.query.search || "").trim();
    if (search)
      where[Op.or] = [
        { full_name: { [Op.like]: `%${search}%` } },
        { email: { [Op.like]: `%${search}%` } },
        { phone: { [Op.like]: `%${search}%` } },
      ];
    const customers = await Customer.findAll({
      where,
      attributes: customerAttributes,
      include: [orderInclude],
      order: [["created_at", "DESC"]],
    });
    res.json({ success: true, data: customers.map(formatCustomer) });
  } catch (error) {
    console.error("List customers error:", error);
    res
      .status(500)
      .json({ success: false, message: "Failed to retrieve customers" });
  }
};

exports.getOne = async (req, res) => {
  try {
    const customer = await Customer.findOne({
      where: { id: req.params.id, deleted_at: null },
      attributes: [...customerAttributes, "updated_at"],
      include: [
        orderInclude,
        {
          model: CustomerAddress,
          as: "Addresses",
          required: false,
          separate: true,
          order: [
            ["is_default", "DESC"],
            ["created_at", "DESC"],
          ],
        },
      ],
    });
    if (!customer)
      return res
        .status(404)
        .json({ success: false, message: "Customer not found" });
    res.json({ success: true, data: formatCustomer(customer) });
  } catch (error) {
    console.error("Get customer error:", error);
    res
      .status(500)
      .json({ success: false, message: "Failed to retrieve customer" });
  }
};
