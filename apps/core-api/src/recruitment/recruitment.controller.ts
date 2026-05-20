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
import { RecruitmentService } from './recruitment.service';
import { CreateJobPostingDto } from './dto/create-job-posting.dto';
import { UpdateJobPostingDto } from './dto/update-job-posting.dto';
import { CreateApplicationDto } from './dto/create-application.dto';
import { CreateInterviewRoundDto } from './dto/create-interview-round.dto';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Feature } from '../common/decorators/feature.decorator';
import { FeatureFlagGuard } from '../common/guards/feature-flag.guard';
import { Role } from '@prisma/client';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';

@ApiTags('Recruitment')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, FeatureFlagGuard)
@Feature('recruitment')
@Controller('recruitment')
export class RecruitmentController {
  constructor(private recruitmentService: RecruitmentService) {}

  @Get('postings')
  findAllPostings(
    @Req() req: AuthenticatedRequest,
    @Query('status') status?: string,
  ) {
    return this.recruitmentService.findAllPostings(
      req.user.organizationId,
      status,
    );
  }

  @Get('postings/:id')
  findOnePosting(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.recruitmentService.findOnePosting(id, req.user.organizationId);
  }

  @Post('postings')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  createPosting(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateJobPostingDto,
  ) {
    return this.recruitmentService.createPosting(
      req.user.organizationId,
      req.user.id,
      dto,
    );
  }

  @Patch('postings/:id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  updatePosting(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateJobPostingDto,
  ) {
    return this.recruitmentService.updatePosting(
      id,
      req.user.organizationId,
      dto,
    );
  }

  @Patch('postings/:id/close')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  closePosting(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.recruitmentService.closePosting(id, req.user.organizationId);
  }

  @Get('postings/:postingId/applications')
  findApplications(
    @Param('postingId') postingId: string,
    @Req() req: AuthenticatedRequest,
    @Query('status') status?: string,
  ) {
    return this.recruitmentService.findApplications(
      postingId,
      req.user.organizationId,
      status,
    );
  }

  @Post('postings/:postingId/applications')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  createApplication(
    @Param('postingId') postingId: string,
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateApplicationDto,
  ) {
    return this.recruitmentService.createApplication(
      postingId,
      req.user.organizationId,
      dto,
    );
  }

  @Patch('applications/:id/status')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  updateStatus(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      status: string;
      offeredSalary?: number;
      interviewDate?: string;
      notes?: string;
    },
  ) {
    return this.recruitmentService.updateApplicationStatus(
      id,
      req.user.organizationId,
      body.status,
      {
        offeredSalary: body.offeredSalary,
        interviewDate: body.interviewDate,
        notes: body.notes,
      },
    );
  }

  @Post('applications/:id/rounds')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  addRound(
    @Param('id') id: string,
    @Body() dto: CreateInterviewRoundDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.recruitmentService.addInterviewRound(
      id,
      req.user.organizationId,
      dto,
    );
  }

  @Get('applications/:id/rounds')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  getRounds(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.recruitmentService.getInterviewRounds(id, req.user.organizationId);
  }
}
