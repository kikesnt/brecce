import type { APIRoute } from 'astro'
import { registro } from 'virtual:registro-estatico'
import { ultimasAltas } from '../../data/altas'
import { filaBrecha } from '../../data/filas'
import { esCa } from '../../data/idioma'

export const prerender = true

export const GET: APIRoute = ({ url }) => {
  const ca = esCa(url.pathname)
  return Response.json(ultimasAltas(registro(ca).brechas).map((b) => [b.alta, filaBrecha(b, ca)]))
}
