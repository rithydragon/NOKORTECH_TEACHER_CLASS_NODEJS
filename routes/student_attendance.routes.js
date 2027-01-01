import express from 'express';
import StudentAttendanceController from '../controllers/student_attendance.controller.js';

import { authenticate } from '../middlewares/auth.middlewares.js';
const router = express.Router();
// router.use(authenticate); // Apply authentication middleware to all routes

router.post('/api/student_attendance/list', StudentAttendanceController.getStudentComprehensiveInfo);
router.post('/api/student_attendance/create',authenticate, StudentAttendanceController.createAttendance);
router.post('/api/student_attendance/update',authenticate, StudentAttendanceController.updateAttendance);
router.get('/api/student_attendance/delete', StudentAttendanceController.deleteAttendance);  //by Id

// GET methods
router.get('/student/:studentId', StudentAttendanceController.getAttendanceByStudent);
router.get('/api/attendance/daily_record', StudentAttendanceController.getAttendanceByDate);
router.get('/api/student_attendance/delete', StudentAttendanceController.deleteAttendance);
router.post('/api/attendance_type/list',authenticate, StudentAttendanceController.getAttendanceByDate);
router.post('/api/student_attendance/update_type',authenticate, StudentAttendanceController.updateStudentAttendanceType);

router.get('/student/:studentId', StudentAttendanceController.getAttendanceByStudent);
router.post('/api/attendance/daily_record', StudentAttendanceController.getAttendanceByDate);

// GET daily attendance
router.post('/api/student_attendance/daily_record',authenticate, StudentAttendanceController.getDailyAttendance); // by date

// GET attendance by date range
router.post('/api/student_attendance/date_range_list',StudentAttendanceController.getAttendanceByDateRange);
router.post('/api/student_attendance/disabled_days',StudentAttendanceController.getDisabledDays);
router.get('/api/student_attendance/range',authenticate, StudentAttendanceController.getAttendanceByDateRange);

// GET class attendance summary
router.get('/api/attendance/class_summary/:date?', StudentAttendanceController.getClassAttendanceSummary);

// Attendance Type
router.post('/api/attendance_type/list',authenticate, StudentAttendanceController.getAll);
router.post('/api/attendance_type/create',authenticate, StudentAttendanceController.create); //create
router.post('/api/attendance_type/update',authenticate, StudentAttendanceController.update); //by Id
router.get('/api/attendance_type/delete',authenticate, StudentAttendanceController.remove); // By Id

export default router;