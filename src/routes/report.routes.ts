// src/routes/report.routes.ts
import { Router } from 'express';
import { ReportController } from '../controllers/report.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();
const reportController = new ReportController();

router.use(authenticate);
router.use(authorize('SUPER_ADMIN', 'HR_MANAGER', 'FINANCE_MANAGER'));

router.get('/employee', reportController.employeeReport);
router.get('/attendance', reportController.attendanceReport);
router.get('/leave', reportController.leaveReport);
router.get('/payroll', reportController.payrollReport);
router.get('/dashboard', reportController.getDashboardData);

export default router;