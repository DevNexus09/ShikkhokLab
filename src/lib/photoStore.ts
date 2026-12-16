/** Photos waiting to upload, kept in the browser so a lost connection or a closed tab loses none. */

export interface StoredPhoto {
  id: string
  testId: string
  name: string
  blob: Blob
}

const DATABASE = 'shikkhok-lab'
const STORE = 'photos'

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DATABASE, 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE, { keyPath: 'id' }).createIndex('testId', 'testId')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('The browser storage could not be opened.'))
  })
}

async function run<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const req = action(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(req.result)
      tx.onerror = tx.onabort = () =>
        reject(tx.error ?? new Error('The browser storage is not available.'))
    })
  } finally {
    db.close()
  }
}

export const savePhoto = (photo: StoredPhoto): Promise<unknown> =>
  run('readwrite', (store) => store.put(photo))
export const forgetPhoto = (id: string): Promise<unknown> =>
  run('readwrite', (store) => store.delete(id))
export const savedPhotos = (testId: string): Promise<StoredPhoto[]> =>
  run('readonly', (store) => store.index('testId').getAll(testId) as IDBRequest<StoredPhoto[]>)
/** On sign-out: the next person at a shared computer must not find them. */
export const forgetAllPhotos = (): Promise<unknown> => run('readwrite', (store) => store.clear())
