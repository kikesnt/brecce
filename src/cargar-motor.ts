import type { RegistroCliente } from 'virtual:registro-estatico'

const url = () => location.pathname + location.search
const inicial = url()
let motor: typeof import('./registro-motor') | undefined

// Al interactuar con el buscador, el índice y el módulo se piden en paralelo.
// La promesa se captura de inmediato por si falla la red antes de que llegue el JS.
export async function prepararMotor(modulo: Promise<typeof import('./registro-motor')>) {
  const indice = fetch(
    `${document.documentElement.lang === 'ca' ? '/ca' : ''}/datos/registro.json?v=${import.meta.env.BRECHAS_BUILD}`,
  )
    .then((res) => (res.ok ? (res.json() as Promise<RegistroCliente>) : null))
    .catch(() => null)
  const cargado = await modulo
  cargado.iniciar(indice)
  return (motor = cargado)
}

/** Tras recargar, el historial guarda listas que esta página no ha pintado: sin el motor, las da el servidor */
export function alVolver() {
  if (motor) motor.alVolver()
  // Con reload, Firefox conserva los filtros marcados
  else if (url() !== inicial) location.replace(url())
}

/** Marca las nuevas si se ha pedido en la portada y dice si es así. Quien no lo pide no descarga nada más. */
export function marcarNuevas() {
  try {
    if (!localStorage.getItem('novedades')) return false
  } catch {
    // Sin almacenamiento no puede haberlo pedido.
    return false
  }
  void import('./novedades').then((m) => m.mostrar()).catch(() => {})
  return true
}
