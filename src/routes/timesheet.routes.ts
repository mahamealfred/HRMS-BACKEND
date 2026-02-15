// src/routes/timesheet.routes.ts
import { Router } from 'express';
import { timesheetController } from '../controllers/timesheet.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Get my timesheets
router.get('/my-timesheets', timesheetController.getMyTimesheets.bind(timesheetController));

// Submit timesheet
router.post('/', timesheetController.submitTimesheet.bind(timesheetController));

// Update timesheet (draft only)
router.put('/:id', timesheetController.updateTimesheet.bind(timesheetController));

// Manager/HR routes
router.get('/all', authorize('DEPARTMENT_MANAGER', 'HR_MANAGER', 'SUPER_ADMIN'), timesheetController.getAllTimesheets.bind(timesheetController));

router.get('/:id', timesheetController.getTimesheetById.bind(timesheetController));

router.post('/:id/approve', authorize('DEPARTMENT_MANAGER', 'HR_MANAGER', 'SUPER_ADMIN'), timesheetController.approveTimesheet.bind(timesheetController));

router.post('/:id/reject', authorize('DEPARTMENT_MANAGER', 'HR_MANAGER', 'SUPER_ADMIN'), timesheetController.rejectTimesheet.bind(timesheetController));

export default router;
