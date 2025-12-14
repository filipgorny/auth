import "reflect-metadata";
import { entity, property } from "@filipgorny/collection";
import { randomUUID } from "crypto";

@entity()
export class User {
  id: string = randomUUID();

  @property()
  email: string;

  @property()
  passwordHash: string;

  @property()
  createdAt: Date;

  constructor(email: string = "", passwordHash: string = "") {
    this.email = email;
    this.passwordHash = passwordHash;
    this.createdAt = new Date();
  }
}
