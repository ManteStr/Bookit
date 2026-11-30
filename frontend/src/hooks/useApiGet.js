import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client.js'

// Bendras GET duomenų užkrovimas: const { data, loading, error, reload } = useApiGet('admin/users')
export function useApiGet(route) {
  const [state, setState] = useState({ data: null, loading: true, error: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    api
      .get(route)
      .then((data) => {
        if (!cancelled) setState({ data, loading: false, error: null })
      })
      .catch((err) => {
        if (!cancelled) setState({ data: null, loading: false, error: err.message })
      })
    return () => {
      cancelled = true
    }
  }, [route, attempt])

  // Perkrauna duomenis, nerodydama "Kraunama…" (sąrašas nemirga po išsaugojimo).
  const reload = useCallback(() => setAttempt((n) => n + 1), [])

  return { ...state, reload }
}
