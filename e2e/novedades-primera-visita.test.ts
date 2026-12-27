import { expect, spyOn, test } from 'bun:test'
import { abrir } from './navegador'

test('la primera visita se guarda sin marcar nada ni descargar las novedades', async () => {
  const altas = (await (await fetch(new URL('/datos/novedades.json', process.env.E2E_URL))).json()) as [
    number,
    string,
  ][]
  const peticiones = spyOn(globalThis, 'fetch')
  await abrir('/')
  await Bun.sleep(100)
  expect(
    peticiones.mock.calls.map(([url]) => String(url)).filter((url) => url.includes('novedades')),
  ).toEqual([])
  peticiones.mockRestore()
  expect(document.querySelector('.nueva')).toBeNull()
  const [[ultima]] = altas
  expect(JSON.parse(localStorage.getItem('novedades')!)).toEqual({
    desde: ultima,
    hasta: ultima,
    dia: new Date().toDateString(),
  })
})
