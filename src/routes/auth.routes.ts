// src/routes/auth.routes.ts
import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth.middleware';
import { rateLimiter } from '../middleware/rateLimiter';

const router = Router();
const authController = new AuthController();

// Public routes with rate limiting
router.post('/register', rateLimiter, authController.register);
router.post('/login', rateLimiter, authController.login);
router.post('/refresh-token', rateLimiter, authController.refreshToken);
router.post('/forgot-password', rateLimiter, authController.forgotPassword);
router.post('/reset-password', rateLimiter, authController.resetPassword);
router.get('/verify-email/:token', rateLimiter, authController.verifyEmail);

// Protected routes
router.post('/logout', authenticate, authController.logout);
router.post('/change-password', authenticate, authController.changePassword);
router.get('/profile', authenticate, authController.getProfile);

export default router;