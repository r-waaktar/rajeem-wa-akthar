import type { AppDatabase } from "@/types/database";

const IDB_NAME = "rajeem_wa_akthar_idb";
const IDB_VERSION = 1;
const STATE_STORE = "app_state";
const BACKUPS_STORE = "backups";
export const AUTO_BACKUP_INTERVAL_KEY = "rajeem_auto_backup_interval_mins_v1";

export interface BrowserBackupSnapshot {
  id: string;
  createdAt: string;
  label: string;
  customersCount: number;
  subscriptionsCount: number;
  data: AppDatabase;
}

function openBackupDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STATE_STORE)) {
        db.createObjectStore(STATE_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(BACKUPS_STORE)) {
        db.createObjectStore(BACKUPS_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function idbSaveAppState(data: AppDatabase): Promise<void> {
  try {
    const db = await openBackupDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STATE_STORE, "readwrite");
      tx.objectStore(STATE_STORE).put({ id: "main", data, updatedAt: data.lastUpdatedAt });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore IDB errors
  }
}

export async function idbLoadAppState(): Promise<AppDatabase | null> {
  try {
    const db = await openBackupDb();
    const res = await new Promise<AppDatabase | null>((resolve, reject) => {
      const tx = db.transaction(STATE_STORE, "readonly");
      const req = tx.objectStore(STATE_STORE).get("main");
      req.onsuccess = () => {
        const val = req.result as { data?: AppDatabase } | undefined;
        resolve(val?.data ?? null);
      };
      req.onerror = () => reject(req.error);
    });
    db.close();
    return res;
  } catch {
    return null;
  }
}

export async function idbCreateBackupSnapshot(
  data: AppDatabase,
  label = "تلقائي"
): Promise<BrowserBackupSnapshot | null> {
  try {
    const db = await openBackupDb();
    const snap: BrowserBackupSnapshot = {
      id: `idb-${Date.now()}`,
      createdAt: new Date().toISOString(),
      label,
      customersCount: data.customers.length,
      subscriptionsCount: data.subscriptions.length,
      data,
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(BACKUPS_STORE, "readwrite");
      const store = tx.objectStore(BACKUPS_STORE);
      store.put(snap);
      const getAllReq = store.getAllKeys();
      getAllReq.onsuccess = () => {
        const keys = (getAllReq.result as string[]).sort();
        if (keys.length > 30) {
          for (const oldKey of keys.slice(0, keys.length - 30)) {
            store.delete(oldKey);
          }
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return snap;
  } catch {
    return null;
  }
}

export async function idbListBackupSnapshots(): Promise<BrowserBackupSnapshot[]> {
  try {
    const db = await openBackupDb();
    const list = await new Promise<BrowserBackupSnapshot[]>((resolve, reject) => {
      const tx = db.transaction(BACKUPS_STORE, "readonly");
      const req = tx.objectStore(BACKUPS_STORE).getAll();
      req.onsuccess = () => resolve((req.result as BrowserBackupSnapshot[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  } catch {
    return [];
  }
}
