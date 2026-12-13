import { useEffect, useState } from 'react'
import { getUrl } from 'aws-amplify/storage'
import { generateClient } from 'aws-amplify/data'
import type { Schema } from '../../amplify/data/resource'
import { STATUS_COLOR } from './MapView'

type Report = Schema['Report']['type']
const client = generateClient<Schema>()

const CATEGORY: Record<string, string> = {
  bache: 'Bache', basura: 'Basura', luminaria: 'Luz rota',
  agua: 'Pérdida de agua', arbol: 'Árbol caído', otro: 'Otro problema',
}
const URGENCY: Record<string, string> = { baja: 'Urgencia baja', media: 'Urgencia media', alta: 'Urgencia alta' }
const STATUS: Record<string, string> = { abierto: 'Abierto', en_proceso: 'En proceso', resuelto: 'Resuelto' }

// Sin cuentas, el apoyo se recuerda en este navegador para no sumar dos veces
const SUPPORTED_KEY = 'pozo-apoyos'
const supportedIds = (): string[] => JSON.parse(localStorage.getItem(SUPPORTED_KEY) ?? '[]')

function since(createdAt: string) {
  const days = Math.floor((Date.now() - new Date(createdAt).getTime()) / 86_400_000)
  if (days <= 0) return 'Reportado hoy'
  if (days === 1) return 'Reportado ayer'
  return `Reportado hace ${days} días`
}

export default function ReportSheet({
  report,
  onClose,
  onUpdate,
}: {
  report: Report
  onClose: () => void
  onUpdate: (r: Report) => void
}) {
  const [photo, setPhoto] = useState<string | null>(null)
  const [photoFailed, setPhotoFailed] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const supported = supportedIds().includes(report.id)
  const status = report.status ?? 'abierto'
  const supports = report.supports ?? 0

  useEffect(() => {
    let alive = true
    setPhoto(null)
    setPhotoFailed(false)
    getUrl({ path: report.photoKey })
      .then(({ url }) => alive && setPhoto(url.toString()))
      .catch(() => alive && setPhotoFailed(true))
    return () => { alive = false }
  }, [report.photoKey])

  async function support() {
    setSending(true)
    setError('')
    const { data, errors } = await client.mutations.supportReport({ id: report.id })
    setSending(false)
    if (errors?.length || !data) {
      setError('No se pudo sumar tu apoyo. Probá de nuevo.')
      return
    }
    localStorage.setItem(SUPPORTED_KEY, JSON.stringify([...supportedIds(), report.id]))
    onUpdate({ ...report, supports: data.supports, updatedAt: data.updatedAt })
  }

  return (
    <div className="sheet sheet--tall report" role="dialog" aria-label={CATEGORY[report.category ?? 'otro']}>
      <div className="sheet__head">
        <span className="badge" style={{ '--badge': STATUS_COLOR[status] } as React.CSSProperties}>
          {STATUS[status]}
        </span>
        <button className="link" onClick={onClose} aria-label="Cerrar ficha">Cerrar</button>
      </div>

      {photoFailed ? (
        <div className="photo photo--empty">Foto no disponible</div>
      ) : photo ? (
        <img className="photo" src={photo} alt={`Foto del reporte: ${CATEGORY[report.category ?? 'otro']}`} />
      ) : (
        <div className="photo photo--loading" aria-label="Cargando foto" />
      )}

      <h2 className="report__title">{CATEGORY[report.category ?? 'otro']}</h2>
      <p className="report__meta">
        {since(report.createdAt)}
        {report.urgency && <> · <span className={`urg urg--${report.urgency}`}>{URGENCY[report.urgency]}</span></>}
      </p>
      {report.description && <p className="report__desc">{report.description}</p>}

      <div className="report__support">
        <p className="report__count">
          {supports === 0
            ? 'Nadie más lo apoyó todavía'
            : supports === 1
              ? '1 vecino más tiene este problema'
              : `${supports} vecinos más tienen este problema`}
        </p>
        {status !== 'resuelto' && (
          <button className="btn-support" onClick={support} disabled={supported || sending} aria-pressed={supported}>
            {supported ? 'Ya sumaste tu apoyo' : sending ? 'Sumando…' : 'A mí también me pasa'}
          </button>
        )}
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    </div>
  )
}
