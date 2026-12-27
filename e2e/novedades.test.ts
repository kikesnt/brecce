import { beforeAll, expect, test } from 'bun:test'
import { visitar } from '../src/data/novedades'
import { $, abrir, delServidor, hasta } from './navegador'

type Alta = [alta: number, fila: string]
const pedir = async (ruta: string) => (await fetch(new URL(ruta, process.env.E2E_URL))).text()
const altas: Alta[] = []
const guardada = () => JSON.parse(localStorage.getItem('novedades')!)
const enlaces = (selector: string) =>
  [...document.querySelectorAll(selector)].map((a) => a.getAttribute('href'))

beforeAll(async () => {
  altas.push(...(JSON.parse(await pedir('/datos/novedades.json')) as Alta[]))
  // Quien vuelve otro día cuando se han añadido siete fichas.
  localStorage.setItem(
    'novedades',
    JSON.stringify({ desde: 1, hasta: altas[7][0], dia: new Date(0).toDateString() }),
  )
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

test('sin haberlo pedido, la portada no enseña novedades y ofrece el botón', async () => {
  const portada = await delServidor('/')
  expect($('#novedades', portada).hidden).toBe(true)
  expect($('#recordar button', portada).getAttribute('aria-pressed')).toBe('false')
})

test('al volver enseña las añadidas desde la última visita, de la más nueva a la más antigua', async () => {
  await hasta(() => !$('#novedades').hidden)
  expect($('#novedades h2').textContent).toBe('7 brechas añadidas desde tu última visita')
  const nuevas = altas.slice(0, 7).map(([, fila]) => /href="(.*?)"/.exec(fila)![1])
  expect(enlaces('#novedades a.row')).toEqual(nuevas)
  expect(enlaces('#novedades details a.row')).toEqual(nuevas.slice(3))
  expect($('#novedades summary').textContent).toBe('Ver otras 4')
  expect($('#recordar button').getAttribute('aria-pressed')).toBe('true')
  expect(guardada()).toEqual({
    desde: altas[7][0],
    hasta: altas[0][0],
    dia: new Date().toDateString(),
  })
})

test('al desactivarlo borra lo guardado y al pedirlo otra vez empieza desde hoy', async () => {
  const boton = $('#recordar button')
  boton.click()
  await hasta(() => boton.getAttribute('aria-pressed') === 'false')
  expect(localStorage.getItem('novedades')).toBeNull()
  expect($('#novedades').hidden).toBe(true)
  boton.click()
  await hasta(() => boton.getAttribute('aria-pressed') === 'true')
  expect(guardada()).toEqual({
    desde: altas[0][0],
    hasta: altas[0][0],
    dia: new Date().toDateString(),
  })
  expect($('#novedades').hidden).toBe(true)
  expect($('#recordar p').textContent).toBe('Cuando vuelvas otro día, las verás encima de la lista.')
})
