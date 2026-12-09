export const ADMIN_ROLE_DEFINITIONS = {
  ADMIN: {
    label: 'Administrador',
    description: 'Acceso completo a las operaciones del CRM.',
    permissions: ['dashboard.read', 'users.read', 'users.manage', 'team.manage', 'analytics.read', 'support.manage', 'security.read', 'audit.read', 'knowledge.overview', 'knowledge.manage', 'account.read'],
  },
  CRM_SUPPORT: {
    label: 'Soporte',
    description: 'Atiende casos y consulta perfiles básicos de personas.',
    permissions: ['dashboard.read', 'users.read', 'support.manage', 'knowledge.overview', 'account.read'],
  },
  CRM_ANALYST: {
    label: 'Analítica',
    description: 'Consulta métricas agregadas del producto y de Vera.',
    permissions: ['analytics.read', 'knowledge.overview', 'account.read'],
  },
  CRM_CONTENT: {
    label: 'Contenido',
    description: 'Administra documentos y conocimiento de Vera.',
    permissions: ['knowledge.manage', 'knowledge.overview', 'account.read'],
  },
};

export function isAdminRole(roleName) {
  return Object.hasOwn(ADMIN_ROLE_DEFINITIONS, roleName);
}

export function hasAdminPermission(roleName, permission) {
  const permissions = ADMIN_ROLE_DEFINITIONS[roleName]?.permissions || [];
  return permissions.includes(permission);
}
