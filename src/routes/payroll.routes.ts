// src/routes/payroll.routes.ts
import { Router } from 'express';
import { PayrollController } from '../controllers/payroll.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();
const payrollController = new PayrollController();

router.use(authenticate);

// Employee routes
router.get('/my-payslips', payrollController.getPayrollList);
router.get('/download/:id', payrollController.downloadPayslip);

// Finance/HR routes
router.post('/process', authorize('FINANCE_MANAGER', 'HR_MANAGER'), payrollController.processPayroll);
router.post('/generate-payslips', authorize('FINANCE_MANAGER', 'HR_MANAGER'), payrollController.generatePayslips);
router.get('/list', authorize('FINANCE_MANAGER', 'HR_MANAGER'), payrollController.getPayrollList);
router.get('/summary', authorize('FINANCE_MANAGER', 'HR_MANAGER'), payrollController.getPayrollSummary);
router.get('/:id', authorize('FINANCE_MANAGER', 'HR_MANAGER'), payrollController.getPayrollById);
router.patch('/:id/status', authorize('FINANCE_MANAGER'), payrollController.updatePayrollStatus);
router.post('/generate-bank-file', authorize('FINANCE_MANAGER'), payrollController.generateBankFile);

export default router;