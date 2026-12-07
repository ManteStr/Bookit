// SVG žemėlapio paruošimas rodymui puslapyje.

const ALLOWED_SVG_ELEMENTS = new Set([
  'svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon',
  'defs', 'clippath', 'title', 'desc',
])

const ALLOWED_SVG_ATTRIBUTES = new Set([
  'xmlns', 'id', 'class', 'viewbox', 'width', 'height',
  'x', 'y', 'x1', 'x2', 'y1', 'y2', 'cx', 'cy', 'r', 'rx', 'ry',
  'd', 'points', 'transform', 'fill', 'fill-rule', 'fill-opacity',
  'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin',
  'stroke-dasharray', 'stroke-dashoffset', 'stroke-opacity', 'opacity',
  'clip-path', 'clip-rule', 'preserveaspectratio',
])

function isSafeSvgAttribute(name, value) {
  const attr = name.toLowerCase()
  const val = String(value).trim()

  if (!ALLOWED_SVG_ATTRIBUTES.has(attr)) return false
  // URL references are only allowed when they point to an element inside this SVG.
  if (/url\s*\(/i.test(val)) return /^url\(\s*#[A-Za-z_][\w:.-]*\s*\)$/i.test(val)
  // Block script/data/external protocols and CSS expression-like payloads.
  if (/(?:javascript|vbscript|data|https?:|file:|expression\s*\()/i.test(val)) return false
  return true
}

/**
 * Išvalo SVG prieš įterpiant jį į puslapį.
 * Paliekami tik žemėlapiams reikalingi SVG elementai ir atributai;
 * pašalinami scenarijai, HTML įterpimai, animacijos, išorinės nuorodos,
 * CSS ir visi neleistini atributai.
 */
export function prepareSvg(text) {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml')
  const svg = doc.documentElement
  if (!svg || svg.localName?.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) return null

  // Pirmiausia pašalinami visi elementai, kurie nėra aiškiai leidžiami.
  const allElements = [...svg.querySelectorAll('*')]
  for (const element of allElements) {
    if (!ALLOWED_SVG_ELEMENTS.has(element.localName.toLowerCase())) {
      element.remove()
      continue
    }
    for (const attr of [...element.attributes]) {
      if (!isSafeSvgAttribute(attr.name, attr.value)) element.removeAttribute(attr.name)
    }
  }

  for (const attr of [...svg.attributes]) {
    if (!isSafeSvgAttribute(attr.name, attr.value)) svg.removeAttribute(attr.name)
  }

  svg.removeAttribute('width')
  svg.removeAttribute('height')
  svg.setAttribute('role', 'img')
  svg.setAttribute('aria-label', 'Bibliotekos aukšto planas')

  // Fono stačiakampiai: pirmas tiesioginis vaikas ir pirmas "Frame" vaikas.
  const firstRect = [...svg.children].find((el) => el.localName.toLowerCase() === 'rect')
  if (firstRect) firstRect.remove()
  svg.querySelectorAll(':scope > g > rect:first-child').forEach((rect) => {
    if (rect.getAttribute('fill') === 'white' && !rect.id) rect.remove()
  })

  return new XMLSerializer().serializeToString(svg)
}

/**
 * Palyginamas kambario "raktas": be didžiųjų raidžių, tarpų ir skyrybos.
 * 'T-1 1.15', 'T-1_1.15' ir 't1115' duoda tą patį raktą.
 */
export function roomKey(value) {
  return String(value).toLowerCase().replace(/[^a-z0-9]/g, '')
}

/** "room-211" / "label-211" -> raktas kambariui; kitiems id -> null. */
export function roomKeyFromId(id) {
  const match = /^(?:room|label)-(.+)$/.exec(id)
  return match ? roomKey(match[1]) : null
}

/** "arrow-211-2" -> kambario 211 raktas. */
export function arrowKeyFromId(id) {
  const match = /^arrow-(.+?)(?:-\d+)?$/.exec(id)
  return match ? roomKey(match[1]) : null
}
