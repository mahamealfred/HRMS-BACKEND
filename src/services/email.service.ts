// src/services/email.service.ts
import nodemailer from 'nodemailer';
import fs from 'fs';
import path from 'path';
import handlebars from 'handlebars';
import { logger } from '../utils/logger';

class EmailService {
  private transporter: nodemailer.Transporter;

  constructor() {
    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });
  }

  async sendEmail(options: {
    to: string | string[];
    subject: string;
    template: string;
    data: any;
    attachments?: any[];
  }) {
    try {
      const templatePath = path.join(__dirname, '../templates/emails', `${options.template}.html`);
      
      // Check if template exists, otherwise use a simple fallback
      let html: string;
      if (fs.existsSync(templatePath)) {
        const templateSource = fs.readFileSync(templatePath, 'utf-8');
        const template = handlebars.compile(templateSource);
        html = template(options.data);
      } else {
        // Simple fallback HTML if template doesn't exist
        logger.warn(`Email template not found: ${options.template}. Using fallback.`);
        html = `
          <div style="font-family: Arial, sans-serif; padding: 20px; max-width: 600px; margin: 0 auto;">
            <h2>${options.subject}</h2>
            <div>${JSON.stringify(options.data, null, 2)}</div>
            <hr style="margin: 20px 0;">
            <p style="color: #666; font-size: 0.9em;">This is an automated email from HRMS.</p>
          </div>
        `;
      }

      const mailOptions = {
        from: `"HRMS" <${process.env.SMTP_FROM || 'noreply@hrms.com'}>`,
        to: Array.isArray(options.to) ? options.to.join(', ') : options.to,
        subject: options.subject,
        html,
        attachments: options.attachments
      };

      const info = await this.transporter.sendMail(mailOptions);
      logger.info(`Email sent: ${info.messageId}`);
      return info;
    } catch (error) {
      logger.error('Email sending failed:', error);
      // Don't throw error to prevent registration from failing
      // Just log it and continue
      return null;
    }
  }

  async sendBulkEmail(recipients: string[], subject: string, template: string, data: any) {
    // Implement bulk email sending with batching
    const batchSize = 50;
    for (let i = 0; i < recipients.length; i += batchSize) {
      const batch = recipients.slice(i, i + batchSize);
      await this.sendEmail({
        to: batch,
        subject,
        template,
        data
      });
    }
  }
}

export const emailService = new EmailService();