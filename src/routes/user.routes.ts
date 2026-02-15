// src/routes/user.routes.ts
import { Router } from 'express';
import { userController } from '../controllers/user.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Get user statistics (Admin only)
router.get('/stats', authorize('SUPER_ADMIN', 'HR_MANAGER'), userController.getUserStats.bind(userController));

// Get all users (Admin/HR only)
router.get('/', authorize('SUPER_ADMIN', 'HR_MANAGER'), userController.getAllUsers.bind(userController));

// Get user by ID (Admin/HR only)
router.get('/:id', authorize('SUPER_ADMIN', 'HR_MANAGER'), userController.getUserById.bind(userController));

// Update user (Admin only)
router.put('/:id', authorize('SUPER_ADMIN'), userController.updateUser.bind(userController));

// Reset user password (Admin only)
router.post('/:id/reset-password', authorize('SUPER_ADMIN'), userController.resetUserPassword.bind(userController));

// Delete user (Admin only)
router.delete('/:id', authorize('SUPER_ADMIN'), userController.deleteUser.bind(userController));

export default router;
