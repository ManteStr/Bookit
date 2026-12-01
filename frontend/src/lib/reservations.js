import { fromMinutes, toMinutes } from './dates.js'

export const STATUS_LABEL = {
  nepatvirtinta: 'Nepatvirtinta',
  rezervuota: 'Rezervuota',
  ivykdyta: 'Įvykdyta',
  atsaukta: 'Atšaukta',
}

/** Ar rezervacijos laikas jau praėjo (data + pabaigos laikas)? */
export function hasEnded(reservation, now = new Date()) {
  const [y, m, d] = reservation.data.split('-').map(Number)
  const end = toMinutes(reservation.iki)
  return new Date(y, m - 1, d, Math.floor(end / 60), end % 60) <= now
}

/** Ar du laiko tarpai (minutėmis) persidengia? */
export function overlaps(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && aEnd > bStart
}

/** Ar pasirinktas laikas persidengia su kuria nors rezervacija iš sąrašo? */
export function isOccupied(reservations, date, from, to) {
  const start = toMinutes(from)
  const end = toMinutes(to)
  return reservations.some((r) => r.date === date && overlaps(start, end, toMinutes(r.start), toMinutes(r.end)))
}

/** Pradinės formos reikšmės, kai paspaudžiamas kalendoriaus langelis (1 val. nuo pasirinktos pradžios). */
export function defaultSlot(rules, date, startMinutes) {
  const open = toMinutes(rules.nuo)
  const close = toMinutes(rules.iki)
  const start = Math.min(Math.max(startMinutes ?? open, open), close - rules.zingsnis)
  const end = Math.min(start + 60, close)
  return { date, from: fromMinutes(start), to: fromMinutes(end) }
}
