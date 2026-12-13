import outputs from '../../amplify_outputs.json'

const custom = (outputs as { custom?: { mapRegion?: string; mapApiKey?: string } }).custom

// Calle y altura a partir del GPS (Amazon Location, geocodificación inversa).
// Si falla, el reporte se guarda igual, sin dirección.
export async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  if (!custom?.mapApiKey) return null
  try {
    const res = await fetch(
      `https://places.geo.${custom.mapRegion}.amazonaws.com/v2/reverse-geocode?key=${custom.mapApiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ QueryPosition: [lng, lat], Language: 'es', MaxResults: 1 }),
      },
    )
    if (!res.ok) return null
    const a = (await res.json()).ResultItems?.[0]?.Address
    if (!a?.Street) return null
    const street = [a.Street, a.AddressNumber].filter(Boolean).join(' ')
    return a.Locality ? `${street}, ${a.Locality}` : street
  } catch {
    return null
  }
}
