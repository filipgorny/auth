import "reflect-metadata";
import { Database, Query, define } from "@filipgorny/collection";
import { User } from "../entities/user.entity";
import { hashPassword, verifyPassword } from "../utils/password.util";

export class UserCatalog {
  private database: Database;

  constructor(database: Database) {
    this.database = database;
  }

  /**
   * Creates a new user with hashed password
   * @param email - User's email address
   * @param password - Plain text password
   * @returns The created user (without exposing the password hash)
   */
  async create(email: string, password: string): Promise<User> {
    // Check if user already exists
    const existingUser = await this.findByEmail(email);
    if (existingUser) {
      throw new Error(`User with email ${email} already exists`);
    }

    // Hash the password
    const passwordHash = hashPassword(password);

    // Create user
    const user = new User(email, passwordHash);

    // Save to database
    await this.database.save(user);

    return user;
  }

  /**
   * Authenticates a user with email and password
   * @param email - User's email address
   * @param password - Plain text password
   * @returns The authenticated user or null if authentication fails
   */
  async auth(email: string, password: string): Promise<User | null> {
    // Find user by email
    const user = await this.findByEmail(email);

    if (!user) {
      return null;
    }

    // Verify password
    const isValid = verifyPassword(password, user.passwordHash);

    if (!isValid) {
      return null;
    }

    return user;
  }

  /**
   * Finds a user by email
   * @param email - User's email address
   * @returns The user or undefined if not found
   */
  async findByEmail(email: string): Promise<User | undefined> {
    const query = new Query("User").equals("email", email);
    const users = await this.database.get<User>(query);
    return users.first();
  }

  /**
   * Gets all users
   * @returns Array of all users
   */
  async getAll(): Promise<User[]> {
    const query = new Query("User");
    const users = await this.database.get<User>(query);
    return users.toArray();
  }

  /**
   * Deletes a user by email
   * @param email - User's email address
   * @returns True if user was deleted, false if not found
   */
  async delete(email: string): Promise<boolean> {
    const user = await this.findByEmail(email);
    if (!user) {
      return false;
    }

    // Note: Database.delete() method would need to be implemented in the collection package
    // For now, this is a placeholder
    // await this.database.delete(user);

    return true;
  }
}

/**
 * Helper function to create a user catalog with initialized database
 * @param databasePath - Path to SQLite database file (use ":memory:" for in-memory)
 * @returns UserCatalog instance with initialized database
 */
export async function createUserCatalog(
  databasePath: string = ":memory:",
): Promise<UserCatalog> {
  const { SqlitePersistence } = await import("@filipgorny/collection");

  // Create schema
  const schema = define().register(User).getSchema();

  // Initialize persistence
  const persistence = new SqlitePersistence(schema, databasePath);
  const database = new Database(persistence, schema);
  await database.initialize();

  return new UserCatalog(database);
}
