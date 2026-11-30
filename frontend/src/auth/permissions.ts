export interface CurrentUserPermissions {
  user: { id: number; username: string; email: string; name: string };
  roles: string[];
  permissions: string[];
}

/** UI convenience only; the API must enforce the same permission independently. */
export const hasPermission = (
  grantedPermissions: readonly string[],
  requiredPermission: string,
): boolean => grantedPermissions.includes(requiredPermission);

export const hasAnyPermission = (
  grantedPermissions: readonly string[],
  requiredPermissions: readonly string[],
): boolean => requiredPermissions.some(permission => grantedPermissions.includes(permission));
