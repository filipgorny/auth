import { Request } from "express";
import { Session } from "../entities/session.entity";
import { User } from "../entities/user.entity";

/**
 * RequestContext wraps the input data and provides access to HTTP request context
 * including headers, session, and user information
 */
export class RequestContext<T = any> {
  private _data: T;
  private _request: Request;
  private _session?: Session;
  private _user?: User;

  constructor(data: T, request: Request) {
    this._data = data;
    this._request = request;
  }

  /**
   * Get the wrapped input data
   */
  get data(): T {
    return this._data;
  }

  /**
   * Get the Express request object
   */
  get request(): Request {
    return this._request;
  }

  /**
   * Get HTTP headers
   */
  get headers(): Record<string, any> {
    return this._request.headers;
  }

  /**
   * Get a specific header value
   */
  getHeader(name: string): string | string[] | undefined {
    return this._request.headers[name.toLowerCase()];
  }

  /**
   * Get Authorization header
   */
  get authorization(): string | undefined {
    const auth = this.getHeader("authorization");
    return typeof auth === "string" ? auth : undefined;
  }

  /**
   * Get Bearer token from Authorization header
   */
  get token(): string | undefined {
    const auth = this.authorization;
    if (auth && auth.startsWith("Bearer ")) {
      return auth.substring(7);
    }
    return undefined;
  }

  /**
   * Set the authenticated session
   */
  setSession(session: Session): void {
    this._session = session;
  }

  /**
   * Get the authenticated session
   */
  get session(): Session | undefined {
    return this._session;
  }

  /**
   * Set the authenticated user
   */
  setUser(user: User): void {
    this._user = user;
  }

  /**
   * Get the authenticated user
   */
  get user(): User | undefined {
    return this._user;
  }

  /**
   * Check if request is authenticated
   */
  get isAuthenticated(): boolean {
    return this._session !== undefined && this._session.isActive();
  }

  /**
   * Get user ID if authenticated
   */
  get userId(): string | undefined {
    return this._user?.id;
  }

  /**
   * Get user email if authenticated
   */
  get userEmail(): string | undefined {
    return this._user?.email;
  }
}

/**
 * Create a Proxy that makes RequestContext compatible with the wrapped input class
 * This allows accessing input properties directly on the context
 */
export function createRequestContextProxy<T>(
  data: T,
  request: Request,
): RequestContext<T> & T {
  const context = new RequestContext<T>(data, request);

  return new Proxy(context, {
    get(target, prop, receiver) {
      // First try to get from RequestContext
      if (prop in target) {
        return Reflect.get(target, prop, receiver);
      }
      // Then try to get from wrapped data
      if (
        target.data &&
        typeof target.data === "object" &&
        prop in target.data
      ) {
        return Reflect.get(target.data as object, prop);
      }
      return undefined;
    },
    has(target, prop) {
      return (
        prop in target ||
        (target.data && typeof target.data === "object" && prop in target.data)
      );
    },
  }) as RequestContext<T> & T;
}
