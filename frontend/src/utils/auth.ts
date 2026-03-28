import type { AppRole, User } from '@/types';

function decodeBase64Url(value: string): string | null {
  try {
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
    const padding = '='.repeat((4 - (base64.length % 4)) % 4);
    const binary = window.atob(base64 + padding);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export function decodeJwtPayload(token: string | null | undefined): Record<string, unknown> | null {
  if (!token) {
    return null;
  }

  const parts = token.split('.');
  if (parts.length < 2) {
    return null;
  }

  const decoded = decodeBase64Url(parts[1]);
  if (!decoded) {
    return null;
  }

  try {
    return JSON.parse(decoded) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function extractJwtRoles(token: string | null | undefined): string[] {
  const payload = decodeJwtPayload(token);
  const rawRoles = payload?.roles;

  if (Array.isArray(rawRoles)) {
    return rawRoles.filter((role): role is string => typeof role === 'string');
  }

  if (typeof rawRoles === 'string') {
    return [rawRoles];
  }

  return [];
}

export function getPrimaryRole(roles: string[]): AppRole {
  if (roles.includes('ROLE_ADMIN')) {
    return 'ADMIN';
  }
  if (roles.includes('ROLE_REVIEWER')) {
    return 'REVIEWER';
  }
  return 'USER';
}

export function hasRole(user: Pick<User, 'role' | 'roles'> | null | undefined, role: AppRole): boolean {
  if (!user) {
    return false;
  }

  if (user.role === role) {
    return true;
  }

  return (user.roles ?? []).includes(`ROLE_${role}`);
}

export function getHomeRoute(user: Pick<User, 'role' | 'roles'> | null | undefined): string {
  if (hasRole(user, 'ADMIN')) {
    return '/admin';
  }
  if (hasRole(user, 'REVIEWER')) {
    return '/review';
  }
  return '/dashboard';
}

export function mergeUserWithRoles(
  user: Omit<User, 'role' | 'roles'>,
  token: string | null | undefined
): User {
  const roles = extractJwtRoles(token);

  return {
    ...user,
    roles,
    role: getPrimaryRole(roles),
  };
}
