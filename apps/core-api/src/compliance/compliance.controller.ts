import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Headers,
  UnauthorizedException,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ComplianceService } from './compliance.service';
import { RequestReportDto } from './dto/request-report.dto';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Feature } from '../common/decorators/feature.decorator';
import { FeatureFlagGuard } from '../common/guards/feature-flag.guard';
import { ConfigService } from '@nestjs/config';
import { Role } from '@prisma/client';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';

@ApiTags('Compliance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, FeatureFlagGuard)
@Feature('compliance')
@Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
@Controller('compliance')
export class ComplianceController {
  constructor(
    private complianceService: ComplianceService,
    private config: ConfigService,
  ) {}

  @Get('reports')
  findAll(@Req() req: AuthenticatedRequest) {
    return this.complianceService.findAll(req.user.organizationId);
  }

  @Post('reports')
  requestReport(
    @Req() req: AuthenticatedRequest,
    @Body() dto: RequestReportDto,
  ) {
    return this.complianceService.requestReport(
      req.user.organizationId,
      req.user.id,
      dto,
    );
  }

  @Patch('reports/:id/file-url')
  updateFileUrl(
    @Param('id') id: string,
    @Body() body: { url: string },
    @Headers('x-internal-secret') secret: string,
  ) {
    if (secret !== this.config.get('INTERNAL_SECRET'))
      throw new UnauthorizedException();
    return this.complianceService.updateFileUrl(id, body.url);
  }
}
