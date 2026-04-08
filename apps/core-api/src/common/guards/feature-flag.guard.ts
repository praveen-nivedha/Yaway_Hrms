import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FEATURE_KEY } from '../decorators/feature.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedRequest } from '../types/authenticated-request';

@Injectable()
export class FeatureFlagGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const feature = this.reflector.getAllAndOverride<string>(FEATURE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!feature) return true;

    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!user?.organizationId) return true;

    const org = await this.prisma.organization.findUnique({
      where: { id: user.organizationId },
      select: { featureFlags: true },
    });

    const flags = (org?.featureFlags as Record<string, boolean>) ?? {};
    if (flags[feature] === false) {
      throw new ForbiddenException(
        `Feature '${feature}' is not enabled for your organization`,
      );
    }
    return true;
  }
}
