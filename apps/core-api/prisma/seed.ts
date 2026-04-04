import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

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
    where: { email: 'admin@yaway.tech' },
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
