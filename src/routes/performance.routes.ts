// src/routes/performance.routes.ts
import { Router } from 'express';
import { performanceController } from '../controllers/performance.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Get my reviews (as employee)
router.get('/my-reviews', performanceController.getMyReviews.bind(performanceController));

// Get reviews to conduct (as reviewer)
router.get('/to-conduct', performanceController.getReviewsToConduct.bind(performanceController));

// Submit self review
router.post('/:id/self-review', performanceController.submitSelfReview.bind(performanceController));

// Submit manager review
router.post('/:id/manager-review', authorize('DEPARTMENT_MANAGER', 'HR_MANAGER', 'SUPER_ADMIN'), performanceController.submitManagerReview.bind(performanceController));

// Complete review (HR)
router.post('/:id/complete', authorize('HR_MANAGER', 'SUPER_ADMIN'), performanceController.completeReview.bind(performanceController));

// Get all reviews (HR/Manager)
router.get('/', authorize('DEPARTMENT_MANAGER', 'HR_MANAGER', 'SUPER_ADMIN'), performanceController.getAllReviews.bind(performanceController));

// Create review (HR/Manager)
router.post('/', authorize('DEPARTMENT_MANAGER', 'HR_MANAGER', 'SUPER_ADMIN'), performanceController.createReview.bind(performanceController));

// Get review by ID
router.get('/:id', performanceController.getReviewById.bind(performanceController));

// Delete review (HR only)
router.delete('/:id', authorize('HR_MANAGER', 'SUPER_ADMIN'), performanceController.deleteReview.bind(performanceController));

export default router;
