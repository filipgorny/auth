# @filipgorny/auth

Authentication and user management package with password hashing built on top of `@filipgorny/collection`.

## Features

- User entity with email and secure password storage
- Password hashing using PBKDF2 with random salts
- UserCatalog for managing users with database persistence
- Authentication with `auth(email, password)` method
- User creation with `create(email, password)` method
- Built on `@filipgorny/collection` for robust data persistence

## Installation

```bash
pnpm add @filipgorny/auth
```

## Usage

### Basic Example

```typescript
import { createUserCatalog } from "@filipgorny/auth";

async function main() {
  // Create an in-memory user catalog
  const userCatalog = await createUserCatalog(":memory:");

  // Create a new user
  const user = await userCatalog.create(
    "john@example.com",
    "securePassword123",
  );
  console.log("User created:", user.email);

  // Authenticate user
  const authenticatedUser = await userCatalog.auth(
    "john@example.com",
    "securePassword123",
  );

  if (authenticatedUser) {
    console.log("Authentication successful!", authenticatedUser.email);
  } else {
    console.log("Authentication failed!");
  }

  // Try with wrong password
  const failedAuth = await userCatalog.auth(
    "john@example.com",
    "wrongPassword",
  );
  console.log("Failed auth:", failedAuth); // null
}

main();
```

### Using with SQLite Database

```typescript
import { createUserCatalog } from "@filipgorny/auth";

async function main() {
  // Create a user catalog with persistent SQLite database
  const userCatalog = await createUserCatalog("./users.db");

  // Create users
  await userCatalog.create("alice@example.com", "password123");
  await userCatalog.create("bob@example.com", "password456");

  // Get all users
  const allUsers = await userCatalog.getAll();
  console.log(
    "All users:",
    allUsers.map((u) => u.email),
  );

  // Find user by email
  const alice = await userCatalog.findByEmail("alice@example.com");
  console.log("Found user:", alice?.email);
}

main();
```

### Advanced Usage with Custom Database

```typescript
import {
  User,
  UserCatalog,
  hashPassword,
  verifyPassword,
} from "@filipgorny/auth";
import { Database, SqlitePersistence, define } from "@filipgorny/collection";

async function main() {
  // Create schema
  const schema = define().register(User).getSchema();

  // Initialize persistence with custom configuration
  const persistence = new SqlitePersistence(schema, "./custom-users.db");
  const database = new Database(persistence, schema);
  await database.initialize();

  // Create user catalog with custom database
  const userCatalog = new UserCatalog(database);

  // Use the catalog
  await userCatalog.create("user@example.com", "password");

  // Authenticate
  const authenticated = await userCatalog.auth("user@example.com", "password");
  console.log("Authenticated:", authenticated?.email);

  // Close database when done
  await database.close();
}

main();
```

### Password Utilities

You can also use the password hashing utilities directly:

```typescript
import { hashPassword, verifyPassword } from "@filipgorny/auth";

// Hash a password
const passwordHash = hashPassword("mySecurePassword");
console.log("Hash:", passwordHash); // salt:hash

// Verify a password
const isValid = verifyPassword("mySecurePassword", passwordHash);
console.log("Valid:", isValid); // true

const isInvalid = verifyPassword("wrongPassword", passwordHash);
console.log("Invalid:", isInvalid); // false
```

## API Reference

### `createUserCatalog(databasePath?: string): Promise<UserCatalog>`

Creates a UserCatalog with an initialized database.

- `databasePath` - Path to SQLite database (default: `:memory:`)
- Returns: Promise that resolves to a UserCatalog instance

### `UserCatalog`

#### Methods

- `create(email: string, password: string): Promise<User>`
  - Creates a new user with hashed password
  - Throws error if user already exists
  - Returns the created user

- `auth(email: string, password: string): Promise<User | null>`
  - Authenticates a user with email and password
  - Returns the user if authentication succeeds, null otherwise

- `findByEmail(email: string): Promise<User | undefined>`
  - Finds a user by email address
  - Returns the user or undefined if not found

- `getAll(): Promise<User[]>`
  - Gets all users
  - Returns array of all users

- `delete(email: string): Promise<boolean>`
  - Deletes a user by email
  - Returns true if deleted, false if not found

### Password Utilities

- `hashPassword(password: string): string`
  - Hashes a password using PBKDF2 with random salt
  - Returns hash in format: `salt:hash`

- `verifyPassword(password: string, storedHash: string): boolean`
  - Verifies a password against a stored hash
  - Returns true if password matches, false otherwise

## Session Management

### Creating Sessions with JWT

