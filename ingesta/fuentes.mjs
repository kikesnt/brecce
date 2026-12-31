// Recolectores de candidatos: Google News RSS + RSS propios + HIBP.
// Un candidato es { titulo, url, medio, fecha, origen }.

const DIAS_POR_DEFECTO = 3

export function urlGoogleNews(consulta, cfg, dias = DIAS_POR_DEFECTO) {
  const q = `${consulta} when:${dias}d`
  return (
    'https://news.google.com/rss/search?q=' +
    encodeURIComponent(q) +
    `&hl=${encodeURIComponent(cfg.hl)}&gl=${encodeURIComponent(cfg.gl)}&ceid=${encodeURIComponent(cfg.ceid)}`
  )
}

export function decodificarEntidades(s) {
  return String(s)
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&apos;', "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replaceAll('&nbsp;', ' ')
}

function limpiarXml(s) {
  return decodificarEntidades(
    String(s)
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim()
}

function etiqueta(bloque, nombre) {
  const m = bloque.match(new RegExp(`<${nombre}(?:\\s[^>]*)?>([\\s\\S]*?)</${nombre}>`, 'i'))
  return m ? m[1] : ''
}

/** Parsea RSS 2.0 o Atom y devuelve candidatos. */
export function parsearFeed(xml, { origen = 'rss', medioPorDefecto = '' } = {}) {
  const items = []
  const bloques = String(xml).match(/<(item|entry)(?:\s[^>]*)?>[\s\S]*?<\/\1>/gi) || []
  for (const b of bloques) {
    let titulo = limpiarXml(etiqueta(b, 'title'))
    let url = limpiarXml(etiqueta(b, 'link'))
    if (!url) {
      const href = b.match(/<link[^>]+href=["']([^"']+)["']/i)
      if (href) url = decodificarEntidades(href[1])
    }
    // Google News: "Titular - Medio"
    let medio = medioPorDefecto
    const fuenteTag = b.match(/<source[^>]*>([\s\S]*?)<\/source>/i)
    if (fuenteTag) medio = limpiarXml(fuenteTag[1])
    if (/ - /.test(titulo)) {
      const i = titulo.lastIndexOf(' - ')
      const sufijo = titulo.slice(i + 3).trim()
      if (!medio) medio = sufijo
      if (sufijo === medio) titulo = titulo.slice(0, i).trim()
    }
    const fecha = limpiarXml(etiqueta(b, 'pubDate') || etiqueta(b, 'published') || etiqueta(b, 'updated'))
    if (!titulo || !url) continue
    items.push({ titulo, url, medio, fecha, origen })
  }
  return items
}

export async function recogerGoogleNews(cfg, { fetchImpl = fetch } = {}) {
  const salida = []
  for (const consulta of cfg.consultas) {
    const url = urlGoogleNews(consulta, cfg)
    try {
      const res = await fetchImpl(url, { signal: AbortSignal.timeout(20000) })
      if (!res.ok) continue
      salida.push(...parsearFeed(await res.text(), { origen: 'google-news' }))
    } catch {
      // una fuente caída no para el resto
    }
  }
  return salida
}

export async function recogerFeeds(cfg, { fetchImpl = fetch } = {}) {
  const salida = []
  for (const feed of cfg.rss || []) {
    const url = typeof feed === 'string' ? feed : feed.url
    const origen = typeof feed === 'string' ? 'rss' : feed.medio || 'rss'
    try {
      const res = await fetchImpl(url, { signal: AbortSignal.timeout(20000) })
      if (!res.ok) continue
      salida.push(...parsearFeed(await res.text(), { origen, medioPorDefecto: origen }))
    } catch {
      // idem
    }
  }
  return salida
}

/** Brechas de HIBP cuyo dominio pertenece a los TLD del país (si hay clave). */
export async function recogerHibp(cfg, { fetchImpl = fetch } = {}) {
  if (!cfg.hibpKey) return []
  const salida = []
  try {
    const res = await fetchImpl('https://haveibeenpwned.com/api/v3/breaches', {
      headers: { 'hibp-api-key': cfg.hibpKey, 'user-agent': 'brechas-auto-ingesta' },
      signal: AbortSignal.timeout(20000),
    })
    if (!res.ok) return []
    const brechas = await res.json()
    for (const b of brechas) {
      const dominio = String(b.Domain || '').toLowerCase()
      if (!cfg.tlds.some((t) => dominio.endsWith(t))) continue
      salida.push({
        titulo: `${b.Name || b.Title}: ${b.Title || ''}`.trim(),
        url: `https://haveibeenpwned.com/Breach/${encodeURIComponent(b.Name)}`,
        medio: 'Have I Been Pwned',
        fecha: b.BreachDate || b.AddedDate || '',
        origen: 'hibp',
        pista: { dominio, datos: b.DataClasses || [], cuentas: b.PwnCount },
      })
    }
  } catch {
    // sin HIBP se sigue
  }
  return salida
}

export async function recolectar(cfg, opts = {}) {
  const [gn, feeds, hibp] = await Promise.all([
    recogerGoogleNews(cfg, opts),
    recogerFeeds(cfg, opts),
    recogerHibp(cfg, opts),
  ])
  return deduplicarCandidatos([...gn, ...feeds, ...hibp])
}

export function deduplicarCandidatos(lista) {
  const vistos = new Set()
  const salida = []
  for (const c of lista) {
    const clave = normalizarTitulo(c.titulo) + '|' + c.url
    if (vistos.has(clave)) continue
    vistos.add(clave)
    salida.push(c)
  }
  return salida
}

export function normalizarTitulo(s) {
  return String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}
