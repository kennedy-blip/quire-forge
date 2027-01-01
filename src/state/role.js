// Role helpers. Standard / Pro / Admin are local presentation roles, never authentication.
export const ROLES = {
  STANDARD: 'standard',
  PRO: 'pro',
  ADMIN: 'admin'
};

export const ROLE_LABELS = {
  standard: 'Standard',
  pro: 'Pro',
  admin: 'Admin'
};

export function roleIs(role, allowed) {
  return allowed.includes(role);
}

export function roleCan(role, capability) {
  const matrix = {
    browse: ['standard', 'pro', 'admin'],
    edit: ['standard', 'pro', 'admin'],
    export: ['standard', 'pro', 'admin'],
    'creep-shift-list': ['pro', 'admin'],
    'grain-yield-table': ['pro', 'admin'],
    'unit-converter': ['pro', 'admin'],
    inspector: ['admin'],
    'sync-config': ['admin'],
    'revision-pruning': ['admin'],
    'vault-reset': ['admin']
  };
  const allowed = matrix[capability];
  return allowed ? allowed.includes(role) : false;
}
