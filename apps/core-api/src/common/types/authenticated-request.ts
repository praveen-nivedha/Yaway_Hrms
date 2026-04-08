import { Prisma } from '@prisma/client';
import { Request } from 'express';

export type AuthenticatedUser = Prisma.UserGetPayload<{
  include: {
    employee: {
      select: {
        departmentId: true;
      };
    };
  };
}>;

export type AuthenticatedRequest = Request & {
  requestId?: string;
  user: AuthenticatedUser;
};
