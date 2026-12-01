export const FINANCE_DATABASE_NAME = "finance-tracker";
export const FINANCE_DATABASE_VERSION = 1;
export const WALLET_STORE = "wallet";
export const SYNC_META_STORE = "sync-meta";
export const SNAPSHOT_STORE = "snapshots";

export function openFinanceDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(FINANCE_DATABASE_NAME, FINANCE_DATABASE_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(WALLET_STORE)) {
        database.createObjectStore(WALLET_STORE);
      }
      if (!database.objectStoreNames.contains(SYNC_META_STORE)) {
        database.createObjectStore(SYNC_META_STORE);
      }
      if (!database.objectStoreNames.contains(SNAPSHOT_STORE)) {
        database.createObjectStore(SNAPSHOT_STORE, { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("indexed-db-open-failed"));
    request.onblocked = () => reject(new Error("indexed-db-open-blocked"));
  });
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("indexed-db-request-failed"));
  });
}

function transactionComplete(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("indexed-db-transaction-failed"));
    transaction.onabort = () => reject(transaction.error ?? new Error("indexed-db-transaction-aborted"));
  });
}

export async function readStoreValue<T>(storeName: string, key: IDBValidKey): Promise<T | null> {
  const database = await openFinanceDatabase();
  try {
    const transaction = database.transaction(storeName, "readonly");
    const result = await requestResult(transaction.objectStore(storeName).get(key));
    await transactionComplete(transaction);
    return result === undefined ? null : (result as T);
  } finally {
    database.close();
  }
}

export async function writeStoreValue<T>(
  storeName: string,
  key: IDBValidKey,
  value: T,
): Promise<void> {
  const database = await openFinanceDatabase();
  try {
    const transaction = database.transaction(storeName, "readwrite");
    const completed = transactionComplete(transaction);
    transaction.objectStore(storeName).put(value, key);
    await completed;
  } finally {
    database.close();
  }
}

export async function writeStoreValues(
  entries: Array<{ storeName: string; key: IDBValidKey; value: unknown }>,
): Promise<void> {
  const database = await openFinanceDatabase();
  try {
    const storeNames = [...new Set(entries.map((entry) => entry.storeName))];
    const transaction = database.transaction(storeNames, "readwrite");
    const completed = transactionComplete(transaction);
    entries.forEach((entry) => {
      transaction.objectStore(entry.storeName).put(entry.value, entry.key);
    });
    await completed;
  } finally {
    database.close();
  }
}

export function deleteFinanceDatabase(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(FINANCE_DATABASE_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error("indexed-db-delete-failed"));
    request.onblocked = () => reject(new Error("indexed-db-delete-blocked"));
  });
}
