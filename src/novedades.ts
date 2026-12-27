// Marca en la portada y en las listas las brechas añadidas desde la última visita, para quien lo ha pedido.
// El archivo es igual para todos y se compara aquí: la fecha de la visita no sale del navegador.
import { altasCanal } from './data/altas'
import { guardarVisita, leerVisita, visitar } from './data/novedades'

type Alta = [alta: number, fila: string]

const ca = document.documentElement.lang === 'ca'
const t = (es: string, enCatalan: string) => (ca ? enCatalan : es)
const resultados = document.getElementById('resultados')!
// Se guarda ya: al buscar desde la portada, otra lista ocupa su lugar.
const lista = document.getElementById('brechas')!
/** Solo está en la portada. */
const recordar = document.getElementById('recordar')
const maximoSumadas = 10

let nuevas = new Set<string | null>()
/** Las nuevas que no están entre las últimas de la portada porque su aviso es anterior. */
let sumadas: HTMLAnchorElement[] = []

async function pedir(): Promise<Alta[]> {
  const res = await fetch(`${ca ? '/ca' : ''}/datos/novedades.json?v=${import.meta.env.BRECHAS_BUILD}`)
  if (!res.ok) throw new Error('Novedades no disponibles')
  return res.json()
}

const hoy = () => new Date().toDateString()
const ficha = (fila: Element) => fila.getAttribute('href')
const dia = (fila: Element) => fila.querySelector('time')!.dateTime

function marcar() {
  for (const fila of resultados.querySelectorAll('a.row')) {
    const marca = fila.querySelector('.nueva')
    if (!nuevas.has(ficha(fila))) marca?.remove()
    else if (!marca) {
      const nueva = document.createElement('span')
      nueva.className = 'nueva'
      nueva.textContent = t('Nueva', 'Nova')
      fila.querySelector('.nombre')!.append(' ', nueva)
    }
  }
}

function pintarBoton(activado: boolean, nota: string) {
  recordar!.querySelector('button')!.setAttribute('aria-pressed', String(activado))
  recordar!.querySelector('p')!.textContent = nota
}

/** Añade al final de la portada las que no están en ella. La lista sigue ordenada por fecha. */
function sumar(filas: HTMLAnchorElement[]) {
  const presentes = new Set([...lista.querySelectorAll('a.row')].map(ficha))
  const ausentes = filas.filter((fila) => !presentes.has(ficha(fila)))
  sumadas = ausentes.slice(0, maximoSumadas).sort((a, b) => dia(b).localeCompare(dia(a)))
  lista.append(...sumadas)
  // El archivo no lleva más: puede haber otras.
  const alMenos = filas.length < altasCanal ? '' : t('Al menos ', 'Almenys ')
  const cuantas =
    filas.length === 1 ? t('1 añadida', '1 afegida') : filas.length + t(' añadidas', ' afegides')
  const resto =
    ausentes.length > sumadas.length
      ? t(
          ' Las demás están marcadas en la lista completa.',
          ' Les altres estan marcades a la llista completa.',
        )
      : ''
  pintarBoton(
    true,
    alMenos + cuantas + t(' desde tu última visita.', ' des de la darrera visita.') + resto,
  )
}

export async function mostrar() {
  const altas = await pedir()
  const anterior = leerVisita()
  if (!anterior) return
  const visita = visitar(anterior, altas[0][0], hoy())
  // Solo cuentan las visitas a la portada: quien llega a una lista filtrada puede no ver las nuevas.
  if (recordar) guardarVisita(visita)
  const plantilla = document.createElement('template')
  plantilla.innerHTML = altas
    .filter(([alta]) => alta > visita.desde)
    .map(([, fila]) => fila)
    .join('')
  const filas = [...plantilla.content.querySelectorAll('a')]
  if (!filas.length) return
  nuevas = new Set(filas.map(ficha))
  if (recordar) sumar(filas)
  marcar()
  // Al buscar, filtrar u ordenar se pintan otras filas.
  new MutationObserver(marcar).observe(resultados, { childList: true })
}

export async function alternar() {
  if (leerVisita()) {
    guardarVisita()
    nuevas.clear()
    for (const fila of sumadas) fila.remove()
    marcar()
    return pintarBoton(
      false,
      t(
        'Hemos borrado de tu navegador la última visita.',
        'Hem esborrat del navegador la darrera visita.',
      ),
    )
  }
  const [[hasta]] = await pedir()
  if (guardarVisita({ desde: hasta, hasta, dia: hoy() }))
    pintarBoton(
      true,
      t(
        'Cuando vuelvas otro día, las verás marcadas en la lista.',
        'Quan tornis un altre dia, les veuràs marcades a la llista.',
      ),
    )
  else
    pintarBoton(
      false,
      t(
        'Tu navegador no permite guardar nada. Revisa si estás en modo privado.',
        'El navegador no permet desar res. Comprova si estàs en mode privat.',
      ),
    )
}
