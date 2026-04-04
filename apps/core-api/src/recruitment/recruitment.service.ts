import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateJobPostingDto } from './dto/create-job-posting.dto';
import { UpdateJobPostingDto } from './dto/update-job-posting.dto';
import { CreateApplicationDto } from './dto/create-application.dto';
import { DocumentsService } from '../documents/documents.service';
import { JobStatus } from '@prisma/client';

@Injectable()
export class RecruitmentService {
  constructor(
    private prisma: PrismaService,
    private documents: DocumentsService,
  ) {}

  async findAllPostings(organizationId: string, status?: string) {
    return this.prisma.jobPosting.findMany({
      where: { organizationId, ...(status ? { status: status as JobStatus } : {}) },
      include: { department: { select: { name: true } }, _count: { select: { applications: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOnePosting(id: string, organizationId: string) {
    const posting = await this.prisma.jobPosting.findFirst({
      where: { id, organizationId },
      include: { department: { select: { name: true } }, _count: { select: { applications: true } } },
    });
    if (!posting) throw new NotFoundException('Job posting not found');
    return posting;
  }

  async createPosting(organizationId: string, userId: string, dto: CreateJobPostingDto) {
    return this.prisma.jobPosting.create({
      data: {
        organizationId,
        createdById: userId,
        title: dto.title,
        description: dto.description,
        requirements: dto.requirements,
        departmentId: dto.departmentId,
        salaryMin: dto.salaryMin,
        salaryMax: dto.salaryMax,
        closingDate: dto.closingDate ? new Date(dto.closingDate) : undefined,
      },
    });
  }

  async updatePosting(id: string, organizationId: string, dto: UpdateJobPostingDto) {
    await this.findOnePosting(id, organizationId);
    return this.prisma.jobPosting.update({ where: { id }, data: { ...dto } });
  }

  async closePosting(id: string, organizationId: string) {
    await this.findOnePosting(id, organizationId);
    return this.prisma.jobPosting.update({ where: { id }, data: { status: JobStatus.CLOSED } });
  }

  async findApplications(postingId: string, organizationId: string, status?: string) {
    await this.findOnePosting(postingId, organizationId);
    return this.prisma.jobApplication.findMany({
      where: { jobPostingId: postingId, ...(status ? { status: status as any } : {}) },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createApplication(postingId: string, organizationId: string, dto: CreateApplicationDto) {
    await this.findOnePosting(postingId, organizationId);
    return this.prisma.jobApplication.create({
      data: { ...dto, jobPostingId: postingId, organizationId },
    });
  }

  async updateApplicationStatus(
    id: string,
    organizationId: string,
    status: string,
    extra?: { offeredSalary?: number; interviewDate?: string; notes?: string },
  ) {
    const app = await this.prisma.jobApplication.findFirst({ where: { id, organizationId } });
    if (!app) throw new NotFoundException('Application not found');

    const updated = await this.prisma.jobApplication.update({
      where: { id },
      data: {
        status: status as any,
        ...(extra?.offeredSalary !== undefined ? { offeredSalary: extra.offeredSalary } : {}),
        ...(extra?.interviewDate ? { interviewDate: new Date(extra.interviewDate) } : {}),
        ...(extra?.notes ? { notes: extra.notes } : {}),
      },
      include: { jobPosting: { include: { department: true } } },
    });

    if (status === 'OFFERED') {
      await this.documents.generateOfferLetter(id, organizationId, {
        candidateName: updated.candidateName,
        role: updated.jobPosting.title,
        department: updated.jobPosting.department.name,
        offeredSalary: extra?.offeredSalary ? (extra.offeredSalary / 100).toLocaleString('en-IN') : 'As discussed',
      }).catch(() => {});
    }

    return updated;
  }
}
