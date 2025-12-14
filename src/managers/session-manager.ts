import "reflect-metadata";
import * as jwt from "jsonwebtoken";
import { Database, Query } from "@filipgorny/schema";
import { Inject } from "@filipgorny/di";
import { Session } from "../entities/session.entity";
import { User } from "../entities/user.entity";

export interface JwtPayload {
  userId: string;
  email: string;
  sessionId: string;
}

export interface SessionOptions {
  expiresIn?: string | number; // e.g., "7d", "24h", 3600 (seconds)
  secret?: string;
}

export class SessionManager {
  private secret: string;
  private defaultExpiresIn: string | number;

  constructor(
    @Inject("Database") private database: Database,
    @Inject("SessionOptions") options: SessionOptions = {},
  ) {
    this.secret =
      options.secret ||
      process.env.JWT_SECRET ||
      "default-secret-change-in-production";
    this.defaultExpiresIn = options.expiresIn || "7d";
  }

  /**
   * Creates a new session for a user and generates a JWT token
   * @param user - The user to create a session for
   * @param expiresIn - Optional custom expiration time
   * @returns The created session with token
   */
  async createSession(
    user: User,
    expiresIn?: string | number,
  ): Promise<Session> {
    const expires = expiresIn || this.defaultExpiresIn;

    // Create session entity first to get sessionId
    const expiresAt = this.calculateExpiresAt(expires);
    const session = new Session("", expiresAt, true);
    session.user = user;

    // Generate JWT with session info
    const payload: JwtPayload = {
      userId: user.id,
      email: user.email,
      sessionId: session.id,
    };

    const token = jwt.sign(payload, this.secret, {
      expiresIn: expires,
    } as jwt.SignOptions);

    // Update session with token
    session.token = token;

    // Save session to database
    await this.database.save(session);

    return session;
  }

  /**
   * Verifies a JWT token and returns the session if valid
   * @param token - The JWT token to verify
   * @returns The session if valid, null otherwise
   */
  async verifyToken(token: string): Promise<Session | null> {
    try {
      // Verify JWT signature and expiration
      const decoded = jwt.verify(token, this.secret) as JwtPayload;

      // Find session in database
      const query = new Query("Session")
        .equals("id", decoded.sessionId)
        .equals("isValid", true);

      const sessions = await this.database.get<Session>(query);
      const session = sessions.first();

      if (!session) {
        return null;
      }

      // Check if session is still active
      if (!session.isActive()) {
        return null;
      }

      return session;
    } catch (error) {
      // Token verification failed (invalid signature, expired, etc.)
      return null;
    }
  }

  /**
   * Invalidates a session
   * @param sessionId - The session ID to invalidate
   * @returns True if session was invalidated, false if not found
   */
  async invalidateSession(sessionId: string): Promise<boolean> {
    const query = new Query("Session").equals("id", sessionId);
    const sessions = await this.database.get<Session>(query);
    const session = sessions.first();

    if (!session) {
      return false;
    }

    session.isValid = false;
    await this.database.save(session);

    return true;
  }

  /**
   * Invalidates all sessions for a user
   * @param userId - The user ID
   * @returns Number of sessions invalidated
   */
  async invalidateUserSessions(userId: string): Promise<number> {
    const query = new Query("Session")
      .equals("User_id", userId)
      .equals("isValid", true);

    const sessions = await this.database.get<Session>(query);
    const sessionArray = sessions.toArray();

    for (const session of sessionArray) {
      session.isValid = false;
      await this.database.save(session);
    }

    return sessionArray.length;
  }

  /**
   * Gets all active sessions for a user
   * @param userId - The user ID
   * @returns Array of active sessions
   */
  async getUserSessions(userId: string): Promise<Session[]> {
    const query = new Query("Session")
      .equals("User_id", userId)
      .equals("isValid", true);

    const sessions = await this.database.get<Session>(query);
    return sessions.toArray().filter((s: Session) => !s.isExpired());
  }

  /**
   * Cleans up expired sessions from database
   * @returns Number of sessions cleaned up
   */
  async cleanupExpiredSessions(): Promise<number> {
    const query = new Query("Session");
    const sessions = await this.database.get<Session>(query);
    const sessionArray = sessions.toArray();

    let count = 0;
    for (const session of sessionArray) {
      if (session.isExpired()) {
        session.isValid = false;
        await this.database.save(session);
        count++;
      }
    }

    return count;
  }

  /**
   * Calculates expiration date from expiresIn string or number
   */
  private calculateExpiresAt(expiresIn: string | number): Date {
    const now = new Date();

    if (typeof expiresIn === "number") {
      // expiresIn is in seconds
      return new Date(now.getTime() + expiresIn * 1000);
    }

    // Parse string like "7d", "24h", "30m"
    const match = expiresIn.match(/^(\d+)([smhd])$/);
    if (!match) {
      throw new Error(`Invalid expiresIn format: ${expiresIn}`);
    }

    const [, value, unit] = match;
    const numValue = parseInt(value, 10);

    switch (unit) {
      case "s": // seconds
        return new Date(now.getTime() + numValue * 1000);
      case "m": // minutes
        return new Date(now.getTime() + numValue * 60 * 1000);
      case "h": // hours
        return new Date(now.getTime() + numValue * 60 * 60 * 1000);
      case "d": // days
        return new Date(now.getTime() + numValue * 24 * 60 * 60 * 1000);
      default:
        throw new Error(`Invalid time unit: ${unit}`);
    }
  }
}
