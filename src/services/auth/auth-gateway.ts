export type AuthUser = {
  uid: string;
  email: string | null;
};

export type AuthProvider = {
  observe(callback: (user: AuthUser | null) => void): () => void;
  signIn(email: string, password: string): Promise<AuthUser>;
  register(email: string, password: string): Promise<AuthUser>;
  signOut(): Promise<void>;
  sendPasswordReset(email: string): Promise<void>;
};

function requireEmail(email: string) {
  const normalized = email.trim();
  if (!normalized) throw new Error("auth/invalid-email");
  return normalized;
}

export class AuthService {
  constructor(
    private readonly provider: AuthProvider,
    private readonly timeoutMs = 15_000,
  ) {}

  observe(callback: (user: AuthUser | null) => void) {
    return this.provider.observe(callback);
  }

  async signIn(email: string, password: string) {
    return this.withTimeout(this.provider.signIn(requireEmail(email), password));
  }

  async register(email: string, password: string) {
    return this.withTimeout(this.provider.register(requireEmail(email), password));
  }

  signOut() {
    return this.provider.signOut();
  }

  async sendPasswordReset(email: string) {
    return this.withTimeout(this.provider.sendPasswordReset(requireEmail(email)));
  }

  private withTimeout<T>(operation: Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error("auth/timeout")), this.timeoutMs);
      operation.then(
        (value) => {
          window.clearTimeout(timer);
          resolve(value);
        },
        (error: unknown) => {
          window.clearTimeout(timer);
          reject(error);
        },
      );
    });
  }
}
