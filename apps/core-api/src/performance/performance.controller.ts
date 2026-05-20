import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { PerformanceService } from './performance.service';
import { CreateCycleDto } from './dto/create-cycle.dto';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Feature } from '../common/decorators/feature.decorator';
import { FeatureFlagGuard } from '../common/guards/feature-flag.guard';
import { Role } from '@prisma/client';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';

@ApiTags('Performance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, FeatureFlagGuard)
@Feature('performance')
@Controller('performance')
export class PerformanceController {
  constructor(private performanceService: PerformanceService) {}

  @Get('cycles')
  findAllCycles(@Req() req: AuthenticatedRequest) {
    return this.performanceService.findAllCycles(req.user.organizationId);
  }

  @Post('cycles')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  createCycle(@Req() req: AuthenticatedRequest, @Body() dto: CreateCycleDto) {
    return this.performanceService.createCycle(req.user.organizationId, dto);
  }

  @Patch('cycles/:id/complete')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  completeCycle(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.performanceService.completeCycle(id, req.user.organizationId);
  }

  @Get('reviews')
  findAllReviews(
    @Req() req: AuthenticatedRequest,
    @Query('cycleId') cycleId?: string,
  ) {
    return this.performanceService.findAllReviews(
      req.user.organizationId,
      cycleId,
    );
  }

  @Patch('reviews/:id/goals')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER, Role.DEPT_HEAD)
  submitReview(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Body()
    body: { goals: any[]; overallRating: number; managerComments?: string },
  ) {
    return this.performanceService.submitReview(
      id,
      req.user.organizationId,
      body.goals,
      body.overallRating,
      body.managerComments,
    );
  }

  @Patch('reviews/:id/reviewer')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  assignReviewer(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Body() body: { reviewerId: string },
  ) {
    return this.performanceService.assignReviewer(
      id,
      body.reviewerId,
      req.user.organizationId,
    );
  }

  @Patch('reviews/:id/acknowledge')
  acknowledgeReview(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Body() body: { employeeComments?: string },
  ) {
    return this.performanceService.acknowledgeReview(
      id,
      req.user.organizationId,
      req.user.id,
      body.employeeComments,
    );
  }
}
