import * as nodemailer from 'nodemailer';
import * as Handlebars from 'handlebars';
import * as fs from 'fs';
import * as path from 'path';

function getTransporter() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_PORT === '465',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

const SUBJECT_MAP: Record<string, string> = {
  LEAVE_APPROVED: 'Your Leave Request Has Been Approved',
  LEAVE_REJECTED: 'Your Leave Request Has Been Rejected',
  PAYSLIP_READY: 'Your Payslip is Ready',
  ATTENDANCE_ANOMALY: 'Attendance Alert — Missing Check-out',
  ANNOUNCEMENT_PUBLISHED: 'New Announcement',
  EMPLOYEE_ONBOARDED: 'Welcome to the Team!',
  PASSWORD_RESET: 'Reset Your Password',
};

function loadTemplate(event: string): HandlebarsTemplateDelegate {
  const templatePath = path.join(__dirname, '../templates', `${event.toLowerCase().replace(/_/g, '-')}.hbs`);
  const source = fs.readFileSync(templatePath, 'utf-8');
  return Handlebars.compile(source);
}

export async function sendEmail(
  event: string,
  recipient: { email?: string; name: string },
  data: Record<string, any>,
) {
  const template = loadTemplate(event);
  const html = template({ ...data, recipientName: recipient.name });

  await getTransporter().sendMail({
    from: `"YawayTech HRMS" <${process.env.SMTP_USER}>`,
    to: recipient.email,
    subject: SUBJECT_MAP[event] ?? 'YawayTech HRMS Notification',
    html,
  });
}
