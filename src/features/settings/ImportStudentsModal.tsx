import { useState, type ChangeEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/context/useToast'
import { FormError } from '@/features/login/FormError'
import { useSubmit } from '@/features/login/useSubmit'
import { cn } from '@/lib/cn'
import { importStudents } from '@/services/api'
import type { ClassSection, ImportRow } from '@/types'

type ImportStudentsModalProps = {
  section: ClassSection
  onClose: () => void
  onSaved: () => void
}

const RESULT: Record<ImportRow['status'], string> = {
  new: 'New student',
  update: 'Name updated',
  error: '',
}

/** Pick a CSV, see what each row will do, then save. Nothing is saved while any row is wrong. */
export function ImportStudentsModal({ section, onClose, onSaved }: ImportStudentsModalProps) {
  const { toast } = useToast()
  const [csv, setCsv] = useState('')
  const [rows, setRows] = useState<ImportRow[]>()
  const { busy, error, run } = useSubmit()
  const bad = rows?.filter((r) => r.status === 'error').length ?? 0

  function onPick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    setRows(undefined)
    if (!file) return
    void run(async () => {
      const text = await file.text()
      setCsv(text)
      setRows((await importStudents(section.id, text, false)).rows)
    })
  }

  const save = () =>
    run(async () => {
      const result = await importStudents(section.id, csv, true)
      if (!result.saved) return setRows(result.rows)
      toast({ title: `${result.rows.length} students saved`, tone: 'success' })
      onSaved()
      onClose()
    })

  return (
    <Modal
      open
      onClose={onClose}
      title={`Import names for ${section.name}`}
      description="Students keep their roll number, so earlier results stay with them. Nobody is removed."
      footer={
        <Button
          disabled={!rows || bad > 0}
          loading={busy}
          onClick={() => void save()}
          className="w-full sm:w-auto"
        >
          {rows && !bad ? `Save ${rows.length} students` : 'Save'}
        </Button>
      }
    >
      <div className="space-y-5">
        <Input
          label="CSV file"
          type="file"
          accept=".csv,text/csv"
          hint="The first row must be: roll, name, name_bn. The Bangla name is optional. In Excel, save as CSV UTF-8."
          onChange={onPick}
          className="py-2"
        />
        <FormError>{error}</FormError>
        {rows && (
          <>
            <p role="status" className="font-medium">
              {bad
                ? `${bad} of ${rows.length} rows need fixing. Correct the file and choose it again.`
                : `${rows.length} rows look good. Check them, then save.`}
            </p>
            <div
              role="region"
              aria-label="Preview"
              tabIndex={0}
              className="max-h-72 overflow-auto rounded-lg border border-line"
            >
              <table className="w-full text-left text-sm">
                <thead className="bg-muted-50">
                  <tr>
                    {['Roll', 'Name', 'Bangla name', 'Result'].map((h) => (
                      <th key={h} scope="col" className="px-3 py-2 font-semibold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((r) => (
                    <tr key={r.line} className={cn(r.error && 'bg-danger-50 text-danger-700')}>
                      <td className="px-3 py-2">{r.roll}</td>
                      <td className="px-3 py-2">{r.name}</td>
                      <td lang="bn" className="px-3 py-2">
                        {r.nameBn}
                      </td>
                      <td className="px-3 py-2">
                        {r.error ? `Line ${r.line}: ${r.error}` : RESULT[r.status]}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}
