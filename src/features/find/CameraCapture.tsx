import { Camera, CameraOff } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'

type Props = {
  onClose: () => void
  onCapture: (file: File) => void
  /** Fallback when the camera can't be used: open the normal file picker. */
  onChooseFiles: () => void
}

/**
 * Live camera preview for laptops and tablets. Each shot becomes a local File; nothing is
 * uploaded. Mount it only while open: unmounting stops the stream and resets the count.
 */
export function CameraCapture({ onClose, onCapture, onChooseFiles }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState(() =>
    'mediaDevices' in navigator ? undefined : 'This browser cannot open the camera.',
  )
  const [ready, setReady] = useState(false)
  const [taken, setTaken] = useState(0)

  useEffect(() => {
    if (!('mediaDevices' in navigator)) return // undefined on non-HTTPS origins
    let stream: MediaStream | undefined
    let cancelled = false
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop())
        stream = s
        if (videoRef.current) videoRef.current.srcObject = s
      })
      .catch((e: unknown) => {
        if (cancelled) return
        const denied = e instanceof DOMException && e.name === 'NotAllowedError'
        setError(
          denied
            ? 'Camera access was blocked. Allow it in your browser, or choose files instead.'
            : 'No camera was found on this device.',
        )
      })
    return () => {
      cancelled = true
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  function snap() {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d')?.drawImage(video, 0, 0)
    canvas.toBlob(
      (blob) => {
        if (!blob) return
        setTaken((n) => n + 1)
        onCapture(new File([blob], `camera-sheet-${Date.now()}.jpg`, { type: 'image/jpeg' }))
      },
      'image/jpeg',
      0.9,
    )
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Take photos of answer sheets"
      description="Hold one sheet flat in the frame, then capture. Repeat for each sheet."
      footer={
        error ? (
          <Button
            onClick={() => {
              onClose()
              onChooseFiles()
            }}
          >
            Choose files instead
          </Button>
        ) : (
          <>
            <Button variant="outline" onClick={onClose}>
              Done{taken > 0 && ` (${taken} taken)`}
            </Button>
            <Button iconLeft={<Camera />} disabled={!ready} onClick={snap}>
              Capture
            </Button>
          </>
        )
      }
    >
      {error ? (
        <div role="alert" className="flex flex-col items-center gap-3 py-8 text-center">
          <CameraOff aria-hidden="true" className="size-8 text-muted-600" />
          <p className="text-sm text-muted-700">{error}</p>
        </div>
      ) : (
        <div className="space-y-2">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            onLoadedMetadata={() => setReady(true)}
            aria-label="Camera preview"
            className="aspect-[3/4] w-full rounded-lg bg-ink object-cover sm:aspect-[4/3]"
          />
          <p className="text-sm text-muted-600" aria-live="polite">
            {ready ? `${taken} ${taken === 1 ? 'sheet' : 'sheets'} captured` : 'Starting camera…'}
          </p>
        </div>
      )}
    </Modal>
  )
}
