import { randomBytes, pbkdf2Sync } from "crypto";

/**
 * Hashes a password using PBKDF2 with a random salt
 * @param password - The plain text password to hash
 * @returns The hashed password with salt in format: salt:hash
 */
export function hashPassword(password: string): string {
  // Generate a random salt (16 bytes = 32 hex characters)
  const salt = randomBytes(16).toString("hex");

  // Hash the password using PBKDF2
  // 100,000 iterations, 64 byte key length, sha512 algorithm
  const hash = pbkdf2Sync(password, salt, 100000, 64, "sha512").toString("hex");

  // Return salt and hash separated by colon
  return `${salt}:${hash}`;
}

/**
 * Verifies a password against a stored hash
 * @param password - The plain text password to verify
 * @param storedHash - The stored hash in format: salt:hash
 * @returns True if password matches, false otherwise
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  // Extract salt and hash from stored hash
  const [salt, originalHash] = storedHash.split(":");

  if (!salt || !originalHash) {
    return false;
  }

  // Hash the provided password with the same salt
  const hash = pbkdf2Sync(password, salt, 100000, 64, "sha512").toString("hex");

  // Compare hashes
  return hash === originalHash;
}
