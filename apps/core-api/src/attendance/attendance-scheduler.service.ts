import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { AttendanceService } from './attendance.service';
import { InAppService } from '../notifications/in-app.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class AttendanceSchedulerService {
  private readonly logger = new Logger(AttendanceSchedulerService.name);

  constructor(
    private prisma: PrismaService,
    private attendanceService: AttendanceService,
    private inAppService: InAppService,
    private notificationsService: NotificationsService,
  ) {}

  // Runs at 23:59 IST (18:29 UTC) every day
  @Cron('29 18 * * *', { timeZone: 'UTC' })
  async handleAutoCheckout() {
    this.logger.log('Auto-checkout job started');
    try {
      const orgs = await this.prisma.organization.findMany({ select: { id: true } });

      for (const org of orgs) {
        const result = await this.attendanceService.autoCheckout(org.id);
        if (result.updated > 0) {
          this.logger.log(`Auto-checked out ${result.updated} employee(s) for org ${org.id}`);
        }

        // Send in-app notifications to affected employees
        const today = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) + 'T00:00:00.000Z');

        const affected = await this.prisma.attendanceDay.findMany({
          where: { organizationId: org.id, date: today, status: 'INCOMPLETE' },
          include: {
            employee: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                employeeCode: true,
                email: true,
              },
            },
          },
        });

        for (const record of affected) {
          const emp = record.employee;
          if (!emp) continue;

          await this.inAppService.publish(
            org.id,
            emp.id,
            'Missed Check-Out',
            'You forgot to check out today. Your attendance has been auto-closed at 11:59 PM. Please submit a correction if needed.',
            'ATTENDANCE_ANOMALY',
          );

          if (emp.email) {
            await this.notificationsService.publish(
              org.id,
              emp.id,
              'ATTENDANCE_ANOMALY',
              'EMAIL',
              { email: emp.email, name: `${emp.firstName} ${emp.lastName}` },
              {
                employees: [{
                  name: `${emp.firstName} ${emp.lastName}`,
                  employeeCode: emp.employeeCode,
                  checkInTime: record.checkIn
                    ? new Date(record.checkIn).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
                    : '-',
                }],
              },
            );
          }
        }
        // Mark absent all employees who had no check-in at all today
        const absentResult = await this.attendanceService.autoMarkAbsent(org.id);
        if (absentResult.marked > 0) {
          this.logger.log(`Auto-marked ${absentResult.marked} absent for org ${org.id} on ${absentResult.date}`);
        }
      }
    } catch (err) {
      this.logger.error('Auto-checkout job failed', err);
    }
  }
}
