// src/controllers/payroll.controller.ts
import { Request, Response, NextFunction } from 'express';
import { prisma } from '../app';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';
import { auditLog } from '../services/audit.service';
import { AuthRequest } from '../middleware/auth.middleware';
// TODO: Implement these services
// import { PayrollCalculator } from '../services/payroll-calculator.service';
// import { PayslipGenerator } from '../services/payslip-generator.service';
// import { BankFileGenerator } from '../services/bank-file-generator.service';
import { notificationService } from '../services/notification.service';
import { startOfMonth, endOfMonth, format } from 'date-fns';

export class PayrollController {
  // Process monthly payroll
  async processPayroll(req: AuthRequest, _res: Response, next: NextFunction) {
    try {
      const { month, year, employeeIds } = req.body;

      const startDate = startOfMonth(new Date(year, month - 1));
      const endDate = endOfMonth(new Date(year, month - 1));

      // Get employees to process
      const where: any = {
        user: { isActive: true }
      };

      if (employeeIds && employeeIds.length > 0) {
        where.id = { in: employeeIds };
      }

      const employees = await prisma.employee.findMany({
        where,
        include: {
          user: {
            select: {
              firstName: true,
              lastName: true,
              email: true
            }
          },
          department: true,
          position: true,
          payGrade: true,
          attendance: {
            where: {
              date: {
                gte: startDate,
                lte: endDate
              },
              status: 'PRESENT'
            }
          },
          leaveRequests: {
            where: {
              status: 'APPROVED',
              startDate: { lte: endDate },
              endDate: { gte: startDate }
            }
          }
        }
      });

      if (employees.length === 0) {
        throw new AppError('No employees found to process payroll', 404);
      }

      // TODO: Implement PayrollCalculator service
      throw new AppError('Payroll calculation service not yet implemented', 501);

      // const calculator = new PayrollCalculator();
      // const payrollResults = [];

      // Process each employee
      /* for (const employee of employees) {
        // Check if payroll already exists for this period
        const existingPayroll = await prisma.payroll.findFirst({
          where: {
            employeeId: employee.id,
            month,
            year
          }
        });

        if (existingPayroll) {
          logger.warn(`Payroll already exists for employee ${employee.employeeId} for ${month}/${year}`);
          continue;
        }

        // Calculate payroll
        const payrollData = await calculator.calculatePayroll(employee, month, year);

        // Create payroll record
        const payroll = await prisma.payroll.create({
          data: {
            employeeId: employee.id,
            month,
            year,
            payslipNumber: `PS-${year}${String(month).padStart(2, '0')}-${employee.employeeId}`,
            
            // Earnings
            basicSalary: payrollData.basicSalary,
            hra: payrollData.hra,
            conveyance: payrollData.conveyance,
            medical: payrollData.medical,
            specialAllowance: payrollData.specialAllowance,
            bonus: payrollData.bonus,
            overtime: payrollData.overtime,
            incentives: payrollData.incentives,
            otherEarnings: payrollData.otherEarnings,
            
            // Deductions
            pf: payrollData.pf,
            esi: payrollData.esi,
            professionalTax: payrollData.professionalTax,
            tds: payrollData.tds,
            loanDeduction: payrollData.loanDeduction,
            advanceDeduction: payrollData.advanceDeduction,
            otherDeductions: payrollData.otherDeductions,
            
            // Calculations
            grossEarnings: payrollData.grossEarnings,
            totalDeductions: payrollData.totalDeductions,
            netSalary: payrollData.netSalary,
            taxableAmount: payrollData.taxableAmount,
            
            // Bank details
            bankName: employee.bankName,
            accountNumber: employee.bankAccountNumber,
            ifscCode: employee.bankIFSCCode,
            
            status: 'COMPLETED',
            processedBy: req.user.id,
            processedAt: new Date()
          }
        });

        payrollResults.push(payroll);
      }

      logger.info(`Payroll processed for ${payrollResults.length} employees`);
      await auditLog('PROCESS', 'Payroll', null, null, { month, year, count: payrollResults.length }, req.ip, req.user.id);

      res.json({
        success: true,
        message: `Payroll processed for ${payrollResults.length} employees`,
        data: {
          month,
          year,
          processedCount: payrollResults.length,
          totalAmount: payrollResults.reduce((sum, p) => sum + p.netSalary, 0)
        }
      }); */
    } catch (error) {
      next(error);
    }
  }

