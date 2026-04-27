import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCycleDto } from './dto/create-cycle.dto';
import { CycleStatus, EmployeeStatus, ReviewStatus, ReviewType } from '@prisma/client';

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
        reviewType: (dto.reviewType === 'THREE_SIXTY' ? ReviewType.MANAGER : (dto.reviewType as ReviewType | undefined)) ?? ReviewType.MANAGER,
      },
    });

    const employees = await this.prisma.employee.findMany({
      where: { organizationId, status: EmployeeStatus.ACTIVE },
    });

    // Find the default reviewer: first HR_ADMIN employee in the org
    const hrEmployee = await this.prisma.employee.findFirst({
      where: {
        organizationId,
        status: EmployeeStatus.ACTIVE,
        user: { role: { in: ['HR_ADMIN', 'SUPER_ADMIN'] } },
      },
      select: { id: true },
    });

    if (employees.length > 0) {
      const reviewTypeOption = (dto as any).reviewType ?? 'MANAGER';
      const isSelf = reviewTypeOption === 'SELF' || reviewTypeOption === 'THREE_SIXTY';
      const isPeer = reviewTypeOption === 'PEER' || reviewTypeOption === 'THREE_SIXTY';

      const reviewsData: Array<{
        cycleId: string;
        organizationId: string;
        employeeId: string;
        reviewerId: string;
        reviewType: ReviewType;
      }> = [];

      employees.forEach((emp) => {
        // Manager review (always created)
        reviewsData.push({
          cycleId: cycle.id,
          organizationId,
          employeeId: emp.id,
          reviewerId: hrEmployee?.id ?? emp.id,
          reviewType: ReviewType.MANAGER,
        });

        // Self review
        if (isSelf) {
          reviewsData.push({
            cycleId: cycle.id,
            organizationId,
            employeeId: emp.id,
            reviewerId: emp.id,
            reviewType: ReviewType.SELF,
          });
        }
      });

      // Peer reviews: each employee reviews the next one (round-robin)
      if (isPeer && employees.length > 1) {
        employees.forEach((emp, idx) => {
          const peer = employees[(idx + 1) % employees.length];
          reviewsData.push({
            cycleId: cycle.id,
            organizationId,
            employeeId: peer.id,
            reviewerId: emp.id,
            reviewType: ReviewType.PEER,
          });
        });
      }

      await this.prisma.performanceReview.createMany({ data: reviewsData });
    }

    return cycle;
  }

  async assignReviewer(
    reviewId: string,
    reviewerId: string,
    organizationId: string,
  ) {
    const review = await this.prisma.performanceReview.findFirst({
      where: { id: reviewId, organizationId },
    });
    if (!review) throw new NotFoundException('Review not found');
    return this.prisma.performanceReview.update({
      where: { id: reviewId },
      data: { reviewerId },
    });
  }

  async completeCycle(id: string, organizationId: string) {
    const cycle = await this.prisma.performanceCycle.findFirst({
      where: { id, organizationId },
    });
    if (!cycle) throw new NotFoundException('Cycle not found');
    return this.prisma.performanceCycle.update({
      where: { id },
      data: { status: CycleStatus.COMPLETED },
    });
  }

  async findAllReviews(
    organizationId: string,
    cycleId?: string,
    employeeId?: string,
  ) {
    const reviews = await this.prisma.performanceReview.findMany({
      where: {
        organizationId,
        ...(cycleId ? { cycleId } : {}),
        ...(employeeId ? { employeeId } : {}),
      },
      include: { cycle: { select: { name: true, status: true } } },
      orderBy: { cycle: { startDate: 'desc' } },
    });

    if (reviews.length === 0) return reviews;

    // PerformanceReview has no Prisma relation to Employee — enrich manually
    const employeeIds = [
      ...new Set([...reviews.map((r) => r.employeeId), ...reviews.map((r) => r.reviewerId)]),
    ];
    const employees = await this.prisma.employee.findMany({
      where: { id: { in: employeeIds } },
      select: { id: true, firstName: true, lastName: true, employeeCode: true },
    });
    const empMap = new Map(employees.map((e) => [e.id, e]));

    return reviews.map((r) => ({
      ...r,
      employee: empMap.get(r.employeeId) ?? null,
      reviewer: empMap.get(r.reviewerId) ?? null,
    }));
  }

  async submitReview(
    id: string,
    organizationId: string,
    goals: any[],
    overallRating: number,
    managerComments?: string,
  ) {
    const review = await this.prisma.performanceReview.findFirst({
      where: { id, organizationId },
    });
    if (!review) throw new NotFoundException('Review not found');
    if (review.status !== ReviewStatus.DRAFT)
      throw new BadRequestException('Review already submitted');

    const cycle = await this.prisma.performanceCycle.findUnique({
      where: { id: review.cycleId },
    });
    if (cycle?.status === CycleStatus.COMPLETED) {
      throw new BadRequestException(
        'Cannot submit review for a completed cycle',
      );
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

  async acknowledgeReview(
    id: string,
    organizationId: string,
    userId: string,
    employeeComments?: string,
  ) {
    const employee = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: userId } },
      select: { id: true },
    });
    if (!employee) throw new BadRequestException('No employee profile found');
    const review = await this.prisma.performanceReview.findFirst({
      where: { id, organizationId },
    });
    if (!review) throw new NotFoundException('Review not found');
    if (review.employeeId !== employee.id)
      throw new BadRequestException('You can only acknowledge your own review');
    if (review.status !== ReviewStatus.SUBMITTED)
      throw new BadRequestException('Review not yet submitted');

    return this.prisma.performanceReview.update({
      where: { id },
      data: {
        employeeComments,
        status: ReviewStatus.ACKNOWLEDGED,
        acknowledgedAt: new Date(),
      },
    });
  }
}
