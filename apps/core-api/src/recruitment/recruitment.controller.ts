import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards, Req } from '@nestjs/common';
import { RecruitmentService } from './recruitment.service';
import { CreateJobPostingDto } from './dto/create-job-posting.dto';
import { UpdateJobPostingDto } from './dto/update-job-posting.dto';
import { CreateApplicationDto } from './dto/create-application.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Feature } from '../common/decorators/feature.decorator';
import { Role } from '@prisma/client';

@UseGuards(JwtAuthGuard, RolesGuard)
@Feature('recruitment')
@Controller('recruitment')
export class RecruitmentController {
  constructor(private recruitmentService: RecruitmentService) {}

  @Get('postings')
  findAllPostings(@Req() req: any, @Query('status') status?: string) {
    return this.recruitmentService.findAllPostings(req.user.organizationId, status);
  }

  @Get('postings/:id')
  findOnePosting(@Param('id') id: string, @Req() req: any) {
    return this.recruitmentService.findOnePosting(id, req.user.organizationId);
  }

  @Post('postings')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  createPosting(@Req() req: any, @Body() dto: CreateJobPostingDto) {
    return this.recruitmentService.createPosting(req.user.organizationId, req.user.id, dto);
  }

  @Patch('postings/:id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  updatePosting(@Param('id') id: string, @Req() req: any, @Body() dto: UpdateJobPostingDto) {
    return this.recruitmentService.updatePosting(id, req.user.organizationId, dto);
  }

  @Patch('postings/:id/close')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  closePosting(@Param('id') id: string, @Req() req: any) {
    return this.recruitmentService.closePosting(id, req.user.organizationId);
  }

  @Get('postings/:postingId/applications')
  findApplications(
    @Param('postingId') postingId: string,
    @Req() req: any,
    @Query('status') status?: string,
  ) {
    return this.recruitmentService.findApplications(postingId, req.user.organizationId, status);
  }

  @Post('postings/:postingId/applications')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  createApplication(
    @Param('postingId') postingId: string,
    @Req() req: any,
    @Body() dto: CreateApplicationDto,
  ) {
    return this.recruitmentService.createApplication(postingId, req.user.organizationId, dto);
  }

  @Patch('applications/:id/status')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  updateStatus(
    @Param('id') id: string,
    @Req() req: any,
    @Body() body: { status: string; offeredSalary?: number; interviewDate?: string; notes?: string },
  ) {
    return this.recruitmentService.updateApplicationStatus(
      id, req.user.organizationId, body.status,
      { offeredSalary: body.offeredSalary, interviewDate: body.interviewDate, notes: body.notes },
    );
  }
}
