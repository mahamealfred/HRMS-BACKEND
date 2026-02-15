// src/routes/employee.routes.ts
import { Router } from 'express';
import { EmployeeController } from '../controllers/employee.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();
const employeeController = new EmployeeController();

// All routes require authentication
router.use(authenticate);

// Create employee (HR/SUPER_ADMIN only)
router.post(
  '/',
  authorize('HR_MANAGER', 'SUPER_ADMIN'),
  employeeController.createEmployee.bind(employeeController)
);

// Get all employees with filters and pagination
router.get(
  '/',
  employeeController.getAllEmployees.bind(employeeController)
);

// Get employee statistics (HR/SUPER_ADMIN only)
router.get(
  '/stats',
  authorize('HR_MANAGER', 'SUPER_ADMIN'),
  employeeController.getEmployeeStats.bind(employeeController)
);

// Get employee hierarchy
router.get(
  '/hierarchy',
  employeeController.getEmployeeHierarchy.bind(employeeController)
);

// Get specific employee by ID
router.get(
  '/:id',
  employeeController.getEmployeeById.bind(employeeController)
);

// Update employee (HR/SUPER_ADMIN only)
router.put(
  '/:id',
  authorize('HR_MANAGER', 'SUPER_ADMIN'),
  employeeController.updateEmployee.bind(employeeController)
);

// Update employee status (HR/SUPER_ADMIN only)
router.patch(
  '/:id/status',
  authorize('HR_MANAGER', 'SUPER_ADMIN'),
  employeeController.updateEmployeeStatus.bind(employeeController)
);

// Delete employee (SUPER_ADMIN only)
router.delete(
  '/:id',
  authorize('SUPER_ADMIN'),
  employeeController.deleteEmployee.bind(employeeController)
);

export default router;
