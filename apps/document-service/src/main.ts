import { config } from 'dotenv';
import { resolve } from 'path';
config({ path: resolve(__dirname, '../../../.env') });

import { Worker, Job } from 'bullmq';
import IORedis from 'ioredis';
import { generatePayslip } from './workers/payslip.worker';
import { generateForm16 } from './workers/form16.worker';
import { generateOfferLetter } from './workers/offer-letter.worker';

const connection = new IORedis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});

const worker = new Worker(
  'documents',
  async (job: Job) => {
    switch (job.data.type) {
      case 'PAYSLIP': return generatePayslip(job.data);
      case 'FORM16': return generateForm16(job.data);
      case 'OFFER_LETTER': return generateOfferLetter(job.data);
      default: throw new Error(`Unknown document type: ${job.data.type}`);
    }
  },
  { connection },
);

worker.on('failed', (job, err) => console.error(`Document job ${job?.id} failed: ${err.message}`));
console.log('Document service running');
