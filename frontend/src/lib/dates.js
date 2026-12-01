// Datų ir laiko pagalbinės funkcijos kalendoriui bei rezervacijoms.
// Datos tarp naršyklės ir serverio keliauja kaip tekstas "YYYY-MM-DD", laikas – "HH:MM".

export const WEEKDAYS = ['Pr', 'An', 'Tr', 'Kt', 'Pn', 'Št', 'Sk']
const MONTHS = ['sausio', 'vasario', 'kovo', 'balandžio', 'gegužės', 'birželio', 'liepos', 'rugpjūčio', 'rugsėjo', 'spalio', 'lapkričio', 'gruodžio']

// Tos pačios numatytosios taisyklės kaip api/lib/rules.php (tikrąsias atsiunčia serveris).
export const DEFAULT_RULES = { nuo: '08:00', iki: '16:00', zingsnis: 15, min: 30, max: 240, dienu_pirmyn: 30, patvirtinti_val: 5 }

const pad = (n) => String(n).padStart(2, '0')

export function toISO(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function fromISO(text) {
  const [y, m, d] = text.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function isValidISO(text) {
  return typeof text === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(text) && toISO(fromISO(text)) === text
}

export function addDays(date, days) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  copy.setDate(copy.getDate() + days)
  return copy
}

/** Savaitės pradžia (pirmadienis). */
export function weekStart(date) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  copy.setDate(copy.getDate() - ((copy.getDay() + 6) % 7))
  return copy
}

export function todayISO() {
  return toISO(new Date())
}

export function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

export function fromMinutes(total) {
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`
}

/** Laiko pasirinkimai nuo open iki close (imtinai) kas step minučių: ['08:00', '08:30', ...]. */
export function timeOptions(open, close, step) {
  const list = []
  for (let t = toMinutes(open); t <= toMinutes(close); t += step) list.push(fromMinutes(t))
  return list
}

/** "2026-12-02" -> "2026 m. gruodžio 2 d." */
export function formatDate(iso) {
  const d = fromISO(iso)
  return `${d.getFullYear()} m. ${MONTHS[d.getMonth()]} ${d.getDate()} d.`
}

/** Savaitės užrašas: "lapkričio 30 – gruodžio 6". */
export function formatWeek(start) {
  const end = addDays(start, 6)
  const a = `${MONTHS[start.getMonth()]} ${start.getDate()}`
  const b = `${MONTHS[end.getMonth()]} ${end.getDate()}`
  const year = end.getFullYear()
  return `${a} – ${b}, ${year}`
}

/** "2026-12-01 02:43:16" (serverio laikas) -> "12-01 02:43". */
export function formatDateTime(text) {
  if (!text) return ''
  return text.slice(5, 16)
}
