import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { REQUIRE_PRIVILEGES_KEY } from './require-privileges.decorator';

/**
 * RBAC:
 *  - Admin  : everything
 *  - Editor : any route whose privilege is in their `privileges`
 *  - Viewer : same, but read-only (GET/HEAD only)
 */
@Injectable()
export class PrivilegeGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(REQUIRE_PRIVILEGES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const req = context.switchToHttp().getRequest();
    const admin = req.admin;
    if (!admin) throw new ForbiddenException('No admin context');

    if (admin.role === 'Admin') return true;

    if (admin.role === 'Viewer' && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      throw new ForbiddenException('Viewers have read-only access');
    }

    if (!required || required.length === 0) return true;

    const has = required.some((p) => (admin.privileges ?? []).includes(p));
    if (!has) throw new ForbiddenException('Insufficient privileges');
    return true;
  }
}
