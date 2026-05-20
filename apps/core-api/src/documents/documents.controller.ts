import {
  Controller,
  Patch,
  Param,
  Body,
  Headers,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

@ApiTags('Documents')
@Controller('documents')
export class DocumentsController {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
    private notifications: NotificationsService,
  ) {}

  @Patch('payslip-url/:payrollId')
  async updatePayslipUrl(
    @Param('payrollId') payrollId: string,
    @Body() body: { storagePath: string; notificationUrl: string },
    @Headers('x-internal-secret') secret: string,
  ) {
    if (secret !== this.config.get('INTERNAL_SECRET')) {
      throw new UnauthorizedException('Invalid internal secret');
    }
    const payroll = await this.prisma.generatedPayroll.update({
      where: { id: payrollId },
      data: { payslipUrl: body.storagePath },
      include: { employee: { include: { user: true } } },
    });

    await this.notifications
      .publish(
        payroll.organizationId,
        payroll.employeeId,
        'PAYSLIP_READY',
        'EMAIL',
        {
          email: payroll.employee.user?.email,
          name: `${payroll.employee.firstName} ${payroll.employee.lastName}`,
        },
        {
          month: new Date(
            payroll.periodYear,
            payroll.periodMonth - 1,
          ).toLocaleString('en-IN', { month: 'long' }),
          year: payroll.periodYear,
          netPay: (payroll.netSalary / 100).toLocaleString('en-IN'),
          payslipUrl: body.notificationUrl,
        },
      )
      .catch(() => {});

    return { success: true };
  }
}
