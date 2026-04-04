import { Controller, Patch, Param, Body, Headers, UnauthorizedException, Get, UseGuards, Req } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';

@Controller('notifications')
export class NotificationsController {
  constructor(
    private notificationsService: NotificationsService,
    private config: ConfigService,
  ) {}

  @Patch('log/:id')
  updateLog(
    @Param('id') id: string,
    @Body() body: { status: 'SENT' | 'FAILED'; error?: string },
    @Headers('x-internal-secret') secret: string,
  ) {
    if (secret !== this.config.get('INTERNAL_SECRET')) {
      throw new UnauthorizedException('Invalid internal secret');
    }
    return this.notificationsService.updateLog(id, body.status, body.error);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  @Get('log')
  getLogs(@Req() req: any) {
    return this.notificationsService.getLogs(req.user.organizationId);
  }
}
