import { useEffect, useState, useSyncExternalStore } from 'react'
import { compressPhoto } from '@/lib/compressPhoto'
import { uploadPhoto } from '@/services/api'
import { ApiError } from '@/services/http'
import { UploadQueue } from './uploadQueue'

/** No connection (status 0) or trouble on the server's side: the same photo may work in a moment. */
const isTemporary = (e: unknown) =>
  !navigator.onLine || (e instanceof ApiError && (e.status === 0 || e.status >= 500))

/** The photos of one test: kept in the browser until sent, and sent again after going offline. */
export function useUploadQueue(testId: string) {
  const [queue] = useState(
    () =>
      new UploadQueue(testId, {
        prepare: compressPhoto,
        send: (photo) => uploadPhoto(testId, photo),
        isTemporary,
      }),
  )
  const photos = useSyncExternalStore(queue.subscribe, queue.snapshot)

  useEffect(() => {
    void queue.resume()
    window.addEventListener('online', queue.retryNow)
    return () => {
      window.removeEventListener('online', queue.retryNow)
      queue.close()
    }
  }, [queue])

  return { queue, photos }
}
