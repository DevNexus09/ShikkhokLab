import { Camera, Images, Upload } from 'lucide-react'
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import { CameraCapture } from './CameraCapture'

/** Three ways to add photos: drag and drop, the file picker, and the camera. */
export function PhotoPicker({ onFiles }: { onFiles: (files: File[]) => void }) {
  const [dragging, setDragging] = useState(false)
  const [cameraOpen, setCameraOpen] = useState(false)
  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)

  const add = (files: FileList | null) =>
    onFiles([...(files ?? [])].filter((f) => f.type.startsWith('image/')))
  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    add(e.target.files)
    e.target.value = '' // let the same file be picked again
  }
  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    add(e.dataTransfer.files)
  }

  return (
    <>
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        multiple
        hidden
        onChange={onPick}
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        data-testid="photos"
        onChange={onPick}
      />

      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          'hidden flex-col items-center gap-3 rounded-xl border-2 border-dashed p-10 text-center transition-colors md:flex',
          dragging ? 'border-primary-600 bg-primary-50' : 'border-line-strong bg-white',
        )}
      >
        <Upload aria-hidden="true" className="size-8 text-primary-700" />
        <p className="font-semibold">Drag answer-sheet photos here</p>
        <p className="text-sm text-muted-600">JPG or PNG, as many as you like</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button
            variant="outline"
            iconLeft={<Images />}
            onClick={() => galleryRef.current?.click()}
          >
            Choose files
          </Button>
          <Button variant="outline" iconLeft={<Camera />} onClick={() => setCameraOpen(true)}>
            Take photo
          </Button>
        </div>
      </div>

      {cameraOpen && (
        <CameraCapture
          onClose={() => setCameraOpen(false)}
          onCapture={(file) => onFiles([file])}
          onChooseFiles={() => galleryRef.current?.click()}
        />
      )}

      <div className="grid gap-3 sm:grid-cols-2 md:hidden">
        <Button size="lg" iconLeft={<Camera />} onClick={() => cameraRef.current?.click()}>
          Take photo
        </Button>
        <Button
          size="lg"
          variant="outline"
          iconLeft={<Images />}
          onClick={() => galleryRef.current?.click()}
        >
          Choose from gallery
        </Button>
      </div>
    </>
  )
}
