import { Camera, Images, ScanLine, Sparkles, Upload, X } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { cn } from '@/lib/cn'
import { CameraCapture } from './CameraCapture'
import { sampleBatch } from './sampleSheets'

type Photo = { id: string; url: string; name: string }

let seq = 0

export function UploadStep({ onRead }: { onRead: (count: number) => void }) {
  const [photos, setPhotos] = useState<Photo[]>([])
  const [dragging, setDragging] = useState(false)
  const [cameraOpen, setCameraOpen] = useState(false)
  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)
  const blobs = useRef(new Set<string>())

  useEffect(() => {
    const set = blobs.current
    return () => set.forEach((url) => URL.revokeObjectURL(url))
  }, [])

  function addFiles(files: Iterable<File> | null) {
    // Local previews only: nothing is uploaded.
    const added = [...(files ?? [])]
      .filter((f) => f.type.startsWith('image/'))
      .map((f) => {
        const url = URL.createObjectURL(f)
        blobs.current.add(url)
        return { id: `photo-${++seq}`, url, name: f.name }
      })
    setPhotos((p) => [...p, ...added])
  }

  function remove(photo: Photo) {
    if (blobs.current.delete(photo.url)) URL.revokeObjectURL(photo.url)
    setPhotos((p) => p.filter((x) => x.id !== photo.id))
  }

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    addFiles(e.target.files)
    e.target.value = '' // let the same file be picked again
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    addFiles(e.dataTransfer.files)
  }

  return (
    <div className="space-y-5">
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        multiple
        hidden
        onChange={onPick}
      />
      <input ref={galleryRef} type="file" accept="image/*" multiple hidden onChange={onPick} />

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
          onCapture={(file) => addFiles([file])}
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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium" aria-live="polite">
          {photos.length} {photos.length === 1 ? 'sheet' : 'sheets'} ready
        </p>
        <Button
          variant="secondary"
          size="sm"
          iconLeft={<Sparkles />}
          onClick={() =>
            setPhotos((p) => [...p.filter((x) => !x.id.startsWith('sample-')), ...sampleBatch()])
          }
        >
          Use sample batch (40 sheets)
        </Button>
      </div>

      {photos.length > 0 && (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8">
          {photos.map((p, i) => (
            <li key={p.id} className="relative">
              <img
                src={p.url}
                alt={`Sheet ${i + 1}: ${p.name}`}
                className="aspect-[3/4] w-full rounded-lg border border-line object-cover"
              />
              <IconButton
                aria-label={`Remove sheet ${i + 1}`}
                icon={<X />}
                variant="outline"
                size="sm"
                onClick={() => remove(p)}
                className="absolute top-1 right-1 rounded-full"
              />
            </li>
          ))}
        </ul>
      )}

      <div className="flex justify-end">
        <Button
          size="lg"
          iconLeft={<ScanLine />}
          disabled={photos.length === 0}
          onClick={() => onRead(photos.length)}
          className="w-full sm:w-auto"
        >
          Read sheets
        </Button>
      </div>
    </div>
  )
}
