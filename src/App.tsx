import { useEffect, useState } from 'react'
import { generateClient } from 'aws-amplify/data'
import type { Schema } from '../amplify/data/resource'
import MapView from './components/MapView'
import ReportFlow from './components/ReportFlow'
import ReportSheet from './components/ReportSheet'

const client = generateClient<Schema>()
type Report = Schema['Report']['type']

export default function App() {
  const [reports, setReports] = useState<Report[]>([])
  const [selected, setSelected] = useState<Report | null>(null)
  const [reporting, setReporting] = useState(false)

  useEffect(() => {
    const sub = client.models.Report.observeQuery().subscribe({
      next: ({ items }) => setReports([...items]),
      error: (e) => console.warn('No se pudieron leer los reportes', e),
    })
    return () => sub.unsubscribe()
  }, [])

  return (
    <div className="app">
      <header className="topbar">
        <span className="brand">Pozo</span>
        <span className="topbar__note">Reportes anónimos</span>
      </header>

      <MapView reports={reports} onSelect={setSelected} />

      {selected && !reporting && (
        <ReportSheet
          report={selected}
          onClose={() => setSelected(null)}
          onUpdate={(r) => {
            setSelected(r)
            setReports((all) => all.map((x) => (x.id === r.id ? r : x)))
          }}
        />
      )}

      {reporting ? (
        <ReportFlow onDone={() => setReporting(false)} />
      ) : selected ? null : (
        <button className="cta" onClick={() => { setSelected(null); setReporting(true) }}>
          Reportar un problema
        </button>
      )}
    </div>
  )
}

