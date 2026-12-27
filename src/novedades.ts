// Las brechas añadidas desde la última visita a la portada, para quien ha pedido verlas al volver.
// El archivo es igual para todos y se compara aquí: la fecha de la visita no sale del navegador.
import { altasCanal } from './data/altas'
import { guardarVisita, leerVisita, visitar } from './data/novedades'

type Alta = [alta: number, fila: string]

const ca = document.documentElement.lang === 'ca'
const seccion = document.getElementById('novedades')!
const [lista, resto] = seccion.querySelectorAll<HTMLElement>('.novedades-filas')
const recordar = document.getElementById('recordar')!
const aLaVista = 3

async function pedir(): Promise<Alta[]> {
  const res = await fetch(`${ca ? '/ca' : ''}/datos/novedades.json?v=${import.meta.env.BRECHAS_BUILD}`)
  if (!res.ok) throw new Error('Novedades no disponibles')
  return res.json()
}

const hoy = () => new Date().toDateString()

function titular(cuantas: number) {
  if (cuantas === 1)
    return ca ? '1 bretxa afegida des de la darrera visita' : '1 brecha añadida desde tu última visita'
  // El archivo no lleva más: puede haber otras.
  const alMenos = cuantas < altasCanal ? '' : ca ? 'Almenys ' : 'Al menos '
  return (
    alMenos +
    (ca
      ? `${cuantas} bretxes afegides des de la darrera visita`
      : `${cuantas} brechas añadidas desde tu última visita`)
  )
}

function pintarBoton(activado: boolean, nota?: string) {
  recordar.querySelector('button')!.setAttribute('aria-pressed', String(activado))
  recordar.querySelector('p')!.textContent =
    nota ??
    (activado
      ? ca
        ? 'Quan tornis un altre dia, les veuràs a sobre de la llista.'
        : 'Cuando vuelvas otro día, las verás encima de la lista.'
      : ca
        ? 'Hem esborrat del navegador la darrera visita.'
        : 'Hemos borrado de tu navegador la última visita.')
}

export async function mostrar() {
  const altas = await pedir()
  const anterior = leerVisita()
  if (!anterior) return
  const visita = visitar(anterior, altas[0][0], hoy())
  guardarVisita(visita)
  const nuevas = altas.filter(([alta]) => alta > visita.desde).map(([, fila]) => fila)
  if (!nuevas.length) return
  seccion.querySelector('h2')!.textContent = titular(nuevas.length)
  lista.innerHTML = nuevas.slice(0, aLaVista).join('')
  resto.innerHTML = nuevas.slice(aLaVista).join('')
  const demas = nuevas.length - aLaVista
  const plegadas = seccion.querySelector('details')!
  plegadas.hidden = demas < 1
  plegadas.querySelector('summary')!.textContent =
    demas === 1
      ? ca
        ? 'Mostra’n una més'
        : 'Ver una más'
      : ca
        ? `Mostra’n ${demas} més`
        : `Ver otras ${demas}`
  seccion.hidden = false
}

export async function alternar() {
  if (leerVisita()) {
    guardarVisita()
    seccion.hidden = true
    return pintarBoton(false)
  }
  const [[hasta]] = await pedir()
  if (guardarVisita({ desde: hasta, hasta, dia: hoy() })) pintarBoton(true)
  else
    pintarBoton(
      false,
      ca
        ? 'El navegador no permet desar res. Comprova si estàs en mode privat.'
        : 'Tu navegador no permite guardar nada. Revisa si estás en modo privado.',
    )
}
