import { Worker, Job } from 'bullmq';
import IORedis from 'ioredis';
import { sendEmail } from './workers/email.worker';
import { sendWhatsApp } from './workers/whatsapp.worker';

export interface NotificationJob {
  event: 'LEAVE_APPROVED' | 'LEAVE_REJECTED' | 'PAYSLIP_READY' | 'ATTENDANCE_ANOMALY'
       | 'ANNOUNCEMENT_PUBLISHED' | 'EMPLOYEE_ONBOARDED' | 'PASSWORD_RESET';
  channel: 'EMAIL' | 'WHATSAPP';
  recipient: { email?: string; phone?: string; name: string };
  data: Record<string, any>;
  notificationLogId: string;
}

const connection = new IORedis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});

export function startWorker() {
  const worker = new Worker<NotificationJob>(
    'notifications',
    async (job: Job<NotificationJob>) => {
      const { channel, event, recipient, data, notificationLogId } = job.data;
      try {
        if (channel === 'EMAIL' && recipient.email) {
          await sendEmail(event, recipient, data);
        } else if (channel === 'WHATSAPP' && recipient.phone) {
          await sendWhatsApp(event, recipient, data);
        }
        await updateLog(notificationLogId, 'SENT');
      } catch (err: any) {
        await updateLog(notificationLogId, 'FAILED', err.message);
        throw err;
      }
    },
    { connection },
  );

  worker.on('failed', (job, err) => {
    console.error(`Notification job ${job?.id} failed: ${err.message}`);
  });

  console.log('Notification worker started');
}

async function updateLog(id: string, status: 'SENT' | 'FAILED', error?: string) {
  const coreApiUrl = process.env.CORE_API_URL ?? 'http://localhost:3000';
  const secret = process.env.INTERNAL_SECRET ?? '';
  try {
    const axios = (await import('axios')).default;
    await axios.patch(
      `${coreApiUrl}/api/notifications/log/${id}`,
      { status, error },
      { headers: { 'X-Internal-Secret': secret } },
    );
  } catch {
    console.error(`Failed to update notification log ${id}`);
  }
}
