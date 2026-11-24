import { CanActivate, ExecutionContext, Injectable, SetMetadata, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiTokensService } from './api-tokens.service';

export const API_SCOPE_KEY = 'api_scope';
export const RequireScope = (scope: string) => SetMetadata(API_SCOPE_KEY, scope);

/** Authenticates `Authorization: Bearer doot_…` or `X-Api-Key: doot_…` and enforces the route scope. */
@Injectable()
export class ApiTokenGuard implements CanActivate {
  constructor(
    private readonly tokens: ApiTokensService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    let raw: string | undefined = req.headers['x-api-key'];
    const auth: string | undefined = req.headers.authorization;
    if (!raw && auth?.startsWith('Bearer ')) raw = auth.slice(7);

    const resolved = raw ? await this.tokens.authenticate(raw) : null;
    if (!resolved) throw new UnauthorizedException('Invalid, expired or revoked API token');

    const scope = this.reflector.getAllAndOverride<string>(API_SCOPE_KEY, [context.getHandler(), context.getClass()]);
    if (scope && !resolved.scopes.includes(scope)) {
      throw new ForbiddenException(`Token is missing the "${scope}" scope`);
    }
    req.apiToken = resolved;
    return true;
  }
}
