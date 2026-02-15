// prisma/seed.ts
import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  // Create admin user
  const hashedPassword = await bcrypt.hash('Admin@123', 10);
  
  const admin = await prisma.user.create({
    data: {
      email: 'admin@hrms.com',
      password: hashedPassword,
      firstName: 'Super',
      lastName: 'Admin',
      role: Role.SUPER_ADMIN,
      emailVerified: true,
      employee: {
        create: {
          employeeId: 'EMP0001',
          hireDate: new Date(),
          employmentType: 'PERMANENT',
        }
      }
    }
  });

  console.log('Admin user created:', admin.email);

  // Create default departments
  const departments = [
    { name: 'Human Resources', code: 'HR', description: 'Human Resources Department' },
    { name: 'Information Technology', code: 'IT', description: 'Information Technology Department' },
    { name: 'Finance', code: 'FIN', description: 'Finance Department' },
    { name: 'Operations', code: 'OPS', description: 'Operations Department' },
    { name: 'Sales', code: 'SALES', description: 'Sales Department' },
    { name: 'Marketing', code: 'MKT', description: 'Marketing Department' },
  ];

  for (const dept of departments) {
    await prisma.department.create({
      data: dept
    });
  }

  // Create default pay grades
  const payGrades = [
    { name: 'Executive', code: 'EXEC', minSalary: 100000, maxSalary: 500000 },
    { name: 'Manager', code: 'MGR', minSalary: 50000, maxSalary: 150000 },
    { name: 'Senior', code: 'SR', minSalary: 30000, maxSalary: 80000 },
    { name: 'Junior', code: 'JR', minSalary: 15000, maxSalary: 40000 },
    { name: 'Intern', code: 'INT', minSalary: 5000, maxSalary: 15000 },
  ];

  for (const grade of payGrades) {
    await prisma.payGrade.create({
      data: grade
    });
  }

  // Create default shifts
  const shifts = [
    { name: 'General Shift', code: 'GS', startTime: '09:00', endTime: '18:00', workingHours: 9 },
    { name: 'Morning Shift', code: 'MS', startTime: '06:00', endTime: '15:00', workingHours: 9 },
    { name: 'Afternoon Shift', code: 'AS', startTime: '14:00', endTime: '23:00', workingHours: 9 },
    { name: 'Night Shift', code: 'NS', startTime: '22:00', endTime: '07:00', workingHours: 9, isNightShift: true },
  ];

  for (const shift of shifts) {
    await prisma.shift.create({
      data: shift
    });
  }

  // Create holidays for current year
  const currentYear = new Date().getFullYear();
  const holidays = [
    { name: 'Republic Day', date: new Date(currentYear, 0, 26), type: 'NATIONAL' },
    { name: 'Independence Day', date: new Date(currentYear, 7, 15), type: 'NATIONAL' },
    { name: 'Gandhi Jayanti', date: new Date(currentYear, 9, 2), type: 'NATIONAL' },
    { name: 'Christmas', date: new Date(currentYear, 11, 25), type: 'FESTIVAL' },
    { name: 'Diwali', date: new Date(currentYear, 10, 12), type: 'FESTIVAL' },
  ];

  for (const holiday of holidays) {
    await prisma.holiday.create({
      data: {
        ...holiday,
        year: currentYear,
      }
    });
  }

  console.log('Database seeded successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });