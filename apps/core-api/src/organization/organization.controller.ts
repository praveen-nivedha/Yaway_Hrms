import { Controller, Get, Patch, Body, UseGuards, Req } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { OrganizationService } from './organization.service';
import { UpdateOrganizationDto } from './dto/update-organization.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';

@ApiTags('Organization')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('organization')
export class OrganizationController {
  constructor(private organizationService: OrganizationService) {}

  @Get()
  findOne(@Req() req: AuthenticatedRequest) {
    return this.organizationService.findOne(req.user.organizationId);
  }

  @Patch()
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  update(@Req() req: AuthenticatedRequest, @Body() dto: UpdateOrganizationDto) {
    return this.organizationService.update(req.user.organizationId, dto);
  }
}
