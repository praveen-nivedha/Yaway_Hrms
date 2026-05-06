import { PrismaClient, Role } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';
import { resolve } from 'path';

dotenv.config({ path: resolve(__dirname, '../../../.env') });
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  // Create default organization
  const org = await prisma.organization.upsert({
    where: { id: 'default-org-id' },
    update: {},
    create: {
      id: 'default-org-id',
      name: 'YawayTech',
      timezone: 'Asia/Kolkata',
    },
  });

  // Create SUPER_ADMIN user
  const passwordHash = await bcrypt.hash('Admin@123', 10);
  await prisma.user.upsert({
    where: { email_organizationId: { email: 'admin@yaway.tech', organizationId: org.id } },
    update: {},
    create: {
      organizationId: org.id,
      email: 'admin@yaway.tech',
      passwordHash,
      role: Role.SUPER_ADMIN,
    },
  });

  console.log('Seed complete. Login: admin@yaway.tech / Admin@123');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
