import express from "express";
import { authenticate } from '../middlewares/auth.middlewares.js';

import {
    getTeachingById,
    createTeaching,
    updateTeaching,
    deleteTeaching,
    updateAllTeachingsController,
    getTeachingList,
    getRoomData, getTimeData,getTeachingClass
} from "../controllers/teaching.controllers.js";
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
router.post('/api/teaching/list1',authenticate, getTeachingList);
router.post('/api/teaching/list',authenticate, getTeachingClass);
router.post("/api/teachings/get", authenticate, getTeachingById);
router.post("/api/teaching/create", authenticate, createTeaching);
router.post("/api/teaching/update", authenticate, updateTeaching);
router.get("/api/teaching/delete", authenticate, deleteTeaching);
router.post("/api/teachings/update_all", authenticate, updateAllTeachingsController);

// Route to fetch room data
router.post('/api/room/list', authenticate, getRoomData);
router.get('/api/room/list', getRoomData);

// Route to fetch time data
router.get('/api/time/list',authenticate, getTimeData);
export default router;
