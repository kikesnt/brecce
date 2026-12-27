import { beforeAll, expect, test } from 'bun:test'
import { visitar } from '../src/data/novedades'
import { $, abrir, delServidor, escribir, hasta } from './navegador'

type Alta = [alta: number, fila: string]
const pedir = async (ruta: string) => (await fetch(new URL(ruta, process.env.E2E_URL))).text()
const altas: Alta[] = []
const guardada = () => JSON.parse(localStorage.getItem('novedades')!)
const enlaces = (selector: string, raiz: ParentNode = document) =>
  [...raiz.querySelectorAll(selector)].map((a) => a.getAttribute('href')!)
/** Las siete añadidas desde la visita anterior. */
const nuevas = () => altas.slice(0, 7).map(([, fila]) => /href="(.*?)"/.exec(fila)![1])
let ultimas: string[]

beforeAll(async () => {
  altas.push(...(JSON.parse(await pedir('/datos/novedades.json')) as Alta[]))
  // Quien vuelve otro día cuando se han añadido siete fichas.
  localStorage.setItem(
    'novedades',
    JSON.stringify({ desde: 1, hasta: altas[7][0], dia: new Date(0).toDateString() }),
  )
  ultimas = enlaces('#brechas a.row', await delServidor('/'))
  await abrir('/')
})

test('una visita dura un día y la siguiente empieza donde acabó', () => {
  const lunes = visitar({ desde: 3, hasta: 8, dia: 'domingo' }, 12, 'lunes')
  expect(lunes).toEqual({ desde: 8, hasta: 12, dia: 'lunes' })
  // Al recargar, las novedades siguen ahí y se suman las que se añadan ese día.
  expect(visitar(lunes, 14, 'lunes')).toEqual({ desde: 8, hasta: 14, dia: 'lunes' })
  expect(visitar(lunes, 12, 'martes')).toEqual({ desde: 12, hasta: 12, dia: 'martes' })
})

test('si el registro se numera de nuevo, no se queda sin novedades para siempre', () => {
  expect(visitar({ desde: 800, hasta: 900, dia: 'lunes' }, 40, 'martes').desde).toBe(40)
})

test('el archivo lleva las mismas fichas que el RSS y en el mismo orden, en los dos idiomas', async () => {
  for (const base of ['', '/ca']) {
    const rss = [...(await pedir(base + '/rss.xml')).matchAll(/<guid isPermaLink="true">(.*?)<\/guid>/g)]
    const filas = JSON.parse(await pedir(base + '/datos/novedades.json')) as Alta[]
    expect(filas.map(([, fila]) => /href="(.*?)"/.exec(fila)![1])).toEqual(
      rss.map(([, url]) => new URL(url).pathname),
    )
    expect(filas.map(([alta]) => alta)).toEqual(filas.map(([alta]) => alta).toSorted((a, b) => b - a))
  }
})

test('sin haberlo pedido, la portada no marca ninguna y ofrece el botón', async () => {
  const portada = await delServidor('/')
  expect(enlaces('a.row:has(.nueva)', portada)).toEqual([])
  expect($('#recordar button', portada).getAttribute('aria-pressed')).toBe('false')
})

test('al volver marca las añadidas y suma al final las que no están entre las últimas', async () => {
  await hasta(() => $('.nueva'))
  const lista = enlaces('#brechas a.row')
  expect(enlaces('#brechas a.row:has(.nueva)').toSorted()).toEqual(nuevas().toSorted())
  expect(lista.slice(0, ultimas.length)).toEqual(ultimas)
  expect(new Set(lista).size).toBe(lista.length)
  const dias = [...document.querySelectorAll('#brechas time')].map((time) =>
    time.getAttribute('datetime')!,
  )
  expect(dias).toEqual(dias.toSorted().toReversed())
  expect($('#recordar p').textContent).toBe('7 añadidas desde tu última visita.')
  expect($('#recordar button').getAttribute('aria-pressed')).toBe('true')
  expect(guardada()).toEqual({
    desde: altas[7][0],
    hasta: altas[0][0],
    dia: new Date().toDateString(),
  })
})

test('las marca también en los resultados de una búsqueda y al borrarla', async () => {
  const antes = enlaces('#brechas a.row:has(.nueva)')
  const nombre = document.querySelector('.nombre:has(.nueva)')!.firstChild!.textContent!.trim()
  escribir($<HTMLInputElement>('#buscar'), nombre)
  await hasta(() => location.search)
  expect(enlaces('#brechas a.row:has(.nueva)')).toEqual(
    enlaces('#brechas a.row').filter((a) => antes.includes(a)),
  )
  expect(enlaces('#brechas a.row:has(.nueva)').length).toBeGreaterThan(0)
  $('#borrar').click()
  await hasta(() => !location.search)
  expect(enlaces('#brechas a.row:has(.nueva)')).toEqual(antes)
})

test('al desactivarlo borra lo guardado y al pedirlo otra vez empieza desde hoy', async () => {
  const boton = $('#recordar button')
  boton.click()
  await hasta(() => boton.getAttribute('aria-pressed') === 'false')
  expect(localStorage.getItem('novedades')).toBeNull()
  expect(enlaces('a.row:has(.nueva)')).toEqual([])
  expect(enlaces('#brechas a.row')).toEqual(ultimas)
  boton.click()
  await hasta(() => boton.getAttribute('aria-pressed') === 'true')
  expect(guardada()).toEqual({
    desde: altas[0][0],
    hasta: altas[0][0],
    dia: new Date().toDateString(),
  })
  expect(enlaces('a.row:has(.nueva)')).toEqual([])
  expect($('#recordar p').textContent).toBe('Cuando vuelvas otro día, las verás marcadas en la lista.')
})
