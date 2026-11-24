import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { AuditService } from './audit.service';

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const VERB: Record<string, string> = { POST: 'CREATE', PUT: 'UPDATE', PATCH: 'UPDATE', DELETE: 'DELETE' };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Routes that already write a richer, hand-crafted audit row.
const ALREADY_AUDITED = [
  /^POST \/campaigns$/,
  /^POST \/contacts\/imports\/process$/,
  /^POST \/organizations$/,
  /^(PUT|PATCH) \/organizations\/current$/,
];

// Never audit these (high-volume, credentials, or machine traffic).
const SKIP = [/^\/auth\//, /^\/health/, /^\/meta\/webhook/, /^\/public\//];

/**
 * Records every successful mutating request made by an authenticated user inside a tenant.
 * Request bodies are intentionally NOT stored (they can carry tokens, passwords or PII);
 * only the route, ids and status are kept.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly audit: AuditService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    if (context.getType() !== 'http') return next.handle();
    const req = context.switchToHttp().getRequest();
    if (!MUTATING.has(req.method)) return next.handle();

    return next.handle().pipe(
      tap(() => {
        try {
          const user = req.user;
          if (!user?.id) return;

          const prefix = '/' + (process.env.API_PREFIX || 'api/v1');
          const rawPath: string = (req.originalUrl || req.url || '').split('?')[0];
          const path = rawPath.startsWith(prefix) ? rawPath.slice(prefix.length) : rawPath;
          if (SKIP.some((r) => r.test(path))) return;
          if (ALREADY_AUDITED.some((r) => r.test(`${req.method} ${path}`))) return;

          const segments = path.split('/').filter(Boolean);
          const ids = segments.filter((s) => UUID.test(s));
          const words = segments.filter((s) => !UUID.test(s));
          const resource = words[0] || 'unknown';
          const action = `${VERB[req.method]}_${words.join('_').replace(/[^a-zA-Z0-9_]/g, '').toUpperCase()}`;

          void this.audit.record({
            organizationId: req.tenant?.organizationId ?? null,
            userId: user.id,
            action,
            resource,
            resourceId: ids[0] ?? null,
            metadata: {
              method: req.method,
              path,
              statusCode: context.switchToHttp().getResponse().statusCode,
              role: req.tenant?.role,
            },
            ipAddress: req.ip,
            userAgent: req.headers?.['user-agent'],
          });
        } catch {
          // never let auditing affect the response
        }
      }),
    );
  }
}
