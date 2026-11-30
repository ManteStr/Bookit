import { ApiError } from './client.js'

// Failo įkėlimas (multipart/form-data). Vietoj JSON Content-Type CSRF apsaugai
// siunčiama antraštė X-Requested-With, kurią tikrina PHP.
export async function uploadFile(route, formData) {
  let response
  try {
    response = await fetch(`/api/${route}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { Accept: 'application/json', 'X-Requested-With': 'BookIT' },
      body: formData,
    })
  } catch {
    throw new ApiError('Nepavyko prisijungti prie serverio.')
  }

  let data = null
  try {
    data = await response.json()
  } catch {
    // ne JSON atsakymas
  }
  if (!response.ok || !data || data.ok === false) {
    throw new ApiError(data?.error || 'Serverio klaida. Bandykite dar kartą.', response.status, data?.field || null)
  }
  return data
}
