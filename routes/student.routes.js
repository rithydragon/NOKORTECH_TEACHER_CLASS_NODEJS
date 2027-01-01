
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

router.use(attachAudit);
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

export default router;