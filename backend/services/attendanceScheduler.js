"use strict";

const cron = require("node-cron");
const db = require("../models");
const { QueryTypes } = require("sequelize");
const {
  TIME_ZONE,
  istParts,
  isJobRunning,
  createDailyAttendance,
} = require("./attendanceJobService");

const RETRY_AFTER_FAILURE_MS = 15 * 60 * 1000;
let task = null;
let checking = false;

async function readSettings() {
  const [row] = await db.sequelize.query(
    "SELECT setting_id, TIME_FORMAT(run_time, '%H:%i:%s') AS run_time, is_active FROM attendance_scheduler_settings ORDER BY setting_id LIMIT 1",
    { type: QueryTypes.SELECT },
  );
  return row
    ? {
        setting_id: row.setting_id,
        run_time: row.run_time,
        is_active: Boolean(row.is_active),
      }
    : null;
}

/**
 * Runs once per minute (and once at startup). The run time is read from the database on every
 * call, so changing it takes effect without a restart. Because the test is "configured time has
 * passed and today has no successful run", the same check also performs the startup catch-up.
 */
async function checkAndRun() {
  if (checking || isJobRunning()) return;
  checking = true;
  try {
    const settings = await readSettings();
    if (!settings || !settings.is_active) return;
    const now = istParts();
    if (now.time < settings.run_time) return;

    const [today] = await db.sequelize.query(
      `SELECT SUM(run_status = 'SUCCESS') AS succeeded,
              SUM(run_status = 'RUNNING') AS running,
              MAX(CASE WHEN run_status = 'FAILED' THEN sch_end END) AS last_failed_at
         FROM attendance_scheduler_log WHERE run_date = :runDate`,
      { replacements: { runDate: now.date }, type: QueryTypes.SELECT },
    );
    if (Number(today?.succeeded || 0) > 0 || Number(today?.running || 0) > 0)
      return;
    if (
      today?.last_failed_at &&
      Date.now() - new Date(today.last_failed_at).getTime() <
        RETRY_AFTER_FAILURE_MS
    )
      return;

    await createDailyAttendance(now.date, "SYSTEM");
  } catch (error) {
    console.error("[attendance-scheduler] run failed:", error.message);
  } finally {
    checking = false;
  }
}

function startAttendanceScheduler() {
  if (task) return task;
  task = cron.schedule(
    "* * * * *",
    () => {
      void checkAndRun();
    },
    { timezone: TIME_ZONE },
  );
  void checkAndRun(); // startup catch-up
  console.log(
    "[attendance-scheduler] started (checks attendance_scheduler_settings every minute, Asia/Kolkata)",
  );
  return task;
}

function stopAttendanceScheduler() {
  if (task) task.stop();
  task = null;
}

module.exports = {
  startAttendanceScheduler,
  stopAttendanceScheduler,
  checkAndRun,
  readSettings,
};
