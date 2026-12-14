"use strict";

const db = require("../models");
const { QueryTypes } = require("sequelize");

const TIME_ZONE = "Asia/Kolkata";
const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

/** Attendance business date/time are always Asia/Kolkata, independent of the server clock. */
function istParts(date = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}:${parts.second}`,
  };
}
const todayIst = () => istParts().date;

function isValidDateString(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}
const weekdayOf = (dateString) =>
  WEEKDAYS[new Date(`${dateString}T00:00:00.000Z`).getUTCDay()];

// ---- single-process lock: prevents overlapping executions ----
let jobRunning = false;
const isJobRunning = () => jobRunning;

/**
 * Creates the day's attendance rows for every ACTIVE employee that has none yet.
 * Never overwrites an existing record, so running it twice for a date is safe.
 */
async function createDailyAttendance(runDate, user = "SYSTEM") {
  if (!isValidDateString(runDate)) {
    const error = new Error("run_date must be a valid YYYY-MM-DD date");
    error.status = 400;
    throw error;
  }
  if (jobRunning) {
    const error = new Error("An attendance run is already in progress");
    error.status = 409;
    throw error;
  }
  jobRunning = true;

  const startedAt = new Date();
  let logId = null;
  try {
    const sequelize = db.sequelize;
    const [logResult] = await sequelize.query(
      "INSERT INTO attendance_scheduler_log (sch_start, run_date, records_created, run_status) VALUES (:start, :runDate, 0, 'RUNNING')",
      { replacements: { start: startedAt, runDate }, type: QueryTypes.INSERT },
    );
    logId = logResult;

    let recordsCreated = 0;
    const attendanceStart = new Date();
    try {
      await sequelize.transaction(async (transaction) => {
        const [workingShift] = await sequelize.query(
          "SELECT shift_id FROM shift_master WHERE is_week_off = 'N' AND status = 'ACTIVE' ORDER BY shift_id LIMIT 1",
          { type: QueryTypes.SELECT, transaction },
        );
        if (!workingShift)
          throw new Error(
            "No active working shift (is_week_off = N) is configured",
          );
        const weekOffRows = await sequelize.query(
          "SELECT week_off_days FROM shift_master WHERE is_week_off = 'Y' AND status = 'ACTIVE'",
          { type: QueryTypes.SELECT, transaction },
        );
        // Week-off days always come from the database, never from code.
        const weekOffDays = new Set(
          weekOffRows
            .flatMap((row) => String(row.week_off_days || "").split(","))
            .map((day) => day.trim().toUpperCase())
            .filter(Boolean),
        );
        const dayStatus = weekOffDays.has(weekdayOf(runDate))
          ? "WEEK_OFF"
          : "ABSENT";

        const [, inserted] = await sequelize.query(
          `INSERT INTO attendance_main
             (emp_id, attendance_date, shift_id, first_half_status, second_half_status, status, attendance_type,
              created_by, created_time, last_updated_by, last_updated_time)
           SELECT e.id, :runDate, :shiftId, 'A', 'A', :dayStatus, 'AUTO', :user, NOW(6), :user, NOW(6)
             FROM employees e
            WHERE e.employment_status = 'ACTIVE' AND e.deleted_at IS NULL
              AND NOT EXISTS (SELECT 1 FROM attendance_main a WHERE a.emp_id = e.id AND a.attendance_date = :runDate)`,
          {
            replacements: {
              runDate,
              shiftId: workingShift.shift_id,
              dayStatus,
              user,
            },
            transaction,
          },
        );
        recordsCreated = Number(inserted?.affectedRows ?? inserted ?? 0);

        await sequelize.query(
          `INSERT INTO attendance_details (attendance_id, last_updated_by, last_updated_time)
           SELECT a.attendance_id, :user, NOW(6)
             FROM attendance_main a
            WHERE a.attendance_date = :runDate
              AND NOT EXISTS (SELECT 1 FROM attendance_details d WHERE d.attendance_id = a.attendance_id)`,
          { replacements: { runDate, user }, transaction },
        );
      });
    } catch (error) {
      await finishLog(
        logId,
        startedAt,
        attendanceStart,
        0,
        "FAILED",
        error.message,
      );
      throw error;
    }
    await finishLog(
      logId,
      startedAt,
      attendanceStart,
      recordsCreated,
      "SUCCESS",
      null,
    );
    return {
      sch_id: logId,
      run_date: runDate,
      records_created: recordsCreated,
      run_status: "SUCCESS",
    };
  } finally {
    jobRunning = false;
  }
}

async function finishLog(
  logId,
  startedAt,
  attendanceStart,
  recordsCreated,
  status,
  errorMessage,
) {
  const endedAt = new Date();
  await db.sequelize.query(
    `UPDATE attendance_scheduler_log
        SET sch_end = :endedAt, sch_duration = :duration, attendance_start = :attendanceStart,
            attendance_end = :endedAt, records_created = :recordsCreated, run_status = :status, error_message = :errorMessage
      WHERE sch_id = :logId`,
    {
      replacements: {
        endedAt,
        attendanceStart,
        recordsCreated,
        status,
        logId,
        duration: Math.round((endedAt.getTime() - startedAt.getTime()) / 1000),
        errorMessage: errorMessage ? String(errorMessage).slice(0, 4000) : null,
      },
    },
  );
}

module.exports = {
  TIME_ZONE,
  istParts,
  todayIst,
  isValidDateString,
  weekdayOf,
  isJobRunning,
  createDailyAttendance,
};
