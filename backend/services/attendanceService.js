"use strict";

const db = require("../models");
const { QueryTypes } = require("sequelize");
const {
  calculateHalfDay,
  isValidTime,
  normalizeTime,
  aggregateStatus,
} = require("./attendanceCalculator");
const {
  todayIst,
  isValidDateString,
  createDailyAttendance,
} = require("./attendanceJobService");
const { readSettings } = require("./attendanceScheduler");

const DAY_STATUS = {
  HOLIDAY: { first: "A", second: "A" },
  WEEK_OFF: { first: "A", second: "A" },
  PAID_LEAVE: { first: "P", second: "P" },
};
const HALF_VALUES = ["P", "A"];
const MAX_BULK_IDS = 500;

const httpError = (status, message) =>
  Object.assign(new Error(message), { status });

const ROW_SELECT = `
  SELECT a.attendance_id, e.employee_no AS emp_number,
         TRIM(CONCAT_WS(' ', e.first_name, e.last_name)) AS emp_name, e.department,
         DATE_FORMAT(a.attendance_date, '%Y-%m-%d') AS attendance_date,
         s.shift_name, a.first_half_status, a.second_half_status, a.status,
         TIME_FORMAT(d.in_time, '%H:%i') AS in_time, TIME_FORMAT(d.out_time, '%H:%i') AS out_time,
         a.attendance_type, a.last_updated_by
    FROM attendance_main a
    JOIN employees e ON e.id = a.emp_id
    LEFT JOIN shift_master s ON s.shift_id = a.shift_id
    LEFT JOIN attendance_details d ON d.attendance_id = a.attendance_id`;

async function fetchRows(ids, transaction) {
  return db.sequelize.query(
    `${ROW_SELECT} WHERE a.attendance_id IN (:ids) ORDER BY a.attendance_date, LENGTH(e.employee_no), e.employee_no`,
    { replacements: { ids }, type: QueryTypes.SELECT, transaction },
  );
}

async function getFilters() {
  const [departments, shifts] = await Promise.all([
    db.sequelize.query(
      "SELECT DISTINCT department FROM employees WHERE employment_status = 'ACTIVE' AND deleted_at IS NULL AND department <> '' ORDER BY department",
      { type: QueryTypes.SELECT },
    ),
    db.sequelize.query(
      "SELECT shift_id, shift_name FROM shift_master WHERE is_week_off = 'N' AND status = 'ACTIVE' ORDER BY shift_name",
      { type: QueryTypes.SELECT },
    ),
  ]);
  return { departments: departments.map((row) => row.department), shifts };
}

async function listAttendance(query) {
  const today = todayIst();
  const from = query.from ? String(query.from) : today;
  const to = query.to ? String(query.to) : today;
  if (!isValidDateString(from) || !isValidDateString(to))
    throw httpError(400, "from and to must be valid YYYY-MM-DD dates");
  if (from > to) throw httpError(400, "From date cannot be after To date");

  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(
    200,
    Math.max(1, Number.parseInt(query.limit, 10) || 50),
  );
  const conditions = ["a.attendance_date BETWEEN :from AND :to"];
  const replacements = { from, to };
  const department = String(query.department || "").trim();
  if (department) {
    conditions.push("e.department = :department");
    replacements.department = department;
  }
  if (query.shift_id !== undefined && String(query.shift_id).trim() !== "") {
    const shiftId = Number(query.shift_id);
    if (!Number.isInteger(shiftId) || shiftId <= 0)
      throw httpError(400, "shift_id must be a positive integer");
    conditions.push("a.shift_id = :shiftId");
    replacements.shiftId = shiftId;
  }
  const where = `WHERE ${conditions.join(" AND ")}`;

  const [countRow] = await db.sequelize.query(
    `SELECT COUNT(*) AS total FROM attendance_main a JOIN employees e ON e.id = a.emp_id ${where}`,
    { replacements, type: QueryTypes.SELECT },
  );
  const total = Number(countRow.total);
  const data = await db.sequelize.query(
    `${ROW_SELECT} ${where} ORDER BY a.attendance_date, LENGTH(e.employee_no), e.employee_no LIMIT :limit OFFSET :offset`,
    {
      replacements: { ...replacements, limit, offset: (page - 1) * limit },
      type: QueryTypes.SELECT,
    },
  );
  return {
    data,
    total,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    from,
    to,
  };
}