  // Generate payslips
  async generatePayslips(req: AuthRequest, _res: Response, next: NextFunction) {
    try {
      const { month, year, employeeIds, format: _outputFormat = 'pdf' } = req.body;

      const where: any = {
        month,
        year
      };

      if (employeeIds && employeeIds.length > 0) {
        where.employeeId = { in: employeeIds };
      }

      const payrolls = await prisma.payroll.findMany({
        where,
        include: {
          employee: {
            include: {
              user: {
                select: {
                  firstName: true,
                  lastName: true,
                  email: true
                }
              },
              department: true,
              position: true
            }
          }
        }
      });

      if (payrolls.length === 0) {
        throw new AppError('No payroll records found', 404);
      }

      // TODO: Implement PayslipGenerator service
      throw new AppError('Payslip generation service not yet implemented', 501);

      /* const generator = new PayslipGenerator();

      if (outputFormat === 'pdf') {
        // Generate PDF payslips
        const pdfBuffer = await generator.generateBulkPDF(payrolls);
        
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=payslips-${month}-${year}.pdf`);
        res.send(pdfBuffer);
        return;
      } else if (outputFormat === 'zip') {
        // Generate individual PDFs in a zip file
        const zipBuffer = await generator.generateBulkZIP(payrolls);
        
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', `attachment; filename=payslips-${month}-${year}.zip`);
        res.send(zipBuffer);
        return;
      }

      res.json({
        success: true,
        message: 'Payslips generated',
        data: payrolls
      }); */
    } catch (error) {
      next(error);
    }
  }

