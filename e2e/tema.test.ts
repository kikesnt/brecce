import { beforeAll, expect, test } from 'bun:test'
import { codigoTema } from '../src/data/tema'
import { $, abrir } from './navegador'

const tema = () => document.documentElement.dataset.tema
const sistema = () => (matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro')

// happy-dom no ejecuta los scripts del HTML.
beforeAll(async () => {
  localStorage.removeItem('tema')
  await abrir('/criterios/')
  new Function(codigoTema)()
})

test('día y noche se guardan; auto lo olvida y sigue al sistema', () => {
  const inicial = sistema()
  expect(tema()).toBe(inicial)

  for (const modo of ['claro', 'oscuro']) {
    $(`#tema [data-modo="${modo}"]`).click()
    expect(tema()).toBe(modo)
    expect(localStorage.getItem('tema')).toBe(modo)
    expect($(`#tema [data-modo="${modo}"]`).getAttribute('aria-pressed')).toBe('true')
  }

  $('#tema [data-modo="auto"]').click()
  expect(tema()).toBe(inicial)
  expect(localStorage.getItem('tema')).toBeNull()
})
