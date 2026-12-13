import { useEffect, useMemo, useState } from 'react'
import { generateClient } from 'aws-amplify/data'
import type { Schema } from '../amplify/data/resource'
import MapView from './components/MapView'
import ReportFlow from './components/ReportFlow'
import ReportSheet from './components/ReportSheet'
import { daysOpen } from './lib/semaforo'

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

  // Link compartido (?r=<id>): abre la ficha de ese reporte cuando llegan los datos
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('r')
    if (!id || selected) return
    const found = reports.find((x) => x.id === id)
    if (found) {
      setSelected(found)
      history.replaceState(null, '', location.pathname)
    }
  }, [reports, selected])

  const stats = useMemo(() => {
    const open = reports.filter((r) => r.status !== 'resuelto')
    const avg = open.length ? Math.round(open.reduce((n, r) => n + daysOpen(r.createdAt), 0) / open.length) : 0
    return { open: open.length, avg }
  }, [reports])

  return (
    <div className="app">
      <header className="topbar">
        <span className="brand"><img src="/logo-cono.svg" alt="" width="24" height="29" />pozo</span>
        <span className="topbar__note">Reportes anónimos</span>
      </header>

      <p className="stats" aria-live="polite">
        {stats.open === 0 ? (
          'Sin problemas abiertos por ahora'
        ) : (
          <>
            <strong>{stats.open}</strong> {stats.open === 1 ? 'problema abierto' : 'problemas abiertos'}
            {' · '}promedio <strong>{stats.avg}</strong> {stats.avg === 1 ? 'día' : 'días'} sin arreglar
          </>
        )}
      </p>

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

