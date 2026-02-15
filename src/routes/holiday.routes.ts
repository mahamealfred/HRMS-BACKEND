// src/routes/holiday.routes.ts
import { Router } from 'express';
import { holidayController } from '../controllers/holiday.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Get upcoming holidays
router.get('/upcoming', holidayController.getUpcomingHolidays.bind(holidayController));

// Get all holidays
router.get('/', holidayController.getAllHolidays.bind(holidayController));

// Get holiday by ID
router.get('/:id', holidayController.getHolidayById.bind(holidayController));

// Create holiday (HR/Admin only)
router.post('/', authorize('HR_MANAGER', 'SUPER_ADMIN'), holidayController.createHoliday.bind(holidayController));

// Update holiday (HR/Admin only)
router.put('/:id', authorize('HR_MANAGER', 'SUPER_ADMIN'), holidayController.updateHoliday.bind(holidayController));

// Delete holiday (HR/Admin only)
router.delete('/:id', authorize('HR_MANAGER', 'SUPER_ADMIN'), holidayController.deleteHoliday.bind(holidayController));

export default router;
