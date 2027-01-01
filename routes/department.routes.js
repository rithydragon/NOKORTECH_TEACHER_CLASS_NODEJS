import express from 'express';
import DepartmentController from '../controllers/department.controllers.js';
import { attachAudit } from "../middlewares/audit.middlewares.js";
import { authenticate } from '../middlewares/auth.middlewares.js';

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
router.post('/api/department/create', DepartmentController.createDepartment);
router.post('/api/department/get', DepartmentController.getDepartment);
router.post('/api/department/update', DepartmentController.updateDepartment);
router.get('/api/department/delete', DepartmentController.deleteDepartment);
router.post('/api/department/list', DepartmentController.getAllDepartments);

export default router;