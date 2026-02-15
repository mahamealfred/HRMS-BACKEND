// src/routes/leave.routes.ts
import { Router } from 'express';
import { LeaveController } from '../controllers/leave.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();
const leaveController = new LeaveController();

router.use(authenticate);

// Employee routes
router.post('/request', leaveController.requestLeave);
router.get('/requests', leaveController.getLeaveRequests);
router.get('/balances', leaveController.getLeaveBalances);
router.post('/:id/cancel', leaveController.cancelLeave);

// Manager/HR routes
router.put('/:id/approve', authorize('MANAGER', 'HR_MANAGER'), leaveController.approveLeave);
router.put('/:id/reject', authorize('MANAGER', 'HR_MANAGER'), leaveController.rejectLeave);
router.put('/balance/:employeeId', authorize('HR_MANAGER'), leaveController.updateLeaveBalance);
router.get('/statistics', authorize('HR_MANAGER'), leaveController.getLeaveStatistics);

export default router;