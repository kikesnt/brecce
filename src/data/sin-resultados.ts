import { cuantas, ruta, sustantivo, type Filtros, type Recuento, type Vista } from './filtros.ts'
import { elegirIdioma, localizar } from './idioma.ts'
import { parecidos } from './parecidos.ts'
import { esc } from './html.ts'

/** Respuesta de la página, la petición parcial y el buscador del navegador. */
export function sinResultados(
  vista: Vista,
  { q, anio, riesgo, sector, dato, reiteradas }: Filtros,
  empresas: { id: string; nombre: string }[],
  sinFiltros: number,
  recuento: Recuento,
  ca = false,
) {
  const t = elegirIdioma(ca)
  const filtrada = !!(anio || riesgo || sector || dato || reiteradas)
  const detalle = q
    ? t('con', 'amb') + ` «${esc(q)}»` + (filtrada ? t(' e questi filtri', ' e questi filtri') : '')
    : t('con questi filtri', 'con questi filtri')
  const inicio = t('Non abbiamo nessuna', 'Non abbiamo nessuna')
  const todas = ruta(vista, {}, ca)
  // Una entidad puede estar en la otra lista.
  if (recuento.brechas) {
    const otra = vista === 'empresas' ? 'instituciones' : 'empresas'
    const destino = esc(ruta(otra, { q, anio, riesgo, sector, dato, reiteradas }, ca))
    return (
      `<div id="empty"><p class="titular">${inicio} ${sustantivo(vista, ca, true)} ${detalle}</p>` +
      `<p class="sugerencia">${t('C\'è', 'C\'è')} <a href="${destino}">${cuantas(recuento[otra], otra, ca)}</a></p>` +
      `<p><a href="${todas}">${t('Vedi tutte le', 'Vedi tutte le')} ${sustantivo(vista, ca)}</a></p></div>`
    )
  }
  const sugeridas = q && !sinFiltros ? parecidos(q, empresas) : []
  const enlaces = sugeridas.map(
    (e) => `<a href="${localizar('/empresa/', ca)}${esc(e.id)}/">${esc(e.nombre)}</a>`,
  )
  const lista =
    enlaces.length > 1 ? `${enlaces.slice(0, -1).join(', ')} o ${enlaces.at(-1)}` : (enlaces[0] ?? '')
  return (
    `<div id="empty"><p class="titular">${inicio} ${t('violazione documentata', 'violazione documentata')} ${detalle}</p>` +
    (lista ? `<p class="sugerencia">${t('Stavi cercando', 'Stavi cercando')} ${lista}?</p>` : '') +
    (q && filtrada && sinFiltros
      ? `<p class="sugerencia"><a href="${esc(ruta('brechas', { q }, ca))}">${t('Rimuovi i filtri', 'Rimuovi i filtri')}</a> ${t('e vedere', 'e vedere')} ${cuantas(sinFiltros, 'brechas', ca)}</p>`
      : '') +
    t(
      '<p>Questo non significa che non ci sia stata: raccogliamo solo i casi che siamo riusciti a documentare. Se hai ricevuto un avviso o conosci una fonte, <a href="/segnala/">raccontacelo</a>.</p>',
      '<p>Questo non significa che non ce ne siano stati. Raccogliamo solo i casi che siamo riusciti a documentare. Se hai ricevuto un avviso o conosci una fonte, <a href="/ca/avisar/">explica’ns-ho</a>.</p>',
    ) +
    `<p><a href="${todas}">${t('Vedi tutto il registro', 'Vedi tutto il registro')}</a></p></div>`
  )
}
