// src/routes/dashboard.routes.ts
import { Router } from 'express';
import { dashboardController } from '../controllers/dashboard.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Get dashboard overview (all roles)
router.get('/overview', dashboardController.getDashboardOverview.bind(dashboardController));

// Get HR dashboard (HR only)
router.get('/hr', authorize('HR_MANAGER', 'SUPER_ADMIN'), dashboardController.getHRDashboard.bind(dashboardController));

// Get manager dashboard (Managers only)
router.get('/manager', authorize('DEPARTMENT_MANAGER', 'HR_MANAGER', 'SUPER_ADMIN'), dashboardController.getManagerDashboard.bind(dashboardController));

// Get employee dashboard (all employees)
router.get('/employee', dashboardController.getEmployeeDashboard.bind(dashboardController));

export default router;
