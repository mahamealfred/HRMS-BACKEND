// src/routes/attendance.routes.ts
import { Router } from 'express';
import { attendanceController } from '../controllers/attendance.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Clock in/out
router.post('/clock-in', attendanceController.clockIn.bind(attendanceController));
router.post('/clock-out', attendanceController.clockOut.bind(attendanceController));

// Get today's status
router.get('/today', attendanceController.getTodayStatus.bind(attendanceController));

// Get my attendance history
router.get('/my-history', attendanceController.getAttendanceHistory.bind(attendanceController));

// Manager routes - Get team attendance
router.get(
  '/team',
  authorize('DEPARTMENT_MANAGER', 'HR_MANAGER', 'SUPER_ADMIN'),
  attendanceController.getTeamAttendance.bind(attendanceController)
);

// HR/Manager routes - Mark attendance
router.post(
  '/mark',
  authorize('HR_MANAGER', 'SUPER_ADMIN'),
  attendanceController.markAttendance.bind(attendanceController)
);

// Get attendance report
router.get(
  '/report',
  authorize('HR_MANAGER', 'DEPARTMENT_MANAGER', 'SUPER_ADMIN'),
  attendanceController.getAttendanceReport.bind(attendanceController)
);

export default router;
