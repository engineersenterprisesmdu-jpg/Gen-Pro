/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Generates a SHA-256 hash of a password string.
 */
export async function hashPassword(password: string): Promise<string> {
  const encoded = new TextEncoder().encode(password);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Verifies a password against a stored hash.
 * Supports fallback to plaintext comparison for legacy/seeded data.
 */
export async function verifyPassword(password: string, storedHash?: string): Promise<boolean> {
  if (!storedHash) return false;
  const hash = await hashPassword(password);
  return hash === storedHash || password === storedHash;
}
