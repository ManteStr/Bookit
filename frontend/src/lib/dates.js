// Datų ir laiko pagalbinės funkcijos kalendoriui bei rezervacijoms.
// Datos tarp naršyklės ir serverio keliauja kaip tekstas "YYYY-MM-DD", laikas – "HH:MM".

export const WEEKDAYS = ['Pr', 'An', 'Tr', 'Kt', 'Pn', 'Št', 'Sk']
const MONTHS = ['sausio', 'vasario', 'kovo', 'balandžio', 'gegužės', 'birželio', 'liepos', 'rugpjūčio', 'rugsėjo', 'spalio', 'lapkričio', 'gruodžio']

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

export function timeOptions(open, close, step) {
  const list = []
  for (let t = toMinutes(open); t <= toMinutes(close); t += step) list.push(fromMinutes(t))
  return list
}

export function formatDate(iso) {
  const d = fromISO(iso)
  return `${d.getFullYear()} m. ${MONTHS[d.getMonth()]} ${d.getDate()} d.`
}

export function formatWeek(start) {
  const end = addDays(start, 6)
  const a = `${MONTHS[start.getMonth()]} ${start.getDate()}`
  const b = `${MONTHS[end.getMonth()]} ${end.getDate()}`
  const year = end.getFullYear()
  return `${a} – ${b}, ${year}`
}

export function formatDateTime(text) {
  if (!text) return ''
  const match = String(text).match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}:\d{2})/)
  if (!match) return String(text)
  const [, year, month, day, time] = match
  const monthName = MONTHS[Number(month) - 1]
  if (!monthName) return String(text)
  return `${year} m. ${monthName} ${Number(day)} d. ${time}`
}