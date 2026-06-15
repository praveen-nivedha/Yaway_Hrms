import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { PrismaService } from '../../prisma/prisma.service';

const AUDITED_PATHS = ['/employees', '/leave/requests', '/payroll', '/expenses', '/recruitment'];
const WRITE_METHODS = ['POST', 'PATCH', 'PUT', 'DELETE'];

@Injectable()
export class AuditLogInterceptor implements NestInterceptor {
  constructor(private prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest();
    const method: string = req.method;
    const url: string = req.url ?? '';

    const shouldAudit =
      WRITE_METHODS.includes(method) &&
      AUDITED_PATHS.some((p) => url.includes(p)) &&
      !!req.user?.organizationId;

    if (!shouldAudit) {
      return next.handle();
    }

    const action =
      method === 'POST' ? 'CREATE' : method === 'DELETE' ? 'DELETE' : 'UPDATE';

    const segments = url.replace(/^\/api\//, '').split('/');
    const entityRaw = segments[0] ?? 'unknown';
    const entity = entityRaw.charAt(0).toUpperCase() + entityRaw.slice(1);
    const entityId = segments[1] ?? 'new';

    return next.handle().pipe(
      tap(() => {
        (async () => {
          const rawBody = req.body && Object.keys(req.body).length > 0 ? { ...req.body } : undefined;
          const changes = rawBody ? await this.resolveChanges(rawBody) : undefined;

          await this.prisma.auditLog.create({
            data: {
              organizationId: req.user.organizationId,
              userId: req.user.id,
              action,
              entity,
              entityId,
              changes,
              ip: req.ip ?? req.headers?.['x-forwarded-for'] ?? null,
            },
          });
        })().catch(() => {});
      }),
    );
  }

  private async resolveChanges(body: Record<string, any>): Promise<Record<string, any>> {
    const resolved = { ...body };

    if (resolved.departmentId) {
      const dept = await this.prisma.department.findUnique({
        where: { id: resolved.departmentId },
        select: { name: true },
      }).catch(() => null);
      if (dept) {
        resolved.department = dept.name;
        delete resolved.departmentId;
      }
    }

    if (resolved.managerId) {
      const mgr = await this.prisma.employee.findUnique({
        where: { id: resolved.managerId },
        select: { firstName: true, lastName: true },
      }).catch(() => null);
      if (mgr) {
        resolved.manager = `${mgr.firstName} ${mgr.lastName}`;
        delete resolved.managerId;
      }
    }

    // Strip binary/large fields that don't belong in audit logs
    delete resolved.faceImage;
    delete resolved.password;

    return resolved;
  }
}