```typescript
import {
  createUserCatalog,
  SessionManager,
  Session,
  User,
} from "@filipgorny/auth";
import { Database, SqlitePersistence, define } from "@filipgorny/collection";

async function main() {
  // Create user catalog
  const userCatalog = await createUserCatalog(":memory:");

  // Create a user
  const user = await userCatalog.create("user@example.com", "password123");

  // Create schema with User and Session entities
  const schema = define().register(User).register(Session).getSchema();

  const persistence = new SqlitePersistence(schema, ":memory:");
  const database = new Database(persistence, schema);
  await database.initialize();

  // Create session manager
  const sessionManager = new SessionManager(database, {
    secret: "your-secret-key",
    expiresIn: "7d", // 7 days
  });

  // Create a session for the user
  const session = await sessionManager.createSession(user);
  console.log("Token:", session.token);

  // Verify a token
  const verifiedSession = await sessionManager.verifyToken(session.token);
  console.log("Session valid:", verifiedSession?.isActive());

  // Invalidate session
  await sessionManager.invalidateSession(session.id);
}

main();
```

### Using with @filipgorny/service-api

The `@isAuth` decorator integrates seamlessly with `@filipgorny/service-api`:

```typescript
import { Api, MethodType } from "@filipgorny/service-api";
import { isAuth, RequestContext, SessionManager } from "@filipgorny/auth";
import { ExpressStrategy } from "@filipgorny/service-api/strategies/express-strategy";

// Input class with authentication
class GetUserProfileInput {
  userId?: string;
}

// Mark the input class as requiring authentication
@isAuth
class AuthenticatedInput extends GetUserProfileInput {}

class UserService {
  // This method requires authentication
  async getUserProfile(
    input: RequestContext<AuthenticatedInput> & AuthenticatedInput,
  ) {
    // Access authenticated user
    const userId = input.userId || input.user?.id;
    const userEmail = input.userEmail;

    return {
      userId,
      email: userEmail,
      message: "Profile retrieved successfully",
    };
  }
}

// Set up API with authentication
async function startServer() {
  const api = new Api("user-service", "1.0.0");
  const userService = new UserService();

  api.method(
    "getUserProfile",
    MethodType.GET,
    userService.getUserProfile.bind(userService),
    AuthenticatedInput,
  );

  const strategy = new ExpressStrategy(3000);

  // Configure session manager
  const sessionManager = new SessionManager(database, {
    secret: process.env.JWT_SECRET,
    expiresIn: "7d",
  });

  strategy.setSessionManager(sessionManager);
  api.useStrategy(strategy);
  api.run();
}

startServer();
```

### RequestContext API

When using authentication with service-api, your method receives a `RequestContext` wrapper that provides:

```typescript
interface RequestContext<T> {
  // Input data
  data: T;

  // HTTP request
  request: Request;
  headers: Record<string, any>;
  getHeader(name: string): string | string[] | undefined;

  // Authentication
  authorization: string | undefined;
  token: string | undefined;
  session: Session | undefined;
  user: User | undefined;
  isAuthenticated: boolean;
  userId: string | undefined;
  userEmail: string | undefined;

  // Setters (managed by framework)
  setSession(session: Session): void;
  setUser(user: User): void;
}
```

The RequestContext is also a Proxy that allows you to access input properties directly:

```typescript
async method(input: RequestContext<MyInput> & MyInput) {
  // Access input properties directly
  const value = input.someProperty;

  // Or access via data
  const value2 = input.data.someProperty;

  // Access auth context
  const userId = input.userId;
  const email = input.userEmail;
}
```

## API Reference (Sessions)

### `SessionManager`

#### Constructor

```typescript
new SessionManager(database: Database, options?: SessionOptions)
```

Options:

- `secret` - JWT secret key (default: `process.env.JWT_SECRET` or fallback)
- `expiresIn` - Token expiration (default: `"7d"`)

#### Methods

- `createSession(user: User, expiresIn?: string | number): Promise<Session>`
  - Creates a new session with JWT token
- `verifyToken(token: string): Promise<Session | null>`
  - Verifies JWT and returns session if valid
- `invalidateSession(sessionId: string): Promise<boolean>`
  - Invalidates a specific session
- `invalidateUserSessions(userId: string): Promise<number>`
  - Invalidates all sessions for a user
- `getUserSessions(userId: string): Promise<Session[]>`
  - Gets all active sessions for a user
- `cleanupExpiredSessions(): Promise<number>`
  - Removes expired sessions from database

### `@isAuth` Decorator

Marks an input class as requiring authentication:

```typescript
@isAuth
class MyAuthenticatedInput {
  // ... properties
}
```

Can also be used as a method decorator (class decorator is recommended for service-api integration).

## Security

- Passwords are hashed using PBKDF2 (100,000 iterations)
- Random 16-byte salt for each password
- SHA-512 hashing algorithm
- 64-byte derived key length
- Password hashes are stored in format: `salt:hash`
- JWT tokens for session management
- Configurable token expiration
- Session invalidation support

## License

MIT
