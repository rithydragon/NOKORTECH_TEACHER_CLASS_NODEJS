import express from "express";
const router = express.Router();
import { authorizeRole } from "../middlewares/auth.middlewares.js";

import { createCourse,getAllCourse,getAllDataById, updateCourse,deleteCourse} from "../controllers/course.controller.js"; // ✅ Default import

router.post("/api/course/list", getAllCourse);
router.post("/api/course/list/get", getAllDataById);
router.post("/api/course/create", createCourse);
router.post("/api/course/update", updateCourse);
router.get("/api/course/delete", deleteCourse);

// Only "Admin" and "Manager" roles can create courses
router.post("/api/course/create", authorizeRole(["Admin", "Manager"]), createCourse);

export default router;
