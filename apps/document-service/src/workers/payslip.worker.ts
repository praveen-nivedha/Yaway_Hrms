import puppeteer from 'puppeteer';
import * as Handlebars from 'handlebars';
import * as fs from 'fs';
import * as path from 'path';
import axios from 'axios';
import { uploadPdf } from '../storage';

export interface PayslipJobData {
  type: 'PAYSLIP';
  payrollId: string;
  organizationId: string;
  data: {
    orgName: string;
    orgAddress?: string;
    employeeName: string;
    employeeCode: string;
    department: string;
    designation?: string;
    bankAccount?: string;
    pan?: string;
    month: string;
    year: number;
    earningsRows: Array<{ earningLabel: string; earningAmount: string; deductionLabel?: string; deductionAmount?: string }>;
    totalEarnings: string;
    totalDeductions: string;
    netPay: string;
    netPayWords: string;
  };
}

export async function generatePayslip(jobData: PayslipJobData): Promise<void> {
  const templateSource = fs.readFileSync(
    path.join(__dirname, '../templates/payslip.html'),
    'utf-8',
  );
  const template = Handlebars.compile(templateSource);
  const html = template(jobData.data);

  const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'networkidle0' });
  const pdfBuffer = await page.pdf({ format: 'A4', printBackground: true });
  await browser.close();

  const filename = `payslips/${jobData.organizationId}/${jobData.payrollId}.pdf`;
  const signedUrl = await uploadPdf(Buffer.from(pdfBuffer), filename);

  const coreApiUrl = process.env.CORE_API_URL ?? 'http://localhost:3000';
  const secret = process.env.INTERNAL_SECRET ?? '';
  await axios.patch(
    `${coreApiUrl}/api/documents/payslip-url/${jobData.payrollId}`,
    { url: signedUrl },
    { headers: { 'X-Internal-Secret': secret } },
  );
}
