import { nivel } from './idioma.ts'
import { fecha, riesgos, type Brecha, type Resumen } from './registro.ts'

/** Google puede recortar los títulos y las descripciones más largos. */
export const limites = { titulo: 60, descripcion: 155 }
const marca = ' · Brecce'

/** La primera opción que cabe. Van de la más completa a la más corta. */
export const elegir = (maximo: number, ...opciones: string[]) =>
  opciones.find((texto) => texto.length <= maximo) ?? opciones.at(-1)!

/** Añade el nombre de la web solo si cabe: Google ya lo muestra encima del título. */
export const conMarca = (titulo: string) => elegir(limites.titulo, titulo + marca, titulo)

export const aEntitat = (nombre: string) => 'a ' + nombre
export const de = (nombre: string, _ca = false) => 'di ' + nombre

export function tituloBrecha(
  { nombre, fecha: dia, resumen }: Pick<Resumen, 'nombre' | 'fecha' | 'resumen'>,
  _ca = false,
  total = 1,
) {
  const anio = dia.slice(0, 4)
  // La misma entidad puede notificar varios incidentes incluso en el mismo mes.
  if (total > 1) {
    const corta = dia.split('-').reverse().join('/')
    return elegir(limites.titulo, `${nombre}: violazione di dati (${corta})`, `${nombre} (${corta})`)
  }
  return elegir(
    limites.titulo,
    `${nombre}: violazione di dati (${anio}), cosa fare`,
    `${nombre}: violazione di dati (${anio})`,
    `${nombre} (${anio}) · ${resumen}`,
    `${nombre} (${anio})`,
  )
}

/** Los hechos completos o, si no caben, el titular. */
export function descripcionBrecha({ hechos, titulo }: Pick<Brecha, 'hechos' | 'titulo'>, _ca = false) {
  if (hechos.length <= limites.descripcion) return hechos
  return elegir(limites.descripcion, `${titulo}. Dati coinvolti, risposta, cosa fare e fonti.`, `${titulo}.`)
}

export const tituloEmpresa = (nombre: string, _ca = false) =>
  elegir(
    limites.titulo,
    `Violazioni di dati di ${nombre}: cronologia e dati coinvolti`,
    `Violazioni di dati di ${nombre}`,
    `${nombre}: violazioni`,
  )

const lista = /* @__PURE__ */ new Intl.ListFormat('it')

/** «2 di rischio alto e 5 di rischio medio». */
export const porRiesgo = (casos: Pick<Resumen, 'riesgo'>[], ca = false) => {
  const conteo = [0, 0, 0, 0]
  for (const c of casos) conteo[riesgos.indexOf(c.riesgo)]++
  const partes: string[] = []
  for (let i = 0; i < riesgos.length; i++)
    if (conteo[i]) partes.push(`${conteo[i]} di rischio ${nivel(riesgos[i], ca).toLowerCase()}`)
  return lista.format(partes)
}

/** Resumen del historial de una empresa. Los casos van del más reciente al más antiguo. */
export function resumirHistorial(
  nombre: string,
  casos: Pick<Resumen, 'fecha' | 'riesgo'>[],
  ca = false,
) {
  const [ultimo] = casos
  if (casos.length === 1)
    return `${nombre} ha 1 violazione documentata, segnalata il ${fecha(ultimo.fecha)}, di rischio stimato ${nivel(ultimo.riesgo, ca).toLowerCase()}.`
  return `${nombre} ha ${casos.length} violazioni documentate tra il ${fecha(casos.at(-1)!.fecha)} e il ${fecha(ultimo.fecha)}: ${porRiesgo(casos, ca)}.`
}

export function descripcionEmpresa(
  nombre: string,
  casos: Pick<Resumen, 'fecha' | 'riesgo'>[],
  historial: string | undefined = undefined,
  ca = false,
) {
  historial ??= resumirHistorial(nombre, casos, ca)
  return elegir(limites.descripcion, historial + ' Dati coinvolti e fonti.', historial)
}
