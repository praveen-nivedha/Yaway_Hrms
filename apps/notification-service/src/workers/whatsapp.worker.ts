export async function sendWhatsApp(
  event: string,
  recipient: { phone?: string; name: string },
  data: Record<string, any>,
) {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_WHATSAPP_FROM;

  if (!accountSid || !authToken || !from) {
    console.log('WhatsApp not configured — skipping');
    return;
  }

  const messages: Record<string, string> = {
    LEAVE_APPROVED: `Hi ${recipient.name}, your ${data.leaveType} leave (${data.startDate} to ${data.endDate}) has been approved.`,
    LEAVE_REJECTED: `Hi ${recipient.name}, your leave request has been rejected. Reason: ${data.rejectionNote}`,
    PAYSLIP_READY: `Hi ${recipient.name}, your payslip for ${data.month} ${data.year} is ready. Net pay: ₹${data.netPay}`,
  };

  const message = messages[event];
  if (!message) return;

  const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
  const body = new URLSearchParams({
    From: `whatsapp:${from}`,
    To: `whatsapp:${recipient.phone!}`,
    Body: message,
  });

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  });

  if (!response.ok) {
    throw new Error(`WhatsApp send failed: ${response.status}`);
  }
}
