import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';
import { AnnouncementsService } from './announcements.service';
import { CreateAnnouncementDto } from './dto/create-announcement.dto';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Feature } from '../common/decorators/feature.decorator';
import { FeatureFlagGuard } from '../common/guards/feature-flag.guard';
import { Role } from '@prisma/client';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';

@ApiTags('Announcements')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, FeatureFlagGuard)
@Feature('announcements')
@Controller('announcements')
export class AnnouncementsController {
  constructor(private announcementsService: AnnouncementsService) {}

  @Get()
  findAll(@Req() req: AuthenticatedRequest) {
    const adminRoles: Role[] = [
      Role.SUPER_ADMIN,
      Role.HR_ADMIN,
      Role.HR_MANAGER,
      Role.DEPT_HEAD,
    ];
    const isAdmin = adminRoles.includes(req.user.role);
    return this.announcementsService.findAllWithReadCounts(
      req.user.organizationId,
      req.user.id,
      isAdmin,
    );
  }

  @Post()
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateAnnouncementDto) {
    return this.announcementsService.create(
      req.user.organizationId,
      req.user.id,
      dto,
    );
  }

  @Post(':id/read')
  markRead(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.announcementsService.markRead(id, req.user.id, req.user.organizationId);
  }

  @Get(':id/read-count')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  getReadCount(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.announcementsService.getReadCount(id, req.user.organizationId);
  }

  @Delete(':id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  expire(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.announcementsService.expire(id, req.user.organizationId);
  }
}
