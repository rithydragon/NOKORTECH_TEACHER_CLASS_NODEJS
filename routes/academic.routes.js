import express from "express";
import {
    createAcademic,
    getClassById,
    updateAcademic,
    deleteAcademic,
    getAll,
    
} from "../controllers/academic.controller.js";
import { authenticateToken,authenticate } from "../middlewares/auth.middlewares.js";
// import { attachAudit } from "../middlewares/audit.middlewares.js";

const router = express.Router();
router.use(authenticate);
// router.use(attachAudit);

// req.audit.CreatedBy
// req.audit.UpdatedBy
// const studentData = {
//   ...req.body,
//   CreatedBy: req.audit.CreatedBy,
//   UpdatedBy: req.audit.UpdatedBy,
// };
// CRUD Routes

// Protected routes (require authentication)
router.post("/api/academic/list",authenticate, getAll);
router.post("/api/academic/create", authenticate, createAcademic);
router.post("/api/academic/get", authenticate, getClassById);
router.post("/api/academic/update", authenticate, updateAcademic);
router.get("/api/academic/delete", authenticate, deleteAcademic);

export default router;