import {
  Controller,
  Patch,
  Param,
  Body,
  Headers,
  UnauthorizedException,
  Get,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { NotificationsService } from './notifications.service';
import { InAppService } from './in-app.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';

@ApiTags('Notifications')
@Controller('notifications')
export class NotificationsController {
  constructor(
    private notificationsService: NotificationsService,
    private inAppService: InAppService,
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

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  @Get('log')
  getLogs(@Req() req: AuthenticatedRequest) {
    return this.notificationsService.getLogs(req.user.organizationId);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('inbox')
  getInbox(@Req() req: AuthenticatedRequest) {
    return this.inAppService.getInbox(req.user.id, req.user.organizationId);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Patch('read-all')
  markAllRead(@Req() req: AuthenticatedRequest) {
    return this.inAppService.markAllRead(req.user.id, req.user.organizationId);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Patch(':id/read')
  markRead(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.inAppService.markRead(id, req.user.id, req.user.organizationId);
  }
}
