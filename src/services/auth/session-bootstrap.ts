type Unsubscribe = () => void;

export class AuthSessionBootstrap {
  private readonly initialization: Promise<void>;

  constructor(
    initialize: () => Promise<void>,
    private readonly onInitializationError: (error: unknown) => void = () => undefined,
  ) {
    this.initialization = Promise.resolve()
      .then(initialize)
      .catch((error: unknown) => {
        this.reportError(error);
      });
  }

  ready() {
    return this.initialization;
  }

  run<T>(operation: () => Promise<T>): Promise<T> {
    return this.initialization.then(operation);
  }

  subscribe(register: () => Unsubscribe): Unsubscribe {
    let cancelled = false;
    let unsubscribe: Unsubscribe | null = null;

    void this.initialization
      .then(() => {
        if (cancelled) return;
        const registeredUnsubscribe = register();
        if (cancelled) {
          registeredUnsubscribe();
          return;
        }
        unsubscribe = registeredUnsubscribe;
      })
      .catch((error: unknown) => this.reportError(error));

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }

  private reportError(error: unknown) {
    try {
      this.onInitializationError(error);
    } catch {
      // 错误报告本身不能中断认证恢复流程。
    }
  }
}
