// Descarga una URL y devuelve texto plano para pasárselo al extractor y verificar citas.

import { decodificarEntidades } from './fuentes.mjs'

export function htmlATexto(html) {
  return decodificarEntidades(
    String(html)
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(script|style|noscript|svg|template|iframe)\b[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<\/(p|div|li|h[1-6]|tr|section|article|br)>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t\r]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim()
}

export async function descargarTexto(url, { fetchImpl = fetch, max = 30000 } = {}) {
  const res = await fetchImpl(url, {
    redirect: 'follow',
    headers: {
      'user-agent':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
      'accept-language': 'es,pt,it,de,en;q=0.7',
    },
    signal: AbortSignal.timeout(20000),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const html = await res.text()
  return { texto: htmlATexto(html).slice(0, max), urlFinal: res.url || url }
}
