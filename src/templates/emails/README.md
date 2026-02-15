# Email Templates

This folder contains HTML email templates used by the HRMS system for various notifications.

## Available Templates

### 1. **email-verification.html**
Sent when a new user registers to verify their email address.

**Variables:**
- `name` - User's full name
- `verificationLink` - URL to verify email

**Usage:**
```typescript
await emailService.sendEmail({
  to: 'user@example.com',
  subject: 'Verify Your Email',
  template: 'email-verification',
  data: {
    name: 'John Doe',
    verificationLink: 'https://app.hrms.com/verify-email/token'
  }
});
```

### 2. **password-reset.html**
Sent when a user requests to reset their password.

**Variables:**
- `name` - User's full name
- `resetLink` - URL to reset password

**Usage:**
```typescript
await emailService.sendEmail({
  to: 'user@example.com',
  subject: 'Reset Your Password',
  template: 'password-reset',
  data: {
    name: 'John Doe',
    resetLink: 'https://app.hrms.com/reset-password/token'
  }
});
```

### 3. **welcome.html**
Sent after a user successfully verifies their email.

**Variables:**
- `name` - User's full name
- `loginLink` - URL to login page

**Usage:**
```typescript
await emailService.sendEmail({
  to: 'user@example.com',
  subject: 'Welcome to HRMS',
  template: 'welcome',
  data: {
    name: 'John Doe',
    loginLink: 'https://app.hrms.com/login'
  }
});
```

### 4. **leave-status.html**
Sent when a leave request is approved or rejected.

**Variables:**
- `employeeName` - Employee's full name
- `status` - "APPROVED" or "REJECTED"
- `rejected` - boolean (true if rejected)
- `leaveType` - Type of leave (ANNUAL, SICK, etc.)
- `startDate` - Leave start date
- `endDate` - Leave end date
- `totalDays` - Number of days
- `isHalfDay` - boolean
- `reason` - Reason for leave
- `approverName` - Name of approver
- `actionDate` - Date of approval/rejection
- `comments` - Optional comments from approver
- `dashboardLink` - URL to dashboard

**Usage:**
```typescript
await emailService.sendEmail({
  to: 'employee@example.com',
  subject: 'Leave Request Approved',
  template: 'leave-status',
  data: {
    employeeName: 'John Doe',
    status: 'APPROVED',
    rejected: false,
    leaveType: 'Annual Leave',
    startDate: '2026-03-01',
    endDate: '2026-03-05',
    totalDays: 5,
    isHalfDay: false,
    reason: 'Family vacation',
    approverName: 'Jane Manager',
    actionDate: '2026-02-15',
    comments: 'Approved. Have a great time!',
    dashboardLink: 'https://app.hrms.com/dashboard'
  }
});
```

### 5. **payslip-notification.html**
Sent when a payslip is generated.

**Variables:**
- `employeeName` - Employee's full name
- `payPeriod` - Pay period (e.g., "February 2026")
- `grossSalary` - Gross salary amount
- `totalDeductions` - Total deductions
- `netSalary` - Net salary amount
- `paymentDate` - Payment date
- `paymentMethod` - Payment method (e.g., "Bank Transfer")
- `referenceNumber` - Payment reference number
- `downloadLink` - URL to download payslip PDF

**Usage:**
```typescript
await emailService.sendEmail({
  to: 'employee@example.com',
  subject: 'Your Payslip for February 2026',
  template: 'payslip-notification',
  data: {
    employeeName: 'John Doe',
    payPeriod: 'February 2026',
    grossSalary: '5000.00',
    totalDeductions: '1200.00',
    netSalary: '3800.00',
    paymentDate: 'February 28, 2026',
    paymentMethod: 'Bank Transfer',
    referenceNumber: 'PAY-2026-02-12345',
    downloadLink: 'https://app.hrms.com/payroll/download/12345'
  }
});
```

### 6. **password-changed.html**
Sent when a user's password is changed.

**Variables:**
- `name` - User's full name
- `changeDate` - Date and time of password change
- `ipAddress` - IP address from where change was made
- `device` - Device/browser information
- `location` - Approximate location (optional)
- `secureAccountLink` - URL to secure account if unauthorized

**Usage:**
```typescript
await emailService.sendEmail({
  to: 'user@example.com',
  subject: 'Password Changed Successfully',
  template: 'password-changed',
  data: {
    name: 'John Doe',
    changeDate: 'February 15, 2026 at 10:30 AM',
    ipAddress: '192.168.1.1',
    device: 'Chrome on Windows',
    location: 'New York, USA',
    secureAccountLink: 'https://app.hrms.com/security/review'
  }
});
```

## Template Structure

All templates follow a consistent structure:
- **Header** - Brand and title
- **Content** - Main message with variables
- **Call-to-Action** - Button or link
- **Footer** - Standard footer with disclaimer

## Styling

Templates use inline CSS for maximum email client compatibility. Colors are theme-based:
- **Green (#4CAF50)** - Success, verification
- **Blue (#2196F3)** - Information, actions
- **Orange (#FF9800)** - Financial, payroll
- **Purple (#9C27B0)** - Welcome, onboarding
- **Red (#f44336)** - Security, rejected

## Using Handlebars

Templates support Handlebars syntax:
- `{{variable}}` - Display variable
- `{{#if condition}}...{{/if}}` - Conditional display
- `{{#unless condition}}...{{/unless}}` - Negative conditional
- `{{#each items}}...{{/each}}` - Loop through array

## Testing Templates

To test a template locally:
```typescript
import fs from 'fs';
import handlebars from 'handlebars';

const templateSource = fs.readFileSync('./email-verification.html', 'utf-8');
const template = handlebars.compile(templateSource);
const html = template({
  name: 'Test User',
  verificationLink: 'https://example.com/verify'
});

console.log(html);
```

## Adding New Templates

1. Create a new `.html` file in this folder
2. Use the existing templates as a reference for structure
3. Define the variables needed in the template
4. Update this README with template documentation
5. Test the template with sample data

## Email Service Configuration

Configure SMTP settings in `.env`:
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM=noreply@hrms.com
FRONTEND_URL=http://localhost:3000
```

## Fallback Behavior

If a template file is missing, the email service will:
1. Log a warning
2. Send a simple fallback email with the data as JSON
3. Not throw an error (to prevent operations from failing)

This ensures that critical operations like registration don't fail due to missing email templates.
