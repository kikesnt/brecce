// Icono de la web oficial para una empresa sin logo. Ante cualquier duda no guarda nada: la web pone las iniciales.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { normalizarTexto } from './extraer.mjs'

const cabeceras = { 'user-agent': 'Mozilla/5.0 (compatible; brecce)' }
const pedir = (url, fetchImpl) =>
  fetchImpl(url, { headers: cabeceras, redirect: 'follow', signal: AbortSignal.timeout(15000) })

export async function guardarLogo({ id, nombre, web }, { dir, fetchImpl = fetch }) {
  const destino = join(dir, id + '.png')
  // El dominio sale de un modelo que lee texto ajeno: solo nombres públicos, nada de IP, puertos ni rutas.
  const dominio = String(web || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '')
  if (existsSync(destino) || !/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(dominio)) return false
  try {
    // Muchas webs solo responden con www.
    const res = await pedir(`https://${dominio}/`, fetchImpl).catch(() => pedir(`https://www.${dominio}/`, fetchImpl))
    if (!res.ok) return false
    const html = await res.text()
    const titulo = normalizarTexto(
      (html.match(/<title[^>]*>([^<]*)/i)?.[1] ?? '') + ' ' +
        (html.match(/property=["']og:site_name["'][^>]*content="([^"]*)"/i)?.[1] ?? ''),
    )
    const palabras = normalizarTexto(nombre).split(' ').filter((p) => p.length >= 4)
    const buscadas = palabras.length ? palabras : [normalizarTexto(nombre)]
    if (!buscadas.every((p) => titulo.includes(p))) return false
    const iconos = [...html.matchAll(/<link\b[^>]*rel=["'][^"']*icon[^"']*["'][^>]*>/gi)]
      .map(([etiqueta]) => etiqueta.match(/href=["']([^"']+)["']/i)?.[1])
      .filter(Boolean)
    for (const href of [...iconos, '/apple-touch-icon.png']) {
      const url = new URL(href, res.url || `https://${dominio}/`)
      if (url.protocol !== 'https:') continue
      const icono = await pedir(url.href, fetchImpl)
      if (!icono.ok) continue
      const bytes = Buffer.from(await icono.arrayBuffer())
      // Solo PNG de 32 px o más: los menores se ven borrosos.
      if (bytes.length > 200_000 || bytes.toString('latin1', 1, 4) !== 'PNG' || bytes.readUInt32BE(16) < 32) continue
      mkdirSync(dir, { recursive: true })
      writeFileSync(destino, bytes)
      return true
    }
  } catch {
    return false
  }
  return false
}