async function bulkMark(body, actor) {
  const rawIds = body.attendance_ids;
  if (!Array.isArray(rawIds) || rawIds.length === 0)
    throw httpError(400, "Select at least one employee first");
  if (rawIds.length > MAX_BULK_IDS)
    throw httpError(400, `Select at most ${MAX_BULK_IDS} records at a time`);
  const ids = [...new Set(rawIds.map(Number))];
  if (ids.some((id) => !Number.isSafeInteger(id) || id <= 0))
    throw httpError(400, "attendance_ids must be positive integers");

  const dayStatus = body.day_status
    ? String(body.day_status).toUpperCase()
    : "";
  let first;
  let second;
  let status;
  if (dayStatus) {
    if (!DAY_STATUS[dayStatus])
      throw httpError(
        400,
        "day_status must be HOLIDAY, WEEK_OFF or PAID_LEAVE",
      );
    first = DAY_STATUS[dayStatus].first;
    second = DAY_STATUS[dayStatus].second;
    status = dayStatus;
  } else {
    first = String(body.first_half_status || "").toUpperCase();
    second = String(body.second_half_status || "").toUpperCase();
    if (!HALF_VALUES.includes(first) || !HALF_VALUES.includes(second))
      throw httpError(
        400,
        "first_half_status and second_half_status must be P or A",
      );
    status = aggregateStatus(first, second);
  }

  return db.sequelize.transaction(async (transaction) => {
    const existing = await db.sequelize.query(
      "SELECT attendance_id FROM attendance_main WHERE attendance_id IN (:ids) FOR UPDATE",
      { replacements: { ids }, type: QueryTypes.SELECT, transaction },
    );
    if (existing.length !== ids.length)
      throw httpError(404, "One or more attendance records were not found");
    // In/Out times are intentionally left untouched.
    await db.sequelize.query(
      `UPDATE attendance_main
          SET first_half_status = :first, second_half_status = :second, status = :status,
              attendance_type = 'MANUAL', last_updated_by = :actor, last_updated_time = NOW(6)
        WHERE attendance_id IN (:ids)`,
      { replacements: { first, second, status, actor, ids }, transaction },
    );
    return fetchRows(ids, transaction);
  });
}

async function updateTimes(attendanceId, body, actor) {
  const id = Number(attendanceId);
  if (!Number.isSafeInteger(id) || id <= 0)
    throw httpError(400, "Invalid attendance id");

  const clean = (value) =>
    value === null || value === undefined ? "" : String(value).trim();
  const inTime = clean(body.in_time);
  const outTime = clean(body.out_time);
  if ((inTime && !outTime) || (!inTime && outTime))
    throw httpError(400, "Enter both In and Out time");
  if (inTime && (!isValidTime(inTime) || !isValidTime(outTime)))
    throw httpError(400, "Time must be in HH:MM format");
  const normalizedIn = inTime ? normalizeTime(inTime) : null;
  const normalizedOut = outTime ? normalizeTime(outTime) : null;
  if (inTime && normalizedOut <= normalizedIn)
    throw httpError(400, "Out time must be after In time");

  return db.sequelize.transaction(async (transaction) => {
    const [record] = await db.sequelize.query(
      "SELECT attendance_id, shift_id FROM attendance_main WHERE attendance_id = :id FOR UPDATE",
      { replacements: { id }, type: QueryTypes.SELECT, transaction },
    );
    if (!record) throw httpError(404, "Attendance record not found");

    let calculation = null;
    if (inTime) {
      const [shift] = await db.sequelize.query(
        `SELECT TIME_FORMAT(start_time, '%H:%i:%s') AS start_time, TIME_FORMAT(end_time, '%H:%i:%s') AS end_time,
                TIME_FORMAT(break_start, '%H:%i:%s') AS break_start, TIME_FORMAT(break_end, '%H:%i:%s') AS break_end,
                min_work_hour, min_halfday_hour, grace_in_mins, grace_out_mins
           FROM shift_master
          WHERE is_week_off = 'N' AND status = 'ACTIVE'
          ORDER BY (shift_id = :shiftId) DESC, shift_id LIMIT 1`,
        {
          replacements: { shiftId: record.shift_id },
          type: QueryTypes.SELECT,
          transaction,
        },
      );
      if (!shift) throw httpError(409, "No active working shift is configured");
      calculation = calculateHalfDay(normalizedIn, normalizedOut, shift);
    }

    await db.sequelize.query(
      `INSERT INTO attendance_details (attendance_id, in_time, out_time, first_half_minutes, second_half_minutes, worked_minutes, last_updated_by, last_updated_time)
       VALUES (:id, :inTime, :outTime, :firstMinutes, :secondMinutes, :workedMinutes, :actor, NOW(6))
       ON DUPLICATE KEY UPDATE in_time = VALUES(in_time), out_time = VALUES(out_time),
         first_half_minutes = VALUES(first_half_minutes), second_half_minutes = VALUES(second_half_minutes),
         worked_minutes = VALUES(worked_minutes), last_updated_by = VALUES(last_updated_by), last_updated_time = VALUES(last_updated_time)`,
      {
        replacements: {
          id,
          actor,
          inTime: normalizedIn,
          outTime: normalizedOut,
          firstMinutes: calculation ? calculation.first_half_minutes : null,
          secondMinutes: calculation ? calculation.second_half_minutes : null,
          workedMinutes: calculation ? calculation.worked_minutes : null,
        },
        transaction,
      },
    );

    if (calculation) {
      await db.sequelize.query(
        `UPDATE attendance_main
            SET first_half_status = :first, second_half_status = :second, status = :status,
                attendance_type = 'MANUAL', last_updated_by = :actor, last_updated_time = NOW(6)
          WHERE attendance_id = :id`,
        {
          replacements: {
            first: calculation.first_half_status,
            second: calculation.second_half_status,
            status: calculation.status,
            actor,
            id,
          },
          transaction,
        },
      );
    } else {
      // Both blank: times cleared, statuses are not recalculated.
      await db.sequelize.query(
        "UPDATE attendance_main SET attendance_type = 'MANUAL', last_updated_by = :actor, last_updated_time = NOW(6) WHERE attendance_id = :id",
        { replacements: { actor, id }, transaction },
      );
    }
    const [row] = await fetchRows([id], transaction);
    return row;
  });
}

