import { generatePayslip } from '../src/workers/payslip.worker';
import puppeteer from 'puppeteer';
import * as storage from '../src/storage';
import axios from 'axios';

jest.mock('puppeteer');
jest.mock('../src/storage');
jest.mock('axios');

describe('payslip.worker', () => {
  it('generates PDF and calls back Core API with URL', async () => {
    const mockPage = {
      setContent: jest.fn().mockResolvedValue(undefined),
      pdf: jest.fn().mockResolvedValue(Buffer.from('pdf-content')),
    };
    const mockBrowser = {
      newPage: jest.fn().mockResolvedValue(mockPage),
      close: jest.fn().mockResolvedValue(undefined),
    };
    (puppeteer.launch as jest.Mock).mockResolvedValue(mockBrowser);
    (storage.uploadPdf as jest.Mock).mockResolvedValue('https://example.com/payslip.pdf');
    (axios.patch as jest.Mock).mockResolvedValue({ status: 200 });

    await generatePayslip({
      type: 'PAYSLIP',
      payrollId: 'payroll-123',
      organizationId: 'org-123',
      data: {
        orgName: 'Acme Corp', employeeName: 'Raj Kumar', employeeCode: 'EMP001',
        department: 'Engineering', month: 'March', year: 2026,
        earningsRows: [{ earningLabel: 'Basic', earningAmount: '50,000' }],
        totalEarnings: '50,000', totalDeductions: '5,000',
        netPay: '45,000', netPayWords: 'Forty-Five Thousand Rupees',
      },
    });

    expect(storage.uploadPdf).toHaveBeenCalledWith(
      expect.any(Buffer),
      'payslips/org-123/payroll-123.pdf',
    );
    expect(axios.patch).toHaveBeenCalledWith(
      expect.stringContaining('/documents/payslip-url/payroll-123'),
      { url: 'https://example.com/payslip.pdf' },
      expect.any(Object),
    );
  });
});
