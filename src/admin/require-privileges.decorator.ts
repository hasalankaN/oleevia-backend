import { SetMetadata } from '@nestjs/common';

export const REQUIRE_PRIVILEGES_KEY = 'require_privileges';

export const RequirePrivileges = (...privileges: string[]) =>
  SetMetadata(REQUIRE_PRIVILEGES_KEY, privileges);
