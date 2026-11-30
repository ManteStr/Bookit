import { useEffect, useMemo, useRef, useState } from 'react'
import { arrowKeyFromId, prepareSvg, roomKey, roomKeyFromId } from '../lib/map.js'
import './MapView.css'

// Žemėlapio plotis ekrane = jo tikrasis (Figmos) dydis * MAP_SCALE, bet ne daugiau nei MAX_MAP_WIDTH.
// Taip mažas planas (pvz. skaityklos) nesutempiamas iki visos eilutės pločio, o didelis (Centrinė) telpa.
// Jei visi žemėlapiai atrodo per maži ar per dideli – keiskite MAP_SCALE (pvz. 1.2 arba 0.8).
const MAP_SCALE = 1
const MAX_MAP_WIDTH = 1100

/**
 * Interaktyvus bibliotekos aukšto planas iš SVG failo.
 *
 * SVG failo reikalavimai (kaip sutarta su Figma eksportu):
 *   room-<nr>      – kambario plotas (pvz. room-211), nr sutampa su kambariai.kambario_nr
 *   label-<nr>     – kambario numerio užrašas
 *   arrow-<nr>-<n> – rodyklės, rodomos užvedus kambarį
 *
 * Oranžinė etiketė rodoma toje kambario pusėje, kuri nurodyta DB (kambariai.etikete_puse).
 *
 * Šį komponentą reikia kurti su key={bibliotekos_id}, kad keičiantis bibliotekai
 * viskas užsikrautų iš naujo.
 */
export function MapView({ svgUrl, rooms, floor, onSelect }) {
  const [markup, setMarkup] = useState(null)
  const [failed, setFailed] = useState(false)
  const [hover, setHover] = useState(null) // { key, side, top, left }
  const wrapRef = useRef(null)
  const outerRef = useRef(null)

  // kambario raktas (be tarpų/skyrybos) -> kambarys
  const roomsByKey = useMemo(() => new Map(rooms.map((room) => [roomKey(room.nr), room])), [rooms])

  // 1) Užkrauname SVG failą
  useEffect(() => {
    let cancelled = false
    fetch(svgUrl)
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error('not ok'))))
      .then((text) => {
        const prepared = prepareSvg(text)
        if (cancelled) return
        if (prepared) setMarkup(prepared)
        else setFailed(true)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [svgUrl])

  // 2) Apkarpome tuščią plotą aplink planą (kad žemėlapis būtų didesnis)
  //    ir pažymime, kurie SVG kambariai yra "gyvi" (yra DB ir aktyvūs)
  useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap || !markup) return
    const svg = wrap.querySelector('svg')
    if (svg) {
      const box = svg.getBBox()
      const pad = 14
      if (box.width > 0 && box.height > 0) {
        svg.setAttribute('viewBox', `${box.x - pad} ${box.y - pad} ${box.width + pad * 2} ${box.height + pad * 2}`)
        if (outerRef.current) {
          const width = Math.min(MAX_MAP_WIDTH, Math.round((box.width + pad * 2) * MAP_SCALE))
          outerRef.current.style.maxWidth = `${width}px`
        }
      }
    }
    wrap.querySelectorAll('[id^="room-"]').forEach((el) => {
      el.dataset.interactive = roomsByKey.has(roomKeyFromId(el.id)) ? 'true' : 'false'
    })
  }, [markup, roomsByKey])

  // 3) Užvedus kambarį: jis parudėja, parodomos jo rodyklės
  useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap || !markup) return
    wrap.querySelectorAll('[id^="room-"]').forEach((el) => {
      el.dataset.active = hover && roomKeyFromId(el.id) === hover.key ? 'true' : 'false'
    })
    wrap.querySelectorAll('[id^="arrow-"]').forEach((el) => {
      el.style.opacity = hover && arrowKeyFromId(el.id) === hover.key ? '1' : '0'
    })
  }, [hover, markup])

  // Ar žymeklis ant kokio nors žinomo kambario?
  function roomFromEvent(event) {
    const el = event.target instanceof Element ? event.target.closest('[id^="room-"], [id^="label-"]') : null
    return el ? (roomsByKey.get(roomKeyFromId(el.id)) ?? null) : null
  }

  function handleOver(event) {
    const room = roomFromEvent(event)
    if (!room) {
      setHover(null)
      return
    }
    const key = roomKey(room.nr)
    if (hover && hover.key === key) return

    const wrap = wrapRef.current
    const target = [...wrap.querySelectorAll('[id^="room-"]')].find((el) => roomKeyFromId(el.id) === key)
    if (!target) return
    const box = target.getBoundingClientRect()
    const area = wrap.getBoundingClientRect()

    // Pusė imama iš DB. Jei toje pusėje etiketė nebetilptų ekrane – rodome kitoje.
    const tipWidth = window.innerWidth <= 640 ? 172 : 222
    const fitsLeft = box.left >= tipWidth + 8
    const fitsRight = window.innerWidth - box.right >= tipWidth + 8
    let side = room.etikete_puse === 'kaire' ? 'left' : 'right'
    if (side === 'left' && !fitsLeft && fitsRight) side = 'right'
    if (side === 'right' && !fitsRight && fitsLeft) side = 'left'

    setHover({
      key,
      side,
      top: box.top - area.top,
      left: side === 'left' ? box.left - area.left - 12 : box.right - area.left + 12,
    })
  }

  function handleClick(event) {
    const room = roomFromEvent(event)
    if (room) onSelect(room)
  }

  if (failed) {
    return <p className="map-message">Nepavyko užkrauti žemėlapio.</p>
  }
  if (!markup) {
    return <p className="map-message">Kraunamas žemėlapis…</p>
  }

  const hoveredRoom = hover ? roomsByKey.get(hover.key) : null

  return (
    <div className="map-wrap" ref={outerRef}>
      {floor && <span className="map-floor">{floor} aukštas</span>}

      {/* SVG yra mūsų pačių failas (išvalytas prepareSvg), todėl jį galima įterpti */}
      <div
        ref={wrapRef}
        className="map-svg"
        onMouseOver={handleOver}
        onMouseLeave={() => setHover(null)}
        onClick={handleClick}
        dangerouslySetInnerHTML={{ __html: markup }}
      />

      {hoveredRoom && (
        <div className={`map-tip map-tip-${hover.side}`} style={{ top: hover.top, left: hover.left }}>
          <strong>
            {hoveredRoom.pavadinimas}, {hoveredRoom.nr}
          </strong>
          <span>Spustelėkite, norėdami pamatyti daugiau informacijos</span>
        </div>
      )}

      {/* Klaviatūrai ir ekrano skaitytuvams: tie patys kambariai kaip mygtukai */}
      <ul className="sr-only">
        {rooms.map((room) => (
          <li key={room.id}>
            <button type="button" onClick={() => onSelect(room)}>
              {room.pavadinimas}, {room.nr}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
