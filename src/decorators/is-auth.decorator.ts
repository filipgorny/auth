import "reflect-metadata";

// Metadata key for storing authentication requirement
const IS_AUTH_KEY = Symbol("isAuth");

/**
 * Decorator to mark a method/class as requiring authentication
 * @param target - The target class or method
 * @param propertyKey - The method name (if decorating a method)
 */
export function isAuth(target: any, propertyKey?: string | symbol): void {
  if (propertyKey) {
    // Method decorator
    Reflect.defineMetadata(IS_AUTH_KEY, true, target, propertyKey);
  } else {
    // Class decorator
    Reflect.defineMetadata(IS_AUTH_KEY, true, target);
  }
}

/**
 * Check if a method/class requires authentication
 * @param target - The target class
 * @param propertyKey - The method name (optional)
 * @returns True if authentication is required
 */
export function isAuthRequired(
  target: any,
  propertyKey?: string | symbol,
): boolean {
  if (propertyKey) {
    // Check method first
    const methodAuth = Reflect.getMetadata(IS_AUTH_KEY, target, propertyKey);
    if (methodAuth !== undefined) {
      return methodAuth;
    }
  }

  // Check class
  const classAuth = Reflect.getMetadata(IS_AUTH_KEY, target);
  return classAuth === true;
}
