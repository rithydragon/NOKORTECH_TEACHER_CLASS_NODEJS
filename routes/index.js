import express from "express";
const router = express.Router();

// Import route modules
import studentAttendanceRoutes from './student_attendance.routes.js'
import academic from './academic.routes.js'
import timeRecord from './time_record.routes.js'
import schedule from './daily_schedule.routes.js'

// Use route modules
router.use('/', studentAttendanceRoutes);
router.use('/', timeRecord);
router.use('/', schedule);
router.use('/', academic);

export default router;
