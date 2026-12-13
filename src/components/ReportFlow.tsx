import { useRef, useState } from 'react'
import { getUrl, uploadData } from 'aws-amplify/storage'
import { generateClient } from 'aws-amplify/data'
import type { Schema } from '../../amplify/data/resource'
import { compressPhoto, getPosition } from '../lib/photo'
import { reverseGeocode } from '../lib/address'
import { CATEGORY_LABEL, CATEGORY_ORDER, categoryIcon } from '../lib/categories'

const client = generateClient<Schema>()

type Category = NonNullable<Schema['Report']['type']['category']>
type Urgency = NonNullable<Schema['Report']['type']['urgency']>

const CATEGORIES = CATEGORY_ORDER.map((value) => ({
  value: value as Category,
  label: value === 'otro' ? 'Otro' : CATEGORY_LABEL[value],
}))
const URGENCIES: { value: Urgency; label: string }[] = [
  { value: 'baja', label: 'Baja' },
  { value: 'media', label: 'Media' },
  { value: 'alta', label: 'Alta' },
]

type Step =
  | { name: 'idle' }
  | { name: 'working'; label: string }
  | { name: 'review' }
  | { name: 'error'; message: string }

export default function ReportFlow({ onDone }: { onDone: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [step, setStep] = useState<Step>({ name: 'idle' })
  const [preview, setPreview] = useState<string>()
  const [photoKey, setPhotoKey] = useState<string>()
  const [pos, setPos] = useState<{ lat: number; lng: number }>()
  const [category, setCategory] = useState<Category>('bache')
  const [urgency, setUrgency] = useState<Urgency>('media')
  const [description, setDescription] = useState('')
  const [aiFilled, setAiFilled] = useState(false)
  const [faces, setFaces] = useState(0)
  const [blurred, setBlurred] = useState(false)
  const [address, setAddress] = useState<string | null>(null)

  async function handleFile(file?: File) {
    if (!file) return
    setPreview(URL.createObjectURL(file))
    try {
      setStep({ name: 'working', label: 'Buscando tu ubicación…' })
      const [position, blob] = await Promise.all([getPosition(), compressPhoto(file)])
      setPos(position)
      const addressPromise = reverseGeocode(position.lat, position.lng)

      setStep({ name: 'working', label: 'Subiendo la foto…' })
      const id = crypto.randomUUID()
      const result = await uploadData({
        path: `reportes/${id}.jpg`,
        data: blob,
        options: { contentType: 'image/jpeg' },
      }).result
      setPhotoKey(result.path)

      setStep({ name: 'working', label: 'Analizando la foto…' })
      const { data: ai } = await client.queries.analyzePhoto({ photoKey: result.path })
      if (ai) {
        setCategory(ai.category as Category)
        setUrgency(ai.urgency as Urgency)
        setDescription(ai.description)
        setFaces(ai.faces)
        setAiFilled(true)
        if (ai.blurred) {
          setBlurred(true)
          const { url } = await getUrl({ path: result.path })
          setPreview(url.toString())
        }
      }
      setAddress(await addressPromise)
      setStep({ name: 'review' })
    } catch (e) {
      setStep({ name: 'error', message: e instanceof Error ? e.message : 'Algo salió mal' })
    }
  }

  async function save() {
    if (!photoKey || !pos) return
    setStep({ name: 'working', label: 'Guardando el reporte…' })
    const { errors } = await client.models.Report.create({
      photoKey,
      lat: pos.lat,
      lng: pos.lng,
      category,
      urgency,
      description: description.trim() || null,
      status: 'abierto',
      supports: 0,
      address,
    })
    if (errors?.length) return setStep({ name: 'error', message: 'No se pudo guardar. Probá de nuevo.' })
    onDone()
  }

  return (
    <div className="sheet sheet--tall" role="dialog" aria-label="Reportar un problema">
      <div className="sheet__head">
        <p className="sheet__title">Reportar un problema</p>
        <button className="link" onClick={onDone}>Cancelar</button>
      </div>

      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => handleFile(e.target.files?.[0])}
      />

      {preview ? (
        <img className="photo" src={preview} alt="Foto del problema" />
      ) : (
        <button className="photo photo--empty" onClick={() => input.current?.click()}>
          <span className="photo__icon" aria-hidden>📷</span>
          Sacá una foto del problema
        </button>
      )}

      {step.name === 'working' && <p className="status" aria-live="polite">{step.label}</p>}
      {step.name === 'error' && (
        <p className="status status--error" role="alert">
          {step.message}{' '}
          <button className="link" onClick={() => input.current?.click()}>Reintentar</button>
        </p>
      )}

      {step.name === 'review' && (
        <form className="review" onSubmit={(e) => { e.preventDefault(); save() }}>
          {aiFilled && (
            <p className="ai-note">Lo completamos a partir de la foto. Revisalo y corregí lo que haga falta.</p>
          )}
          {address && (
            <p className="review__address"><span aria-hidden="true">📍</span> {address}</p>
          )}
          {faces > 0 && (
            <p className="ai-note">
              {blurred
                ? `Difuminamos ${faces === 1 ? 'una cara' : `${faces} caras`} para cuidar la privacidad.`
                : `Detectamos ${faces === 1 ? 'una cara' : `${faces} caras`} en la foto.`}
            </p>
          )}
          <fieldset>
            <legend>¿Qué es?</legend>
            <div className="chips">
              {CATEGORIES.map((c) => (
                <label key={c.value} className="chip chip--icon">
                  <input type="radio" name="category" value={c.value}
                    checked={category === c.value} onChange={() => setCategory(c.value)} />
                  <img src={categoryIcon(c.value)} alt="" width="26" height="26" />
                  {c.label}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Urgencia</legend>
            <div className="chips">
              {URGENCIES.map((u) => (
                <label key={u.value} className="chip">
                  <input type="radio" name="urgency" value={u.value}
                    checked={urgency === u.value} onChange={() => setUrgency(u.value)} />
                  {u.label}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="field">
            Descripción (opcional)
            <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)}
              placeholder="Ej.: bache grande frente a la escuela" />
          </label>
          <button className="cta cta--inline" type="submit">Enviar reporte</button>
        </form>
      )}
    </div>
  )
}
