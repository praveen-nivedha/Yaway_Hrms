import { sendEmail } from '../src/workers/email.worker';
import * as nodemailer from 'nodemailer';

jest.mock('nodemailer');

describe('email.worker', () => {
  let sendMailMock: jest.Mock;

  beforeEach(() => {
    sendMailMock = jest.fn().mockResolvedValue({ messageId: 'test-id' });
    (nodemailer.createTransport as jest.Mock).mockReturnValue({ sendMail: sendMailMock });
  });

  it('sends leave-approved email with correct subject', async () => {
    await sendEmail(
      'LEAVE_APPROVED',
      { email: 'test@example.com', name: 'Raj Kumar' },
      { leaveType: 'EL', startDate: '2026-04-10', endDate: '2026-04-12', totalDays: 3 },
    );

    expect(sendMailMock).toHaveBeenCalledTimes(1);
    const call = sendMailMock.mock.calls[0][0];
    expect(call.subject).toBe('Your Leave Request Has Been Approved');
    expect(call.to).toBe('test@example.com');
    expect(call.html).toContain('Raj Kumar');
    expect(call.html).toContain('EL');
  });

  it('sends payslip-ready email with net pay', async () => {
    await sendEmail(
      'PAYSLIP_READY',
      { email: 'test@example.com', name: 'Raj Kumar' },
      { month: 'March', year: 2026, netPay: '45,000', payslipUrl: 'https://example.com/payslip.pdf' },
    );

    const call = sendMailMock.mock.calls[0][0];
    expect(call.subject).toBe('Your Payslip is Ready');
    expect(call.html).toContain('45,000');
  });
});
