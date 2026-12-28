
import express from "express";

import {
  getAllStudents,
  getStudentById,
  createStudent,
  updateStudent,
  assignStudent,
  deleteStudent,
  bulkDeleteStudents,
  countStudents,
} from "../controllers/student.controllers.js";

import { authenticate } from "../middlewares/auth.middlewares.js";
import { attachAudit } from "../middlewares/audit.middlewares.js";

const router = express.Router();

// req.audit.CreatedBy
// req.audit.UpdatedBy
// const studentData = {
//   ...req.body,
//   CreatedBy: req.audit.CreatedBy,
//   UpdatedBy: req.audit.UpdatedBy,
// };
// ==========================================
// AUTHENTICATION
// ==========================================

// router.use(attachAudit);
router.use(authenticate);

// ==========================================
// STUDENT CRUD
// ==========================================

router.post("/api/students/list", getAllStudents);
router.post("/api/students/get", getStudentById);
router.post("/api/students/create", createStudent);
router.post("/api/students/update", updateStudent);
router.post("/api/students/assign", assignStudent);
router.get("/api/students/delete", deleteStudent);
router.get("/api/students/remove", bulkDeleteStudents);
router.post("/api/students/count", countStudents);

//Report Routes
// router.get('/api/students/list', getAllStudentData);
// router.post('/api/students/create', createStudent);
// router.post('/api/students/list/import', uploadMiddleware.single('file'), importStudents);
// router.post('/api/students/list/import', uploadMiddleware, importStudents);


import StudentAttendanceController from '../controllers/student_attendance.controller.js';

// POST methods
router.post('/api/student_attendance/create',authenticate, StudentAttendanceController.createAttendance);
router.post('/api/student_attendance/update',authenticate, StudentAttendanceController.updateAttendance);

// GET methods
router.get('/student/:studentId', StudentAttendanceController.getAttendanceByStudent);
router.get('/api/attendance/daily_record', StudentAttendanceController.getAttendanceByDate);
router.get('/api/student_attendance/delete', StudentAttendanceController.deleteAttendance);
router.post('/api/attendance_type/list',authenticate, StudentAttendanceController.getAttendanceByDate);



// GET student comprehensive information
router.post('/api/student_attendance/list', StudentAttendanceController.getStudentComprehensiveInfo);

// GET daily attendance
router.post('/api/student_attendance/daily_record',authenticate, StudentAttendanceController.getDailyAttendance); // by date
// router.post('/api/student_attendance/daily/:date?', StudentAttendanceController.getDailyAttendance);

// GET attendance by date range
router.get('/api/student_attendance/range',authenticate, StudentAttendanceController.getAttendanceByDateRange);

// GET class attendance summary
router.get('/api/attendance/class_summary/:date?', StudentAttendanceController.getClassAttendanceSummary);



export default router;