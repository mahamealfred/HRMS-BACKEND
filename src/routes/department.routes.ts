// src/routes/department.routes.ts
import { Router } from 'express';
import { departmentController } from '../controllers/department.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Get department hierarchy
router.get('/hierarchy', departmentController.getDepartmentHierarchy.bind(departmentController));

// Get department statistics
router.get('/stats', authorize('HR_MANAGER', 'SUPER_ADMIN'), departmentController.getDepartmentStats.bind(departmentController));

// Create department
router.post('/', authorize('HR_MANAGER', 'SUPER_ADMIN'), departmentController.createDepartment.bind(departmentController));

// Get all departments
router.get('/', departmentController.getAllDepartments.bind(departmentController));

// Get department by ID
router.get('/:id', departmentController.getDepartmentById.bind(departmentController));

// Update department
router.put('/:id', authorize('HR_MANAGER', 'SUPER_ADMIN'), departmentController.updateDepartment.bind(departmentController));

// Delete department
router.delete('/:id', authorize('SUPER_ADMIN'), departmentController.deleteDepartment.bind(departmentController));

export default router;
