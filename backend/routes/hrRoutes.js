'use strict';

const express = require('express');
const controller = require('../controllers/hrSalaryController');

const router = express.Router();

router.get('/employees', controller.listEmployees);
router.post('/employees/upload-photo', express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '5mb' }), controller.uploadEmployeePhoto);
router.post('/employees', controller.createEmployee);
router.get('/employees/:id', controller.getEmployee);
router.patch('/employees/:id', controller.updateEmployee);
router.delete('/employees/:id', controller.archiveEmployee);

router.get('/employees/:id/increments', controller.listIncrements);
router.post('/employees/:id/increments', controller.createIncrement);
router.patch('/employees/:id/increments/:incrementId', controller.updateIncrement);
router.delete('/employees/:id/increments/:incrementId', controller.deleteIncrement);

router.get('/attendance', controller.listAttendance);
router.post('/attendance', controller.createAttendance);
router.patch('/attendance/:attendanceId', controller.updateAttendance);
router.delete('/attendance/:attendanceId', controller.deleteAttendance);

router.get('/salaries', controller.listSalaries);
router.get('/salaries/export', controller.exportSalaries);
router.post('/salaries/accrue', controller.accrueSalaries);
router.get('/salaries/:salaryId', controller.getSalary);
router.patch('/salaries/:salaryId/status', controller.updateSalaryStatus);

module.exports = router;
