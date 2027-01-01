import express from "express";
import {
    createClass,
    getClassById,
    updateClass,
    deleteClass,
    getAll,
} from "../controllers/class.controller.js";
import { authenticateToken,authenticate } from "../middlewares/auth.middlewares.js";
import { attachAudit } from "../middlewares/audit.middlewares.js";

const router = express.Router();
router.use(authenticate);
router.use(attachAudit);

// req.audit.CreatedBy
// req.audit.UpdatedBy
// const studentData = {
//   ...req.body,
//   CreatedBy: req.audit.CreatedBy,
//   UpdatedBy: req.audit.UpdatedBy,
// };
// CRUD Routes

// Protected routes (require authentication)
router.post("/api/class/list",authenticateToken, getAll);
router.post("/api/class/create", authenticateToken, createClass);
router.post("/api/class/get", authenticateToken, getClassById);
router.post("/api/class/update", authenticateToken, updateClass);
router.get("/api/class/delete", authenticateToken, deleteClass);

export default router;