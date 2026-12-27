// Marca en la portada y en las listas las brechas añadidas desde la última visita.
// El archivo es igual para todos y se compara aquí: la fecha de la visita no sale del navegador.
type Alta = [alta: number, fila: string]

const ca = document.documentElement.lang === 'ca'
const resultados = document.getElementById('resultados')!
// Se guarda ya: al buscar desde la portada, otra lista ocupa su lugar.
const lista = document.getElementById('brechas')!
const maximoSumadas = 10

const ficha = (fila: Element) => fila.getAttribute('href')
const dia = (fila: Element) => fila.querySelector('time')!.dateTime

/** Añade al final de la portada las que no están en ella por ser de un aviso anterior. Sigue por fecha. */
function sumar(filas: HTMLAnchorElement[]) {
  const presentes = new Set([...lista.querySelectorAll('a.row')].map(ficha))
  const ausentes = filas.filter((fila) => !presentes.has(ficha(fila))).slice(0, maximoSumadas)
  lista.append(...ausentes.sort((a, b) => dia(b).localeCompare(dia(a))))
}

export async function mostrar(desde: number, portada: boolean) {
  const res = await fetch(`${ca ? '/ca' : ''}/datos/novedades.json?v=${import.meta.env.BRECHAS_BUILD}`)
  if (!res.ok) return
  const altas: Alta[] = await res.json()
  const plantilla = document.createElement('template')
  plantilla.innerHTML = altas
    .filter(([alta]) => alta > desde)
    .map(([, fila]) => fila)
    .join('')
  const filas = [...plantilla.content.querySelectorAll('a')]
  const nuevas = new Set(filas.map(ficha))
  const marcar = () => {
    for (const fila of resultados.querySelectorAll('a.row')) {
      if (!nuevas.has(ficha(fila)) || fila.querySelector('.nueva')) continue
      const marca = document.createElement('span')
      marca.className = 'nueva'
      marca.textContent = ca ? 'Nova' : 'Nueva'
      fila.querySelector('.nombre')!.append(' ', marca)
    }
  }
  if (portada) sumar(filas)
  marcar()
  // Al buscar, filtrar u ordenar se pintan otras filas.
  new MutationObserver(marcar).observe(resultados, { childList: true })
}
