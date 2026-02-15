# HRMS Backend API - Insomnia Collection Guide

This guide will help you import and use the comprehensive Insomnia collection for the HRMS Backend API.

## 📦 What's Included

The collection includes **98+ API endpoints** with detailed examples:

### ✅ Authentication (9 endpoints)
- **POST** `/api/auth/register` - Register new user
- **POST** `/api/auth/login` - Login with credentials
- **POST** `/api/auth/refresh-token` - Refresh access token
- **POST** `/api/auth/forgot-password` - Request password reset
- **POST** `/api/auth/reset-password` - Reset password with token
- **GET** `/api/auth/verify-email/{token}` - Verify email address
- **POST** `/api/auth/logout` - Logout (requires auth)
- **POST** `/api/auth/change-password` - Change password (requires auth)
- **GET** `/api/auth/profile` - Get user profile (requires auth)

### ✅ Leave Management (8 endpoints)
- **POST** `/api/leave/request` - Request leave
- **GET** `/api/leave/requests` - Get all leave requests
- **GET** `/api/leave/balances` - Get leave balances
- **POST** `/api/leave/{id}/cancel` - Cancel leave request
- **PUT** `/api/leave/{id}/approve` - Approve leave (Manager/HR)
- **PUT** `/api/leave/{id}/reject` - Reject leave (Manager/HR)
- **PUT** `/api/leave/balance/{employeeId}` - Update leave balance (HR)
- **GET** `/api/leave/statistics` - Get leave statistics (HR)

### ✅ Payroll (9 endpoints)
- **GET** `/api/payroll/my-payslips` - Get employee's payslips
- **GET** `/api/payroll/download/{id}` - Download payslip PDF
- **POST** `/api/payroll/process` - Process payroll (Finance/HR)
- **POST** `/api/payroll/generate-payslips` - Generate payslips (Finance/HR)
- **GET** `/api/payroll/list` - Get all payroll records (Finance/HR)
- **GET** `/api/payroll/summary` - Get payroll summary (Finance/HR)
- **GET** `/api/payroll/{id}` - Get payroll details (Finance/HR)
- **PATCH** `/api/payroll/{id}/status` - Update payroll status (Finance)
- **POST** `/api/payroll/generate-bank-file` - Generate bank file (Finance)

### ✅ Reports (5 endpoints)
- **GET** `/api/reports/employee` - Employee analytics report
- **GET** `/api/reports/attendance` - Attendance analytics report
- **GET** `/api/reports/leave` - Leave analytics report
- **GET** `/api/reports/payroll` - Payroll analytics report
- **GET** `/api/reports/dashboard` - Dashboard KPIs and statistics

### ✅ System (1 endpoint)
- **GET** `/health` - Health check (no auth required)

### ✅ Employees (8 endpoints)
- **POST** `/api/employees` - Create employee (HR/Admin)
- **GET** `/api/employees` - Get all employees with filters
- **GET** `/api/employees/stats` - Get employee statistics (HR/Admin)
- **GET** `/api/employees/hierarchy` - Get employee hierarchy
- **GET** `/api/employees/:id` - Get employee by ID
- **PUT** `/api/employees/:id` - Update employee (HR/Admin)
- **PATCH** `/api/employees/:id/status` - Update employee status (HR/Admin)
- **DELETE** `/api/employees/:id` - Delete employee (Admin)

### ✅ Attendance (6 endpoints)
- **POST** `/api/attendance/clock-in` - Clock in
- **POST** `/api/attendance/clock-out` - Clock out
- **GET** `/api/attendance/today` - Get today's attendance status
- **GET** `/api/attendance/my-history` - Get my attendance history
- **GET** `/api/attendance/team` - Get team attendance (Manager/HR)
- **POST** `/api/attendance/mark` - Mark attendance (HR)
- **GET** `/api/attendance/report` - Get attendance report (Manager/HR)

### ✅ Departments (7 endpoints)
- **POST** `/api/departments` - Create department (HR/Admin)
- **GET** `/api/departments` - Get all departments
- **GET** `/api/departments/stats` - Get department statistics (HR/Admin)
- **GET** `/api/departments/hierarchy` - Get department hierarchy
- **GET** `/api/departments/:id` - Get department by ID
- **PUT** `/api/departments/:id` - Update department (HR/Admin)
- **DELETE** `/api/departments/:id` - Delete department (Admin)

### ✅ Documents (7 endpoints)
- **POST** `/api/documents` - Upload document
- **GET** `/api/documents` - Get all documents (HR/Admin)
- **GET** `/api/documents/my-documents` - Get my documents
- **GET** `/api/documents/:id` - Get document by ID
- **PUT** `/api/documents/:id` - Update document
- **PATCH** `/api/documents/:id/verify` - Verify document (HR/Admin)
- **DELETE** `/api/documents/:id` - Delete document

### ✅ Notifications (5 endpoints)
- **GET** `/api/notifications` - Get my notifications
- **GET** `/api/notifications/unread-count` - Get unread count
- **PATCH** `/api/notifications/:id/read` - Mark as read
- **POST** `/api/notifications/mark-all-read` - Mark all as read
- **DELETE** `/api/notifications/:id` - Delete notification