// ---- scheduler settings (optional part) ----
async function getSchedulerSettings() {
  const settings = await readSettings();
  if (!settings)
    throw httpError(404, "Scheduler settings have not been configured");
  const [meta] = await db.sequelize.query(
    "SELECT last_updated_by, last_updated_time FROM attendance_scheduler_settings WHERE setting_id = :id",
    { replacements: { id: settings.setting_id }, type: QueryTypes.SELECT },
  );
  return {
    ...settings,
    run_time: settings.run_time.slice(0, 5),
    last_updated_by: meta.last_updated_by,
    last_updated_time: meta.last_updated_time,
  };
}

async function updateSchedulerSettings(body, actor) {
  const runTime = String(body.run_time ?? "").trim();
  if (!isValidTime(runTime))
    throw httpError(400, "run_time must be in HH:MM format");
  if (typeof body.is_active !== "boolean")
    throw httpError(400, "is_active must be true or false");
  const settings = await readSettings();
  if (!settings)
    throw httpError(404, "Scheduler settings have not been configured");
  await db.sequelize.query(
    "UPDATE attendance_scheduler_settings SET run_time = :runTime, is_active = :active, last_updated_by = :actor, last_updated_time = NOW(6) WHERE setting_id = :id",
    {
      replacements: {
        runTime: normalizeTime(runTime),
        active: body.is_active,
        actor,
        id: settings.setting_id,
      },
    },
  );
  return getSchedulerSettings();
}

async function runSchedulerNow(body, actor) {
  const runDate = body.run_date ? String(body.run_date) : todayIst();
  if (!isValidDateString(runDate))
    throw httpError(400, "run_date must be a valid YYYY-MM-DD date");
  if (runDate > todayIst())
    throw httpError(400, "Attendance cannot be created for a future date");
  return createDailyAttendance(runDate, actor);
}

async function getSchedulerLog(limit) {
  const size = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 20));
  return db.sequelize.query(
    `SELECT sch_id, sch_start, sch_end, sch_duration, attendance_start, attendance_end,
            DATE_FORMAT(run_date, '%Y-%m-%d') AS run_date, records_created, run_status, error_message
       FROM attendance_scheduler_log ORDER BY sch_id DESC LIMIT :size`,
    { replacements: { size }, type: QueryTypes.SELECT },
  );
}

module.exports = {
  getFilters,
  listAttendance,
  bulkMark,
  updateTimes,
  getSchedulerSettings,
  updateSchedulerSettings,
  runSchedulerNow,
  getSchedulerLog,
};
