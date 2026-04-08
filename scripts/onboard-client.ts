import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';
import { randomBytes } from 'crypto';

dotenv.config({ path: 'apps/core-api/.env' });
dotenv.config();

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required to run scripts/onboard-client.ts');
}

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

interface OnboardArgs {
  orgName: string;
  adminEmail: string;
  adminPassword?: string;
}

async function onboardClient(args: OnboardArgs): Promise<void> {
  console.log(`\nOnboarding client: ${args.orgName}`);

  const org = await prisma.organization.create({
    data: {
      name: args.orgName,
      timezone: 'Asia/Kolkata',
      featureFlags: {
        recruitment: false,
        performance: false,
        compliance: true,
        announcements: true,
      },
    },
  });
  console.log(`  [ok] Organization created: ${org.id}`);

  const tempPassword = args.adminPassword ?? randomBytes(8).toString('hex');
  const passwordHash = await bcrypt.hash(tempPassword, 12);

  const admin = await prisma.user.create({
    data: {
      email: args.adminEmail,
      passwordHash,
      role: Role.HR_ADMIN,
      organizationId: org.id,
    },
  });
  console.log(`  [ok] HR Admin user created: ${admin.id}`);
  console.log(`  [ok] Temp password: ${tempPassword}  (send this securely)`);

  const departments = [
    { name: 'Engineering', code: 'ENG' },
    { name: 'Human Resources', code: 'HR' },
    { name: 'Finance', code: 'FIN' },
    { name: 'Operations', code: 'OPS' },
  ];
  for (const department of departments) {
    await prisma.department.create({
      data: {
        name: department.name,
        code: department.code,
        organizationId: org.id,
      },
    });
  }
  console.log(`  [ok] ${departments.length} default departments created`);

  const leaveTypes = [
    { name: 'Casual Leave', code: 'CL', isPaid: true, maxDaysPerYear: 12 },
    { name: 'Sick Leave', code: 'SL', isPaid: true, maxDaysPerYear: 8 },
    { name: 'Annual Leave', code: 'AL', isPaid: true, maxDaysPerYear: 15 },
    { name: 'Maternity Leave', code: 'ML', isPaid: true, maxDaysPerYear: 180 },
    { name: 'Paternity Leave', code: 'PL', isPaid: true, maxDaysPerYear: 15 },
    { name: 'Loss of Pay', code: 'LOP', isPaid: false, maxDaysPerYear: 365 },
  ];
  for (const leaveType of leaveTypes) {
    await prisma.leaveType.create({
      data: { ...leaveType, organizationId: org.id },
    });
  }
  console.log(`  [ok] ${leaveTypes.length} default leave types created`);

  console.log('\n  CLIENT ONBOARDED SUCCESSFULLY');
  console.log(`  Org ID:        ${org.id}`);
  console.log(`  Admin Email:   ${args.adminEmail}`);
  console.log(`  Temp Password: ${tempPassword}`);
}

async function main() {
  const [, , orgName, adminEmail, adminPassword] = process.argv;
  if (!orgName || !adminEmail) {
    console.error(
      'Usage: ts-node scripts/onboard-client.ts <orgName> <adminEmail> [password]',
    );
    process.exit(1);
  }
  await onboardClient({ orgName, adminEmail, adminPassword });
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