### ✅ Holidays (6 endpoints)
- **POST** `/api/holidays` - Create holiday (HR/Admin)
- **GET** `/api/holidays` - Get all holidays
- **GET** `/api/holidays/upcoming` - Get upcoming holidays
- **GET** `/api/holidays/:id` - Get holiday by ID
- **PUT** `/api/holidays/:id` - Update holiday (HR/Admin)
- **DELETE** `/api/holidays/:id` - Delete holiday (HR/Admin)

### ✅ Timesheets (7 endpoints)
- **POST** `/api/timesheets` - Submit timesheet
- **GET** `/api/timesheets/my-timesheets` - Get my timesheets
- **GET** `/api/timesheets/all` - Get all timesheets (Manager/HR)
- **GET** `/api/timesheets/:id` - Get timesheet by ID
- **PUT** `/api/timesheets/:id` - Update timesheet (draft only)
- **POST** `/api/timesheets/:id/approve` - Approve timesheet (Manager/HR)
- **POST** `/api/timesheets/:id/reject` - Reject timesheet (Manager/HR)

### ✅ Performance (9 endpoints)
- **POST** `/api/performance` - Create review (Manager/HR)
- **GET** `/api/performance` - Get all reviews (Manager/HR)
- **GET** `/api/performance/my-reviews` - Get my reviews
- **GET** `/api/performance/to-conduct` - Get reviews to conduct
- **GET** `/api/performance/:id` - Get review by ID
- **POST** `/api/performance/:id/self-review` - Submit self review
- **POST** `/api/performance/:id/manager-review` - Submit manager review (Manager/HR)
- **POST** `/api/performance/:id/complete` - Complete review (HR)
- **DELETE** `/api/performance/:id` - Delete review (HR)

### ✅ Users (6 endpoints)
- **GET** `/api/users` - Get all users (Admin/HR)
- **GET** `/api/users/stats` - Get user statistics (Admin/HR)
- **GET** `/api/users/:id` - Get user by ID (Admin/HR)
- **PUT** `/api/users/:id` - Update user (Admin)
- **POST** `/api/users/:id/reset-password` - Reset user password (Admin)
- **DELETE** `/api/users/:id` - Delete user (Admin)

### ✅ Dashboard (4 endpoints)
- **GET** `/api/dashboard/overview` - Get dashboard overview
- **GET** `/api/dashboard/employee` - Get employee dashboard
- **GET** `/api/dashboard/manager` - Get manager dashboard (Manager)
- **GET** `/api/dashboard/hr` - Get HR dashboard (HR)

## 🚀 How to Import

### Step 1: Open Insomnia
Launch Insomnia REST client on your computer.

### Step 2: Import Collection
1. Click on **Application** menu or press `Ctrl+O` (Windows) or `Cmd+O` (Mac)
2. Select **Import/Export** → **Import Data** → **From File**
3. Browse and select `insomnia-collection.json`
4. Click **Import**

### Step 3: Verify Import
You should see a new workspace named **"HRMS Backend API"** with all endpoints organized in folders.

## ⚙️ Environment Setup

The collection includes environment variables for easy configuration:

### Available Variables
```javascript
{
  "base_url": "http://localhost:5000",  // Your API base URL
  "token": "",                           // JWT access token (auto-filled after login)
  "refresh_token": "",                   // Refresh token (auto-filled after login)
  "user_id": "",                         // Current user ID
  "employee_id": "",                     // Current employee ID
  "leave_id": "",                        // Leave request ID for testing
  "payroll_id": ""                       // Payroll ID for testing
}
```

### Update Environment Variables
1. Click on **"Base Environment"** dropdown
2. Click **Manage Environments**
3. Update `base_url` if your API runs on a different port/host
4. After login, copy the `token` and `refresh_token` from response

## 📝 Usage Guide

### 1. Start Your Server
```bash
npm run dev
```
Make sure your HRMS backend is running on http://localhost:5000 (or update `base_url`)

### 2. Health Check
Test the connection:
- Open: **Health & System** → **Health Check**
- Click **Send**
- You should see: `{ "status": "OK", ... }`

### 3. Register & Login
**Register a new user:**
- Open: **Authentication** → **Register**
- Modify the request body if needed
- Click **Send**

**Login:**
- Open: **Authentication** → **Login**
- Use the credentials from registration
- Click **Send**
- **Important:** Copy the `token` and `refreshToken` from response
- Update environment variables with these tokens

### 4. Use Authenticated Endpoints
All endpoints (except auth public routes and health check) require authentication:
- The `Authorization` header is pre-configured as: `Bearer {{ _.token }}`
- Make sure you've updated the `token` variable in environment

### 5. Test Endpoints
Try different endpoints in this order:

**Basic Flow:**
1. Register → Login → Get Profile
2. Request Leave → Get Leave Requests → Get Leave Balances
3. Browse Reports (requires admin role)

**Manager Flow:**
1. Login as Manager/HR
2. Approve/Reject Leave Requests
3. Update Leave Balances
4. View Leave Statistics

