import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCycleDto } from './dto/create-cycle.dto';
import { CycleStatus, EmployeeStatus, ReviewStatus } from '@prisma/client';

@Injectable()
export class PerformanceService {
  constructor(private prisma: PrismaService) {}

  async findAllCycles(organizationId: string) {
    return this.prisma.performanceCycle.findMany({
      where: { organizationId },
      include: { _count: { select: { reviews: true } } },
      orderBy: { startDate: 'desc' },
    });
  }

  async createCycle(organizationId: string, dto: CreateCycleDto) {
    const cycle = await this.prisma.performanceCycle.create({
      data: {
        organizationId,
        name: dto.name,
        startDate: new Date(dto.startDate),
        endDate: new Date(dto.endDate),
      },
    });

    const employees = await this.prisma.employee.findMany({
      where: { organizationId, status: EmployeeStatus.ACTIVE },
    });

    if (employees.length > 0) {
      await this.prisma.performanceReview.createMany({
        data: employees.map((emp) => ({
          cycleId: cycle.id,
          organizationId,
          employeeId: emp.id,
          reviewerId: emp.id, // self-assigned default; can be updated
        })),
      });
    }

    return cycle;
  }

  async completeCycle(id: string, organizationId: string) {
    const cycle = await this.prisma.performanceCycle.findFirst({ where: { id, organizationId } });
    if (!cycle) throw new NotFoundException('Cycle not found');
    return this.prisma.performanceCycle.update({ where: { id }, data: { status: CycleStatus.COMPLETED } });
  }

  async findAllReviews(organizationId: string, cycleId?: string, employeeId?: string) {
    return this.prisma.performanceReview.findMany({
      where: {
        organizationId,
        ...(cycleId ? { cycleId } : {}),
        ...(employeeId ? { employeeId } : {}),
      },
      include: { cycle: { select: { name: true, status: true } } },
      orderBy: { cycle: { startDate: 'desc' } },
    });
  }

  async submitReview(
    id: string,
    organizationId: string,
    goals: any[],
    overallRating: number,
    managerComments?: string,
  ) {
    const review = await this.prisma.performanceReview.findFirst({ where: { id, organizationId } });
    if (!review) throw new NotFoundException('Review not found');
    if (review.status !== ReviewStatus.DRAFT) throw new BadRequestException('Review already submitted');

    const cycle = await this.prisma.performanceCycle.findUnique({ where: { id: review.cycleId } });
    if (cycle?.status === CycleStatus.COMPLETED) {
      throw new BadRequestException('Cannot submit review for a completed cycle');
    }

    return this.prisma.performanceReview.update({
      where: { id },
      data: {
        goals,
        overallRating,
        managerComments,
        status: ReviewStatus.SUBMITTED,
        submittedAt: new Date(),
      },
    });
  }

  async acknowledgeReview(id: string, organizationId: string, reviewEmployeeId: string, employeeComments?: string) {
    const review = await this.prisma.performanceReview.findFirst({ where: { id, organizationId } });
    if (!review) throw new NotFoundException('Review not found');
    if (review.employeeId !== reviewEmployeeId) throw new BadRequestException('You can only acknowledge your own review');
    if (review.status !== ReviewStatus.SUBMITTED) throw new BadRequestException('Review not yet submitted');

    return this.prisma.performanceReview.update({
      where: { id },
      data: { employeeComments, status: ReviewStatus.ACKNOWLEDGED, acknowledgedAt: new Date() },
    });
  }
}