  // Get payroll list
  async getPayrollList(req: Request, res: Response, next: NextFunction) {
    try {
      const {
        month,
        year,
        departmentId,
        employeeId,
        status,
        page = 1,
        limit = 10
      } = req.query;

      const where: any = {};

      if (month) where.month = Number(month);
      if (year) where.year = Number(year);
      if (status) where.status = status;
      if (employeeId) where.employeeId = employeeId;

      if (departmentId) {
        const employees = await prisma.employee.findMany({
          where: { departmentId: departmentId as string },
          select: { id: true }
        });
        where.employeeId = { in: employees.map(e => e.id) };
      }

      const skip = (Number(page) - 1) * Number(limit);

      const [payrolls, total, summary] = await Promise.all([
        prisma.payroll.findMany({
          where,
          include: {
            employee: {
              include: {
                user: {
                  select: {
                    firstName: true,
                    lastName: true,
                    email: true
                  }
                },
                department: true
              }
            }
          },
          orderBy: [
            { year: 'desc' },
            { month: 'desc' }
          ],
          skip,
          take: Number(limit)
        }),
        prisma.payroll.count({ where }),
        prisma.payroll.aggregate({
          where,
          _sum: {
            netSalary: true,
            grossEarnings: true,
            totalDeductions: true,
            pf: true,
            tds: true
          },
          _avg: {
            netSalary: true
          }
        })
      ]);

      res.json({
        success: true,
        data: payrolls,
        summary: {
          totalNetSalary: summary._sum.netSalary || 0,
          totalGrossEarnings: summary._sum.grossEarnings || 0,
          totalDeductions: summary._sum.totalDeductions || 0,
          totalPF: summary._sum.pf || 0,
          totalTDS: summary._sum.tds || 0,
          averageNetSalary: summary._avg.netSalary || 0
        },
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          pages: Math.ceil(total / Number(limit))
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Get single payroll
  async getPayrollById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;

      const payroll = await prisma.payroll.findUnique({
        where: { id: id as string },
        include: {
          employee: {
            include: {
              user: {
                select: {
                  firstName: true,
                  lastName: true,
                  email: true,
                  phone: true
                }
              },
              department: true,
              position: true,
              payGrade: true
            }
          }
        }
      });

      if (!payroll) {
        throw new AppError('Payroll record not found', 404);
      }

      res.json({
        success: true,
        data: payroll
      });
    } catch (error) {
      next(error);
    }
  }

  // Update payroll status
  async updatePayrollStatus(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { status, paymentDate, transactionId, remarks } = req.body;

      const payroll = await prisma.payroll.findUnique({
        where: { id: id as string },
        include: {
          employee: {
            include: {
              user: true
            }
          }
        }
      });

      if (!payroll) {
        throw new AppError('Payroll record not found', 404);
      }

      const updatedPayroll = await prisma.payroll.update({
        where: { id: id as string },
        data: {
          status,
          paymentDate: paymentDate ? new Date(paymentDate) : undefined,
          transactionId,
          remarks,
          approvedBy: status === 'PAID' ? req.user.id : undefined,
          approvedAt: status === 'PAID' ? new Date() : undefined,
          updatedBy: req.user.id
        }
      });

      // Send notification to employee
      if (status === 'PAID') {
        await notificationService.send({
          userId: payroll.employee.user.id,
          title: 'Salary Credited',
          message: `Your salary for ${format(new Date(payroll.year, payroll.month - 1), 'MMMM yyyy')} has been credited`,
          type: 'SUCCESS',
          link: `/payroll/${id}`
        });
      }

      logger.info(`Payroll status updated: ${id} -> ${status}`);
      await auditLog('UPDATE_STATUS', 'Payroll', id as string, { status: payroll.status }, { status }, req.ip, req.user.id);

      res.json({
        success: true,
        message: 'Payroll status updated successfully',
        data: updatedPayroll
      });
    } catch (error) {
      next(error);
    }
  }

  // Download payslip
  async downloadPayslip(req: AuthRequest, _res: Response, next: NextFunction) {
    try {
      const { id } = req.params;

      const payroll = await prisma.payroll.findUnique({
        where: { id: id as string },
        include: {
          employee: {
            include: {
              user: {
                select: {
                  firstName: true,
                  lastName: true,
                  email: true
                }
              },
              department: true,
              position: true
            }
          }
        }
      });

      if (!payroll) {
        throw new AppError('Payroll record not found', 404);
      }

      // TODO: Implement PayslipGenerator service
      throw new AppError('Payslip generation service not yet implemented', 501);

      /* const generator = new PayslipGenerator();
      const pdfBuffer = await generator.generateSinglePDF(payroll);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=payslip-${payroll.payslipNumber}.pdf`);
      res.send(pdfBuffer); */
    } catch (error) {
      next(error);
    }
  }

  // Generate bank file
  async generateBankFile(req: AuthRequest, _res: Response, next: NextFunction) {
    try {
      const { month, year, bankFormat: _bankFormat } = req.body;

      const payrolls = await prisma.payroll.findMany({
        where: {
          month,
          year,
          status: 'COMPLETED',
          employee: {
            bankAccountNumber: { not: null },
            bankIFSCCode: { not: null }
          }
        },
        include: {
          employee: {
            include: {
              user: {
                select: {
                  firstName: true,
                  lastName: true
                }
              }
            }
          }
        }
      });

      if (payrolls.length === 0) {
        throw new AppError('No processed payroll records found for bank file generation', 404);
      }

      // TODO: Implement BankFileGenerator service
      throw new AppError('Bank file generation service not yet implemented', 501);

      /* const generator = new BankFileGenerator();
      const fileBuffer = await generator.generateFile(payrolls, bankFormat);

      res.setHeader('Content-Type', 'text/plain');
      res.setHeader('Content-Disposition', `attachment; filename=salary-${month}-${year}.${bankFormat}`);
      res.send(fileBuffer); */
    } catch (error) {
      next(error);
    }
  }

  // Get payroll summary
  async getPayrollSummary(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { year } = req.query;

      const targetYear = Number(year) || new Date().getFullYear();

      // Monthly summary
      const monthlySummary = await prisma.$queryRaw`
        SELECT 
          month,
          COUNT(*) as employee_count,
          SUM("netSalary") as total_salary,
          SUM("grossEarnings") as total_earnings,
          SUM("totalDeductions") as total_deductions,
          SUM("pf") as total_pf,
          SUM("tds") as total_tds
        FROM "Payroll"
        WHERE 
          year = ${targetYear}
          AND status = 'PAID'
        GROUP BY month
        ORDER BY month
      `;

      // Department wise summary
      const departmentSummary = await prisma.$queryRaw`
        SELECT 
          d.name as department,
          COUNT(DISTINCT p."employeeId") as employee_count,
          SUM(p."netSalary") as total_salary,
          AVG(p."netSalary") as avg_salary
        FROM "Payroll" p
        JOIN "Employee" e ON p."employeeId" = e.id
        JOIN "Department" d ON e."departmentId" = d.id
        WHERE 
          p.year = ${targetYear}
          AND p.status = 'PAID'
        GROUP BY d.id, d.name
      `;

      // Overall summary
      const overall = await prisma.payroll.aggregate({
        where: {
          year: targetYear,
          status: 'PAID'
        },
        _sum: {
          netSalary: true,
          grossEarnings: true,
          totalDeductions: true,
          pf: true,
          tds: true
        },
        _avg: {
          netSalary: true
        },
        _count: true
      });

      res.json({
        success: true,
        data: {
          year: targetYear,
          monthly: monthlySummary,
          byDepartment: departmentSummary,
          overall: {
            totalEmployees: overall._count,
            totalSalary: overall._sum.netSalary || 0,
            totalEarnings: overall._sum.grossEarnings || 0,
            totalDeductions: overall._sum.totalDeductions || 0,
            totalPF: overall._sum.pf || 0,
            totalTDS: overall._sum.tds || 0,
            averageSalary: overall._avg.netSalary || 0
          }
        }
      });
    } catch (error) {
      next(error);
    }
  }
}