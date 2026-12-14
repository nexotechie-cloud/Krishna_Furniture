"use strict";

// Shared attendance helpers: time parsing and the single half-day calculation function.

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

/** "HH:MM" | "HH:MM:SS" -> minutes since midnight, or null when empty/invalid. */
function timeToMinutes(value) {
  if (value === null || value === undefined || value === "") return null;
  const match = TIME_PATTERN.exec(String(value).trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

const isValidTime = (value) => TIME_PATTERN.test(String(value ?? "").trim());

/** Normalises "HH:MM" / "HH:MM:SS" to "HH:MM:SS" for TIME columns. */
function normalizeTime(value) {
  const match = TIME_PATTERN.exec(String(value).trim());
  return `${match[1]}:${match[2]}:${match[3] || "00"}`;
}

const overlap = (startA, endA, startB, endB) =>
  Math.max(0, Math.min(endA, endB) - Math.max(startA, startB));

function aggregateStatus(firstHalf, secondHalf) {
  if (firstHalf === "P" && secondHalf === "P") return "PRESENT";
  if (firstHalf === "A" && secondHalf === "A") return "ABSENT";
  return "HALF_DAY";
}

/**
 * calculateHalfDay(in_time, out_time, shift)
 *  first window  = start_time  .. break_start
 *  second window = break_end   .. end_time
 *  grace-in : an arrival no later than start_time + grace_in_mins counts from start_time
 *  grace-out: a departure no earlier than end_time - grace_out_mins counts until end_time
 * Only minutes inside the two windows count; break time and time outside never count.
 */
function calculateHalfDay(inTime, outTime, shift) {
  const start = timeToMinutes(shift.start_time);
  const end = timeToMinutes(shift.end_time);
  const breakStart = timeToMinutes(shift.break_start);
  const breakEnd = timeToMinutes(shift.break_end);
  if ([start, end, breakStart, breakEnd].includes(null))
    throw new Error("Working shift timings are incomplete");

  let effectiveIn = timeToMinutes(inTime);
  let effectiveOut = timeToMinutes(outTime);
  if (effectiveIn === null || effectiveOut === null)
    throw new Error("Valid in and out times are required");

  if (
    effectiveIn > start &&
    effectiveIn <= start + Number(shift.grace_in_mins || 0)
  )
    effectiveIn = start;
  if (
    effectiveOut < end &&
    effectiveOut >= end - Number(shift.grace_out_mins || 0)
  )
    effectiveOut = end;

  const firstMinutes = overlap(effectiveIn, effectiveOut, start, breakStart);
  const secondMinutes = overlap(effectiveIn, effectiveOut, breakEnd, end);
  const workedMinutes = firstMinutes + secondMinutes;
  const fullDayMinutes = Math.round(Number(shift.min_work_hour) * 60);
  const halfDayMinutes = Math.round(Number(shift.min_halfday_hour) * 60);

  let firstHalf = "A";
  let secondHalf = "A";
  if (workedMinutes >= fullDayMinutes) {
    firstHalf = "P";
    secondHalf = "P";
  } else if (workedMinutes >= halfDayMinutes) {
    if (firstMinutes >= secondMinutes)
      firstHalf = "P"; // equal minutes -> first half
    else secondHalf = "P";
  }

  return {
    first_half_minutes: firstMinutes,
    second_half_minutes: secondMinutes,
    worked_minutes: workedMinutes,
    first_half_status: firstHalf,
    second_half_status: secondHalf,
    status: aggregateStatus(firstHalf, secondHalf),
  };
}

module.exports = {
  timeToMinutes,
  isValidTime,
  normalizeTime,
  aggregateStatus,
  calculateHalfDay,
};
