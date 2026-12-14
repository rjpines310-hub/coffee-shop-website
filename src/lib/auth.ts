import type { Employee, Permission, Settings } from '../types';

/** Demo-grade hashing so plain passwords never sit in storage. A real backend should use bcrypt/argon2. */
export async function hashPassword(password: string) {
  const data = new TextEncoder().encode(`brew&bite:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const can = (user: Employee | null | undefined, permission: Permission, settings: Settings) =>
  !!user && user.active && settings.rolePermissions[user.role]?.includes(permission);

/** Managers and above can authorise voids and refunds */
export const findAuthorizer = (employees: Employee[], pin: string, settings: Settings) =>
  employees.find((e) => e.active && e.pin === pin && settings.rolePermissions[e.role]?.includes('refunds'));
