import { expect, test } from 'bun:test'
import { $, abrir, hasta } from './navegador'

test('en la lista completa marca las nuevas, pero no la cuenta como visita', async () => {
  const altas = (await (
    await fetch(new URL('/ca/datos/novedades.json', process.env.E2E_URL))
  ).json()) as [number, string][]
  const guardada = JSON.stringify({ desde: 1, hasta: altas[7][0], dia: new Date(0).toDateString() })
  localStorage.setItem('novedades', guardada)
  await abrir('/ca/bretxes/')
  await hasta(() => $('.nueva'))
  expect(
    [...document.querySelectorAll('a.row:has(.nueva)')].map((a) => a.getAttribute('href')!).toSorted(),
  ).toEqual(
    altas
      .slice(0, 7)
      .map(([, fila]) => /href="(.*?)"/.exec(fila)![1])
      .toSorted(),
  )
  expect(localStorage.getItem('novedades')).toBe(guardada)
})
