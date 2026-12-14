"use strict";

const express = require("express");
const controller = require("../controllers/attendanceController");

const router = express.Router();

// GET -> pages.attendance, PUT/POST -> pages.attendance.edit (see middleware/authorizeModule.js)
router.use(require("../middleware/authorizeModule")("attendance"));

router.get("/filters", controller.getFilters);
router.get("/scheduler/settings", controller.getSchedulerSettings);
router.put("/scheduler/settings", controller.updateSchedulerSettings);
router.post("/scheduler/run", controller.runScheduler);
router.get("/scheduler/log", controller.getSchedulerLog);

router.get("/", controller.listAttendance);
router.put("/bulk-mark", controller.bulkMark);
router.put("/:attendance_id/times", controller.updateTimes);

module.exports = router;
