import type { Part135AircraftRecord, RegistryMetadata } from '../types/charter'

const DB_NAME = 'charter_quote_desk_db'
const STORE_NAME = 'faa_registry_store'
const RECORD_KEY = 'active_part135_registry'

export interface StoredRegistryPayload {
  records: Part135AircraftRecord[]
  meta: RegistryMetadata
}

function openRegistryDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)

    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME)
      }
    }

    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function saveRegistryToBrowser(
  records: Part135AircraftRecord[],
  meta: RegistryMetadata
): Promise<void> {
  const db = await openRegistryDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    store.put({ records, meta } satisfies StoredRegistryPayload, RECORD_KEY)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function loadRegistryFromBrowser(): Promise<StoredRegistryPayload | null> {
  try {
    const db = await openRegistryDb()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const store = tx.objectStore(STORE_NAME)
      const req = store.get(RECORD_KEY)
      req.onsuccess = () => {
        resolve((req.result as StoredRegistryPayload | undefined) ?? null)
      }
      req.onerror = () => reject(req.error)
    })
  } catch {
    return null
  }
}

export async function clearBrowserRegistry(): Promise<void> {
  const db = await openRegistryDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    store.delete(RECORD_KEY)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}