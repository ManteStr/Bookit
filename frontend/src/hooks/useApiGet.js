import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client.js'

// Bendras GET duomenų užkrovimas: const { data, loading, error, reload } = useApiGet('admin/users')
// route = null  -> nieko nekrauna (naudinga, kai dar nėra visų parametrų).
// Pasikeitus route, seni duomenys nerodomi: loading = true, kol ateina nauji.
export function useApiGet(route) {
  const [state, setState] = useState({ route: null, data: null, error: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!route) return undefined
    let cancelled = false
    api
      .get(route)
      .then((data) => {
        if (!cancelled) setState({ route, data, error: null })
      })
      .catch((err) => {
        if (!cancelled) setState({ route, data: null, error: err.message })
      })
    return () => {
      cancelled = true
    }
  }, [route, attempt])

  // Perkrauna duomenis, nerodydama "Kraunama…" (sąrašas nemirga po išsaugojimo).
  const reload = useCallback(() => setAttempt((n) => n + 1), [])

  const current = Boolean(route) && state.route === route
  return {
    data: current ? state.data : null,
    error: current ? state.error : null,
    loading: Boolean(route) && !current,
    reload,
  }
}
