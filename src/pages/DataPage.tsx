import { useRef, useState, type ChangeEvent } from 'react'
import { Button, Card, Field, PageHeader, inputClass } from '../components/ui'
import { SECRET_WARNING, exportJson, looksLikeSecret, parseImport, today } from '../lib/data'
import { useStore } from '../lib/store'

export default function DataPage() {
  const { data, setClubName, loadDemo, resetAll, replaceAll } = useStore()
  const [name, setName] = useState(data.clubName)
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const hasData = data.accounts.length > 0 || data.tasks.some((t) => t.status === 'done' || t.source === 'manual')

  function saveName() {
    if (looksLikeSecret(name)) return setMessage({ tone: 'error', text: SECRET_WARNING })
    setClubName(name.trim())
    setMessage({ tone: 'ok', text: 'Club name saved.' })
  }

  function exportData() {
    const blob = new Blob([exportJson(data)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `genera-export-${today()}.json`
    a.click()
    URL.revokeObjectURL(url)
    setMessage({ tone: 'ok', text: 'Export downloaded. Keep it somewhere your officers can find it.' })
  }

  async function importData(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const res = parseImport(await file.text())
    if (!res.ok) return setMessage({ tone: 'error', text: res.error })
    if (hasData && !window.confirm('Replace ALL current data in this browser with the imported file?')) return
    replaceAll(res.data)
    setName(res.data.clubName)
    setMessage({
      tone: 'ok',
      text: `Imported ${res.data.accounts.length} accounts, ${res.data.accessEntries.length} access entries, and ${res.data.tasks.length} tasks.`,
    })
  }

  function demo() {
    if (hasData && !window.confirm('Replace your current data with the Westbrook Robotics Club demo?')) return
    loadDemo()
    setName('Westbrook Robotics Club')
    setMessage({ tone: 'ok', text: 'Demo data loaded. Explore the dashboard, accounts, and checklist.' })
  }

  function reset() {
    if (!window.confirm('Delete ALL accounts, access entries, and checklist progress from this browser? This cannot be undone. Export first if you want a backup.')) return
    resetAll()
    setName('')
    setMessage({ tone: 'ok', text: 'All data was deleted from this browser.' })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Your data"
        intro="Genera saves everything in this browser only. Nothing is sent to a server. To share with another officer or move to another computer, export a file and import it there."
      />
      {message && (
        <p role="status" className={`rounded-md px-3 py-2 text-sm ${message.tone === 'ok' ? 'bg-ok/10 text-ok' : 'bg-danger/10 text-danger'}`}>
          {message.text}
        </p>
      )}

      <Card className="p-5">
        <Field label="Club name" hint="Shown on the dashboard and the printed report.">
          <div className="flex gap-2">
            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Westbrook Robotics Club" />
            <Button onClick={saveName}>Save</Button>
          </div>
        </Field>
      </Card>

      <Card className="divide-y divide-line">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <h2 className="font-semibold">Export (back up)</h2>
            <p className="text-sm text-soft">Download all accounts, access entries, and checklist progress as a JSON file.</p>
          </div>
          <Button data-guide="export" onClick={exportData}>Export JSON</Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <h2 className="font-semibold">Import</h2>
            <p className="text-sm text-soft">Load a Genera JSON export. This replaces what's in this browser.</p>
          </div>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={importData} />
          <Button onClick={() => fileRef.current?.click()}>Import JSON…</Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <h2 className="font-semibold">Load demo data</h2>
            <p className="text-sm text-soft">Fill Genera with the fictional Westbrook Robotics Club to see how it works.</p>
          </div>
          <Button onClick={demo}>Load demo data</Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <h2 className="font-semibold text-danger">Reset all data</h2>
            <p className="text-sm text-soft">Permanently delete everything Genera saved in this browser.</p>
          </div>
          <Button variant="danger" onClick={reset}>
            Reset all data
          </Button>
        </div>
      </Card>
    </div>
  )
}
