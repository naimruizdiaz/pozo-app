import { useEffect, useState } from 'react'
import { Authenticator } from '@aws-amplify/ui-react'
import { generateClient } from 'aws-amplify/data'
import type { Schema } from '../amplify/data/resource'
import MapView from './components/MapView'
import ReportFlow from './components/ReportFlow'

const client = generateClient<Schema>()
type Report = Schema['Report']['type']

function Home({ signOut }: { signOut?: () => void }) {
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
        <button className="link" onClick={signOut}>Salir</button>
      </header>

      <MapView reports={reports} onSelect={setSelected} />

      {selected && (
        <div className="sheet" role="dialog" aria-label="Reporte">
          <p className="sheet__title">{selected.category ?? 'Reporte'}</p>
          <p>{selected.description}</p>
          <button className="link" onClick={() => setSelected(null)}>Cerrar</button>
        </div>
      )}

      {reporting ? (
        <ReportFlow onDone={() => setReporting(false)} />
      ) : (
        <button className="cta" onClick={() => { setSelected(null); setReporting(true) }}>
          Reportar un problema
        </button>
      )}
    </div>
  )
}

export default function App() {
  return (
    <Authenticator>
      {({ signOut }) => <Home signOut={signOut} />}
    </Authenticator>
  )
}
