"use strict";

const service = require("../services/attendanceService");

// Display name stored in last_updated_by, taken from the authenticated session user.
const actorName = (user) =>
  (
    `${user.first_name || ""} ${user.last_name || ""}`.trim() ||
    user.username ||
    user.email ||
    `user-${user.id}`
  ).slice(0, 100);

const reply = (res, error, message) => {
  const status = error.status || 500;
  if (status >= 500) console.error(`${message}:`, error);
  return res
    .status(status)
    .json({ success: false, message: status >= 500 ? message : error.message });
};

exports.getFilters = async (req, res) => {
  try {
    res.json({ success: true, data: await service.getFilters() });
  } catch (error) {
    reply(res, error, "Failed to load attendance filters");
  }
};

exports.listAttendance = async (req, res) => {
  try {
    const result = await service.listAttendance(req.query);
    res.json({ success: true, ...result });
  } catch (error) {
    reply(res, error, "Failed to load attendance");
  }
};

exports.bulkMark = async (req, res) => {
  try {
    const data = await service.bulkMark(req.body || {}, actorName(req.user));
    res.json({
      success: true,
      message: `${data.length} attendance record(s) updated`,
      data,
    });
  } catch (error) {
    reply(res, error, "Failed to update attendance");
  }
};

exports.updateTimes = async (req, res) => {
  try {
    const data = await service.updateTimes(
      req.params.attendance_id,
      req.body || {},
      actorName(req.user),
    );
    res.json({ success: true, data });
  } catch (error) {
    reply(res, error, "Failed to update attendance times");
  }
};

exports.getSchedulerSettings = async (req, res) => {
  try {
    res.json({ success: true, data: await service.getSchedulerSettings() });
  } catch (error) {
    reply(res, error, "Failed to load scheduler settings");
  }
};

exports.updateSchedulerSettings = async (req, res) => {
  try {
    res.json({
      success: true,
      data: await service.updateSchedulerSettings(
        req.body || {},
        actorName(req.user),
      ),
    });
  } catch (error) {
    reply(res, error, "Failed to save scheduler settings");
  }
};

exports.runScheduler = async (req, res) => {
  try {
    const data = await service.runSchedulerNow(
      req.body || {},
      actorName(req.user),
    );
    res.json({
      success: true,
      message: `${data.records_created} attendance record(s) created for ${data.run_date}`,
      data,
    });
  } catch (error) {
    reply(res, error, "Failed to run the attendance job");
  }
};

exports.getSchedulerLog = async (req, res) => {
  try {
    res.json({
      success: true,
      data: await service.getSchedulerLog(req.query.limit),
    });
  } catch (error) {
    reply(res, error, "Failed to load scheduler log");
  }
};
