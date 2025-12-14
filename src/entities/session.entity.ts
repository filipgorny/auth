import "reflect-metadata";
import { entity, property, parent, PropertyType } from "@filipgorny/collection";
import { randomUUID } from "crypto";
import { User } from "./user.entity";

@entity()
export class Session {
  id: string = randomUUID();

  @property()
  token: string;

  @parent()
  user?: User;

  @property(PropertyType.DATE)
  createdAt: Date;

  @property(PropertyType.DATE)
  expiresAt: Date;

  @property()
  isValid: boolean;

  constructor(
    token: string = "",
    expiresAt: Date = new Date(),
    isValid: boolean = true,
  ) {
    this.token = token;
    this.createdAt = new Date();
    this.expiresAt = expiresAt;
    this.isValid = isValid;
  }

  /**
   * Check if session is expired
   */
  isExpired(): boolean {
    return new Date() > this.expiresAt;
  }

  /**
   * Check if session is active (valid and not expired)
   */
  isActive(): boolean {
    return this.isValid && !this.isExpired();
  }
}
