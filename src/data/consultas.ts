import { completarBrecha, leerDetalles, leerIndice, type Entrada, type Indice } from './almacen'
import { categoriaPorClave, expone } from './categorias'
import { columnasBrechas, columnasEntidades, ordenar } from './columnas'
import { contiene, normalizar, palabras, priorizarExactas } from './busqueda'
import { filasBrechas, filasEmpresas, gruposExplorar } from './filas'
import { sinResultados } from './sin-resultados'
import { claveSector, contar, esInstitucion, textosListado, type Filtros, type Vista } from './filtros'
import { graves, type Brecha, type Resumen } from './registro'

/** Las de mayor riesgo del último mes. Con el mismo riesgo, primero la más reciente. */
export function masGraves(brechas: Entrada[]): Resumen[] {
  const desde = new Date(Date.now() - graves.dias * 864e5).toISOString().slice(0, 10)
  const [primero, segundo] = graves.riesgos
  const mayores: Entrada[] = []
  const siguientes: Entrada[] = []
  // brechas está ordenado por fecha DESC: en cuanto baja de «desde», no hay más recientes.
  for (const b of brechas) {
    if (b.fecha < desde) break
    if (b.riesgo === primero) {
      mayores.push(b)
      if (mayores.length === graves.cantidad) return mayores
    } else if (b.riesgo === segundo && mayores.length + siguientes.length < graves.cantidad) {
      siguientes.push(b)
    }
  }
  return mayores.concat(siguientes).slice(0, graves.cantidad)
}

export async function recientesPorRevision(cantidad: number): Promise<Entrada[]> {
  return (await leerIndice()).porRevision().slice(0, cantidad)
}

const gruposPorIndice = new WeakMap<Indice, Map<Vista, string>>()

export function facetas(idx: Indice, vista: Vista, ca = false) {
  let vistas = gruposPorIndice.get(idx)
  if (!vistas) gruposPorIndice.set(idx, (vistas = new Map()))
  let grupos = vistas.get(vista)
  if (!grupos) {
    grupos = gruposExplorar(vista, idx.sectores(), (filtros) => filtrarEn(idx, filtros), ca)
    vistas.set(vista, grupos)
  }
  return grupos
}

/** Una URL con un sector que no existe debe dar 404. */
export async function existeSector(clave?: string) {
  return !clave || (await leerIndice()).sectores().some((s) => claveSector(s) === clave)
}

// Los textos normalizados solo se calculan una vez por ficha: cada pulsación del buscador los recorre.
const textos = new WeakMap<Entrada, string>()
function textoDe(b: Entrada) {
  let texto = textos.get(b)
  if (texto === undefined) {
    texto = normalizar([b.nombre, b.empresa, b.resumen, b.datos, b.titulo].join(' '))
    textos.set(b, texto)
  }
  return texto
}

/** Del aviso más reciente al más antiguo. El orden lo pone la lista. */
function filtrarEn(
  idx: Indice,
  { anio, riesgo, sector: clave, dato, reiteradas, q }: Filtros,
): Entrada[] {
  const buscadas = palabras(q)
  const encaja = contiene(buscadas)
  const sector = clave && idx.sectores().find((s) => claveSector(s) === clave)
  const categoria = categoriaPorClave(dato)
  if (clave && !sector) return []
  if (dato && !categoria) return []
  const origen = anio ? (idx.porAnio().get(anio) ?? []) : idx.brechas
  if (!riesgo && !sector && !categoria && !reiteradas && !buscadas.length) return origen

  const repetidas = reiteradas ? idx.reiteradas() : undefined
  return origen.filter(
    (b) =>
      (!riesgo || b.riesgo === riesgo) &&
      (!sector || idx.entidades.get(b.empresa)!.sector === sector) &&
      (!categoria || expone(b.letras, categoria)) &&
      (!repetidas || repetidas.has(b.empresa)) &&
      (!buscadas.length || encaja(textoDe(b))),
  )
}

// Las respuestas completas y parciales comparten las mismas filas y recuentos.
export async function listado(vista: Vista, filtros: Filtros, ca = false) {
  const indice = await leerIndice(ca)
  const brechas = filtrarEn(indice, filtros)
  const listaSectores = indice.sectores()
  const recuento = contar(brechas)
  const textos = textosListado(vista, filtros, listaSectores, recuento, ca)
  let enlaces: string[] = []
  let resultados: string
  if (!recuento[vista]) {
    const todas = indice.empresasOrdenadas()
    const sinFiltros =
      filtros.q &&
      (filtros.anio || filtros.riesgo || filtros.sector || filtros.dato || filtros.reiteradas)
        ? filtrarEn(indice, { q: filtros.q }).length
        : brechas.length
    resultados = sinResultados(vista, filtros, todas, sinFiltros, recuento, ca)
  } else if (vista === 'brechas') {
    const filas = priorizarExactas(ordenar(columnasBrechas, brechas, filtros.orden, ca), filtros.orden ? undefined : palabras(filtros.q).join(' '))
    enlaces = filas.map((b) => `/brecha/${b.slug}/`)
    resultados = filasBrechas(filas, filtros, 6, ca)
  } else {
    const ids = new Set(brechas.map((b) => b.empresa))
    const encontradas = indice
      .empresasOrdenadas()
      .filter((e) => ids.has(e.id) && esInstitucion(e) === (vista === 'instituciones'))
    const filas = priorizarExactas(ordenar(columnasEntidades, encontradas, filtros.orden, ca), filtros.orden ? undefined : palabras(filtros.q).join(' '))
    enlaces = filas.map((e) => `/empresa/${e.id}/`)
    resultados = filasEmpresas(filas, vista, filtros, ca)
  }
  return {
    ...textos,
    indice,
    brechas,
    /** Las fichas de la lista, en su orden. */
    enlaces,
    recuento,
    sectores: listaSectores,
    resultados,
    noindex: !!filtros.q || !recuento[vista],
  }
}

export async function ficha(id: string) {
  const idx = await leerIndice()
  const entrada = idx.porSlug.get(id)
  if (!entrada) return null
  const detalles = await leerDetalles()
  const brecha = completarBrecha(entrada, detalles.porSlug.get(id)!)
  return { brecha, total: idx.porEmpresa.get(entrada.empresa)!.length }
}

export async function historial(id: string) {
  const idx = await leerIndice()
  const empresa = idx.entidades.get(id)
  const entradas = idx.porEmpresa.get(id)
  if (!empresa || !entradas?.length) return null
  const detalles = await leerDetalles()
  const casos: Brecha[] = entradas.map((e) => completarBrecha(e, detalles.porSlug.get(e.slug)!))
  // Los casos del mismo sector, del más cercano en el tiempo al más lejano.
  const ref = entradas[0].fechaMs
  const casosSector = (idx.porSector().get(empresa.sector) ?? []).toSorted(
    (a, b) => Math.abs(a.fechaMs - ref) - Math.abs(b.fechaMs - ref) || (a.empresa < b.empresa ? -1 : 1),
  )
  return { ...empresa, casos, casosSector }
}

export async function indice() {
  return leerIndice()
}
