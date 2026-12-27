/** Hasta dónde había visto el registro quien pide las novedades. Solo se guarda en su navegador. */
const clave = 'novedades'

export interface Visita {
  /** Última ficha añadida (`alta`) que había en la visita anterior. */
  desde: number
  /** Última que había en esta. */
  hasta: number
  dia: string
}

/** Una visita dura un día: recargar la página o abrirla en otra pestaña no quita las novedades. */
export function visitar(anterior: Visita, hasta: number, dia: string): Visita {
  const desde = anterior.dia === dia ? anterior.desde : anterior.hasta
  // Si el registro se vuelve a numerar desde más abajo, empieza a contar desde ahí.
  return { desde: Math.min(desde, hasta), hasta, dia }
}

export function leerVisita(): Visita | undefined {
  try {
    const visita = JSON.parse(localStorage.getItem(clave) ?? 'null')
    if (Number.isInteger(visita?.desde) && Number.isInteger(visita.hasta)) return visita
  } catch {
    return
  }
}

/** Devuelve false si el navegador no permite guardar nada. */
export function guardarVisita(visita?: Visita) {
  try {
    if (visita) localStorage.setItem(clave, JSON.stringify(visita))
    else localStorage.removeItem(clave)
    return true
  } catch {
    return false
  }
}
