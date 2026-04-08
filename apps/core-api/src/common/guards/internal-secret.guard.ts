import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';

@Injectable()
export class InternalSecretGuard implements CanActivate {
  constructor(private config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const providedSecret = request.headers['x-internal-secret'];
    const expectedSecret = this.config.get<string>('INTERNAL_SECRET');

    if (
      !expectedSecret ||
      typeof providedSecret !== 'string' ||
      providedSecret !== expectedSecret
    ) {
      throw new ForbiddenException('Invalid internal secret');
    }

    return true;
  }
}
