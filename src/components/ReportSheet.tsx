import { useEffect, useState } from 'react'
import { getUrl } from 'aws-amplify/storage'
import { generateClient } from 'aws-amplify/data'
import type { Schema } from '../../amplify/data/resource'
import { daysOpen, tier, TIER_COLOR } from '../lib/semaforo'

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

function reportedOn(createdAt: string) {
  return new Date(createdAt).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' })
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
  const days = daysOpen(report.createdAt)
  const color = TIER_COLOR[tier(report)]
  const name = CATEGORY[report.category ?? 'otro']

  async function share() {
    const url = `${location.origin}/?r=${report.id}`
    const where = report.address ? ` en ${report.address.split(',')[0]}` : ' en San Martín'
    const text = status === 'resuelto'
      ? `${name}${where}: ya está resuelto. Lo seguimos en Pozo.`
      : days === 0
        ? `Reporté un problema${where} (${name.toLowerCase()}). Si a vos también te pasa, sumate en Pozo.`
        : `Este problema${where} (${name.toLowerCase()}) lleva ${days} ${days === 1 ? 'día' : 'días'} sin arreglar. Si a vos también te pasa, sumate en Pozo.`
    if (navigator.share) {
      try { await navigator.share({ title: 'Pozo', text, url }) } catch { /* el vecino cerró el menú */ }
      return
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, '_blank', 'noopener')
  }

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
        <span className="badge" style={{ '--badge': color.bg } as React.CSSProperties}>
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

      <p className="days" style={{ '--days': tier(report) === 'amarillo' ? '#8A6100' : color.bg } as React.CSSProperties}>
        {status === 'resuelto' ? (
          <strong>Resuelto</strong>
        ) : days === 0 ? (
          <>Reportado hoy: <strong>empieza a correr el contador</strong></>
        ) : (
          <>Lleva <strong>{days} {days === 1 ? 'día' : 'días'}</strong> sin arreglar</>
        )}
      </p>
      <h2 className="report__title">{name}</h2>
      {report.address && <p className="report__address">{report.address}</p>}
      <p className="report__meta">
        Reportado el {reportedOn(report.createdAt)}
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
        <button className="btn-share" onClick={share}>
          Compartir
        </button>
      </div>
    </div>
  )
}
