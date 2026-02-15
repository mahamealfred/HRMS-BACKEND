// src/controllers/auth.controller.ts
import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { prisma } from '../app';
import { AppError } from '../utils/AppError';
import { emailService } from '../services/email.service';
import { logger } from '../utils/logger';
import { generateTokens } from '../utils/tokenUtils';
import { auditLog } from '../services/audit.service';
import { AuthRequest } from '../types';

export class AuthController {
  // Register new user
  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const { email, password, firstName, lastName, phone, employeeId, hireDate } = req.body;

      // Validate required fields
      if (!email || !password || !firstName || !lastName) {
        throw new AppError('Email, password, first name, and last name are required', 400);
      }

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        throw new AppError('Invalid email format', 400);
      }

      // Validate password strength
      if (password.length < 6) {
        throw new AppError('Password must be at least 6 characters long', 400);
      }

      // Check if user exists
      const existingUser = await prisma.user.findUnique({
        where: { email }
      });

      if (existingUser) {
        throw new AppError('Email already registered', 400);
      }

      // Check if employee ID exists
      if (employeeId) {
        const existingEmployee = await prisma.employee.findUnique({
          where: { employeeId }
        });

        if (existingEmployee) {
          throw new AppError('Employee ID already exists', 400);
        }
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(password, 12);

      // Create verification token
      const verificationToken = crypto.randomBytes(32).toString('hex');

      // Create user and employee in transaction
      const result = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email,
            password: hashedPassword,
            firstName,
            lastName,
            phone,
            emailVerificationToken: verificationToken,
          }
        });

        const employee = await tx.employee.create({
          data: {
            userId: user.id,
            employeeId: employeeId || `EMP${user.id}`,
            hireDate: hireDate ? new Date(hireDate) : new Date(),
          }
        });

        return { user, employee };
      });

      // Send verification email (don't let email failure stop registration)
      try {
        await emailService.sendEmail({
          to: email,
          subject: 'Verify Your Email',
          template: 'email-verification',
          data: {
            name: `${firstName} ${lastName}`,
            verificationLink: `${process.env.FRONTEND_URL}/verify-email/${verificationToken}`
          }
        });
      } catch (emailError) {
        logger.error('Failed to send verification email, but registration succeeded:', emailError);
      }

      // Log registration
      logger.info(`New user registered: ${email}`);
      await auditLog('CREATE', 'User', result.user.id, null, result.user, req.ip);

      res.status(201).json({
        success: true,
        message: 'Registration successful. Please verify your email.',
        data: {
          user: {
            id: result.user.id,
            email: result.user.email,
            firstName: result.user.firstName,
            lastName: result.user.lastName
          }
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Login user
  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const { email, password, rememberMe } = req.body;

      // Validate required fields
      if (!email || !password) {
        throw new AppError('Email and password are required', 400);
      }

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        throw new AppError('Invalid email format', 400);
      }

      // Find user with employee details
      const user = await prisma.user.findUnique({
        where: { email },
        include: {
          employee: {
            include: {
              department: true,
              position: true
            }
          }
        }
      });

      if (!user) {
        throw new AppError('Invalid email or password', 401);
      }

      // Check if account is active
      if (!user.isActive) {
        throw new AppError('Your account has been deactivated', 401);
      }

      // Verify password
      const isValidPassword = await bcrypt.compare(password, user.password);
      if (!isValidPassword) {
        // Log failed attempt
        await auditLog('LOGIN_FAILED', 'User', user.id, null, { reason: 'Invalid password' }, req.ip);
        throw new AppError('Invalid email or password', 401);
      }

      // Check if email is verified
      if (!user.emailVerified) {
        throw new AppError('Please verify your email before logging in', 401);
      }

      // Generate tokens
      const { accessToken, refreshToken } = generateTokens(user.id, rememberMe);

      // Update last login and refresh token
      await prisma.user.update({
        where: { id: user.id },
        data: {
          lastLogin: new Date(),
          refreshToken: refreshToken
        }
      });

      // Log successful login
      await auditLog('LOGIN_SUCCESS', 'User', user.id, null, null, req.ip);

      // Remove sensitive data
      const { password: _, refreshToken: __, ...userWithoutPassword } = user;

      res.json({
        success: true,
        message: 'Login successful',
        data: {
          user: userWithoutPassword,
          tokens: {
            accessToken,
            refreshToken,
            expiresIn: rememberMe ? '30d' : '7d'
          }
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Refresh token
  async refreshToken(req: Request, res: Response, next: NextFunction) {
    try {
      const { refreshToken } = req.body;

      if (!refreshToken) {
        throw new AppError('Refresh token required', 400);
      }

      // Verify refresh token
      const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET!) as any;

      // Find user with valid refresh token
      const user = await prisma.user.findFirst({
        where: {
          id: decoded.userId,
          refreshToken: refreshToken
        }
      });

      if (!user) {
        throw new AppError('Invalid refresh token', 401);
      }

      // Generate new tokens
      const tokens = generateTokens(user.id, true);

      // Update refresh token
      await prisma.user.update({
        where: { id: user.id },
        data: { refreshToken: tokens.refreshToken }
      });

      res.json({
        success: true,
        data: tokens
      });
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        next(new AppError('Refresh token expired', 401));
      } else {
        next(error);
      }
    }
  }

  // Logout
  async logout(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req as any).user?.id;

      if (userId) {
        // Clear refresh token
        await prisma.user.update({
          where: { id: userId },
          data: { refreshToken: null }
        });

        // Add token to blacklist (if you implement token blacklisting)
        // await blacklistToken(token);

        await auditLog('LOGOUT', 'User', userId, null, null, req.ip);
      }

      res.json({
        success: true,
        message: 'Logged out successfully'
      });
    } catch (error) {
      next(error);
    }
  }

  // Forgot password
  async forgotPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const { email } = req.body;

      // Validate email
      if (!email || email.trim() === '') {
        throw new AppError('Email is required', 400);
      }

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        throw new AppError('Invalid email format', 400);
      }

      const user = await prisma.user.findUnique({
        where: { email }
      });

      if (!user) {
        // Don't reveal if user exists or not
        res.json({
          success: true,
          message: 'If the email exists, a password reset link will be sent'
        });
        return;
      }

      // Generate reset token
      const resetToken = crypto.randomBytes(32).toString('hex');
      const resetTokenExpiry = new Date(Date.now() + 3600000); // 1 hour

      await prisma.user.update({
        where: { id: user.id },
        data: {
          passwordResetToken: resetToken,
          passwordResetExpires: resetTokenExpiry
        }
      });

      // Send reset email
      await emailService.sendEmail({
        to: email,
        subject: 'Password Reset Request',
        template: 'password-reset',
        data: {
          name: `${user.firstName} ${user.lastName}`,
          resetLink: `${process.env.FRONTEND_URL}/reset-password/${resetToken}`
        }
      });

      logger.info(`Password reset requested for: ${email}`);
      await auditLog('PASSWORD_RESET_REQUESTED', 'User', user.id, null, null, req.ip);

      res.json({
        success: true,
        message: 'Password reset link sent to your email'
      });
    } catch (error) {
      next(error);
    }
  }

  // Reset password
  async resetPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const { token, newPassword, confirmPassword } = req.body;

      // Validate input
      if (!token) {
        throw new AppError('Reset token is required', 400);
      }

      if (!newPassword) {
        throw new AppError('New password is required', 400);
      }

      if (newPassword.length < 6) {
        throw new AppError('Password must be at least 6 characters long', 400);
      }

      if (confirmPassword && newPassword !== confirmPassword) {
        throw new AppError('Passwords do not match', 400);
      }

      const user = await prisma.user.findFirst({
        where: {
          passwordResetToken: token,
          passwordResetExpires: {
            gt: new Date()
          }
        }
      });

      if (!user) {
        throw new AppError('Invalid or expired reset token', 400);
      }

      // Hash new password
      const hashedPassword = await bcrypt.hash(newPassword, 12);

      // Update password and clear reset token
      await prisma.user.update({
        where: { id: user.id },
        data: {
          password: hashedPassword,
          passwordResetToken: null,
          passwordResetExpires: null,
          passwordChangedAt: new Date()
        }
      });

      // Send confirmation email
      try {
        await emailService.sendEmail({
          to: user.email,
          subject: 'Password Changed Successfully',
          template: 'password-changed',
          data: {
            name: `${user.firstName} ${user.lastName}`,
            changeDate: new Date().toLocaleString('en-US', { 
              dateStyle: 'long', 
              timeStyle: 'short' 
            }),
            ipAddress: req.ip || 'Unknown',
            device: req.headers['user-agent'] || 'Unknown',
            location: 'Unknown',
            secureAccountLink: `${process.env.FRONTEND_URL}/security/review`
          }
        });
      } catch (emailError) {
        logger.error('Failed to send password reset confirmation email:', emailError);
      }

      logger.info(`Password reset successful for: ${user.email}`);
      await auditLog('PASSWORD_RESET_SUCCESS', 'User', user.id, null, null, req.ip);

      res.json({
        success: true,
        message: 'Password reset successful'
      });
    } catch (error) {
      next(error);
    }
  }

  // Verify email
  async verifyEmail(req: Request, res: Response, next: NextFunction) {
    try {
      const token = Array.isArray(req.params.token) ? req.params.token[0] : req.params.token;

      // Validate token
      if (!token || token.trim() === '') {
        throw new AppError('Verification token is required', 400);
      }

      const user = await prisma.user.findFirst({
        where: {
          emailVerificationToken: token
        }
      });

      if (!user) {
        throw new AppError('Invalid verification token', 400);
      }

      await prisma.user.update({
        where: { id: user.id },
        data: {
          emailVerified: true,
          emailVerificationToken: null
        }
      });

      logger.info(`Email verified for: ${user.email}`);
      await auditLog('EMAIL_VERIFIED', 'User', user.id, null, null, req.ip);

      res.json({
        success: true,
        message: 'Email verified successfully'
      });
    } catch (error) {
      next(error);
    }
  }

  // Change password (authenticated)
  async changePassword(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { currentPassword, newPassword, confirmPassword } = req.body;
      const userId = req.user?.id;

      if (!userId) {
        throw new AppError('User not authenticated', 401);
      }

      // Validate input
      if (!currentPassword) {
        throw new AppError('Current password is required', 400);
      }

      if (!newPassword) {
        throw new AppError('New password is required', 400);
      }

      if (newPassword.length < 6) {
        throw new AppError('New password must be at least 6 characters long', 400);
      }

      if (confirmPassword && newPassword !== confirmPassword) {
        throw new AppError('Passwords do not match', 400);
      }

      if (currentPassword === newPassword) {
        throw new AppError('New password must be different from current password', 400);
      }

      const user = await prisma.user.findUnique({
        where: { id: userId }
      });

      if (!user) {
        throw new AppError('User not found', 404);
      }

      // Verify current password
      const isValidPassword = await bcrypt.compare(currentPassword, user.password);
      if (!isValidPassword) {
        throw new AppError('Current password is incorrect', 401);
      }

      // Hash new password
      const hashedPassword = await bcrypt.hash(newPassword, 12);

      await prisma.user.update({
        where: { id: userId },
        data: {
          password: hashedPassword,
          passwordChangedAt: new Date()
        }
      });

      // Send notification email
      try {
        await emailService.sendEmail({
          to: user.email,
          subject: 'Password Changed Successfully',
          template: 'password-changed',
          data: {
            name: `${user.firstName} ${user.lastName}`,
            changeDate: new Date().toLocaleString('en-US', { 
              dateStyle: 'long', 
              timeStyle: 'short' 
            }),
            ipAddress: req.ip || 'Unknown',
            device: req.headers['user-agent'] || 'Unknown',
            location: 'Unknown',
            secureAccountLink: `${process.env.FRONTEND_URL}/security/review`
          }
        });
      } catch (emailError) {
        logger.error('Failed to send password change notification email:', emailError);
      }

      logger.info(`Password changed for user: ${user.email}`);
      await auditLog('PASSWORD_CHANGED', 'User', userId, null, null, req.ip);

      res.json({
        success: true,
        message: 'Password changed successfully'
      });
    } catch (error) {
      next(error);
    }
  }

  // Get current user profile
  async getProfile(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        throw new AppError('User not authenticated', 401);
      }

      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          employee: {
            include: {
              department: true,
              position: true,
              reportsTo: {
                include: {
                  user: {
                    select: {
                      firstName: true,
                      lastName: true,
                      email: true
                    }
                  }
                }
              }
            }
          }
        }
      });

      if (!user) {
        throw new AppError('User not found', 404);
      }

      // Remove sensitive fields
      const { password, refreshToken, passwordResetToken, emailVerificationToken, twoFactorSecret, ...userWithoutSensitiveData } = user as any;

      res.json({
        success: true,
        data: userWithoutSensitiveData
      });
    } catch (error) {
      next(error);
    }
  }
}