**Finance Flow:**
1. Login as Finance Manager
2. Process Payroll
3. Generate Payslips
4. Update Payroll Status
5. Generate Bank File

## 📋 Example Request Bodies

Each endpoint includes detailed example request bodies showing:
- ✅ All required fields
- ✅ Optional fields
- ✅ Realistic sample data
- ✅ Expected response format

### Example: Request Leave
```json
{
  "leaveType": "ANNUAL",
  "startDate": "2026-03-01",
  "endDate": "2026-03-05",
  "reason": "Family vacation to beach resort",
  "handoverNotes": "All pending tasks delegated to Sarah Johnson.",
  "emergencyContact": "+1234567890",
  "isHalfDay": false
}
```

### Example: Process Payroll
```json
{
  "year": 2026,
  "month": 2,
  "departmentId": null,
  "employeeIds": [],
  "includeBonus": false,
  "bonusAmount": 0,
  "effectiveDate": "2026-02-28",
  "notes": "Regular monthly payroll for February 2026"
}
```

## 🔒 Role-Based Access

Different endpoints require different roles:

| Role | Access Level |
|------|-------------|
| **EMPLOYEE** | Own profile, leave requests, payslips |
| **MANAGER** | Team management, approve/reject leaves |
| **HR_MANAGER** | All HR functions, reports, leave management |
| **FINANCE_MANAGER** | Payroll processing, financial reports |
| **SUPER_ADMIN** | Full system access |

## 🔍 Query Parameters

Many endpoints support filtering via query parameters:

**GET /api/leave/requests**
- `status` - Filter by status (PENDING, APPROVED, REJECTED)
- `page` - Page number (default: 1)
- `limit` - Items per page (default: 10)
- `leaveType` - Filter by leave type
- `startDate` / `endDate` - Date range filter

**GET /api/payroll/list**
- `year` - Filter by year
- `month` - Filter by month (1-12)
- `status` - Filter by status
- `departmentId` - Filter by department
- `page` / `limit` - Pagination

## 📊 Response Format

All API responses follow this format:

**Success Response:**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": { /* response data */ }
}
```

**Error Response:**
```json
{
  "success": false,
  "message": "Error description",
  "error": "ERROR_CODE"
}
```

## 🛠️ Tips & Tricks

### 1. Use Environment Variables
Instead of hardcoding IDs, use variables:
- `{{ _.leave_id }}` instead of `"abc-123"`
- `{{ _.token }}` for authorization headers
- `{{ _.base_url }}` for the API base URL

### 2. Update Variables After Each Request
After creating resources, update environment variables:
- Create leave → Copy `id` to `leave_id` variable
- Process payroll → Copy `id` to `payroll_id` variable

### 3. Enable/Disable Query Parameters
All query parameters can be enabled/disabled:
- Check/uncheck the parameter in the URL section
- Useful for testing with/without filters

### 4. Export Modified Collection
After making changes:
1. Click **Application** → **Import/Export**
2. Select **Export Data** → **Current Workspace**
3. Save as JSON for backup or sharing

### 5. Test Different Roles
Create multiple users with different roles to test permissions:
```json
// Admin user
{ "role": "HR_MANAGER", "email": "admin@company.com" }

// Manager user
{ "role": "MANAGER", "email": "manager@company.com" }

// Employee user
{ "role": "EMPLOYEE", "email": "employee@company.com" }
```

## 🐛 Troubleshooting

### 401 Unauthorized
- Check if `token` variable is set in environment
- Token might be expired - login again to get new token
- Ensure endpoint doesn't require higher role

### 403 Forbidden
- Your role doesn't have permission for this endpoint
- Use an account with appropriate role (HR_MANAGER, FINANCE_MANAGER, etc.)

### 404 Not Found
- Check if the API server is running
- Verify `base_url` matches your server address
- Ensure the route is implemented in your backend

### Connection Refused
- Start the backend server: `npm run dev`
- Check if port 5000 is available
- Update `base_url` if using different port

### Invalid Token
- Token format should be: `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`
- Make sure you're not including "Bearer" in the token variable (it's auto-added)

## 📚 Additional Resources

- View endpoint description for detailed information
- Check response examples in each request's description
- Use Insomnia's test runner for automated testing
- Export requests as code snippets (JavaScript, Python, cURL, etc.)

## 🔄 Version History

**v2.0.0** (February 15, 2026)
- Added 58+ new endpoints across 10 modules
- Implemented Employees, Attendance, Departments modules
- Implemented Documents, Notifications, Holidays modules
- Implemented Timesheets, Performance, Users modules
- Implemented Dashboard module with role-specific views
- Total: 98+ fully documented endpoints

**v1.0.0** (February 15, 2026)
- Initial release with 40+ endpoints
- Comprehensive examples for all endpoints
- Environment variables setup
- Role-based access documentation

---

**Need Help?**
- Check the endpoint descriptions for detailed examples
- Review the response examples in each request
- Test with the Health Check endpoint first
- Ensure all environment variables are properly configured

Happy Testing! 🚀
