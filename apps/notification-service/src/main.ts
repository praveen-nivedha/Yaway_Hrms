import { config } from 'dotenv';
import { resolve } from 'path';
config({ path: resolve(__dirname, '../../../.env') });

import { startWorker } from './queue';

startWorker();
console.log('Notification service running');
