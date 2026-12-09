const ROLE_PERMISSIONS = {
  ADMIN: ['*'],
  CRM_SUPPORT: ['dashboard.read', 'users.read', 'support.manage', 'knowledge.overview', 'account.read'],
  CRM_ANALYST: ['analytics.read', 'knowledge.overview', 'account.read'],
  CRM_CONTENT: ['knowledge.manage', 'knowledge.overview', 'account.read'],
};

export function isAdminRole(role) {
  return Object.hasOwn(ROLE_PERMISSIONS, role);
}

export function hasAdminPermission(role, permission) {
  const permissions = ROLE_PERMISSIONS[role] || [];
  return permissions.includes('*') || permissions.includes(permission);
}

export function adminHomePath(role) {
  if (hasAdminPermission(role, 'dashboard.read')) return '/admin';
  if (hasAdminPermission(role, 'analytics.read')) return '/admin/analitica';
  if (hasAdminPermission(role, 'knowledge.manage')) return '/admin/vera';
  if (hasAdminPermission(role, 'support.manage')) return '/admin/soporte';
  return '/403';
}
