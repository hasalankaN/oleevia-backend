/** Privilege keys used with @RequirePrivileges(...). Role "Admin" implicitly has all. */
export const ADMIN_PRIVILEGES = [
  'dashboard',
  'categories',
  'products',
  'stock',
  'orders',
  'stories',
  'app_management',
  'customers',
  'newsletter',
] as const;
export type AdminPrivilege = (typeof ADMIN_PRIVILEGES)[number];
