import { expect, test } from 'bun:test'
import { ejeMensual, tramoAnual, vecesAnterior } from '../src/data/aepd-formato'
import { iniciarGraficas } from '../src/graficas'
import { $, delServidor } from './navegador'

/** Un valor por mes desde enero de `desde` hasta `hasta`. */
function meses(desde: number, hasta: string, valor = 100) {
  const [anio, mes] = hasta.split('-').map(Number)
  return Array.from({ length: (anio - desde) * 12 + mes }, (_, i) => ({
    periodo: `${desde + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`,
    valor,
  }))
}

test('el eje llega a diciembre para que quepa el rótulo del año nuevo', () => {
  expect(ejeMensual(meses(2022, '2026-12')).huecos).toBe(60)
  expect(ejeMensual(meses(2022, '2027-01')).huecos).toBe(72)
  expect(ejeMensual(meses(2022, '2027-01')).mensual).toHaveLength(61)
  expect(ejeMensual(meses(2022, '2027-12')).huecos).toBe(72)
})

test('la gráfica muestra siete años como mucho', () => {
  const { mensual, huecos } = ejeMensual(meses(2019, '2027-01'))
  expect(mensual[0].periodo).toBe('2021-01')
  expect(mensual.at(-1)!.periodo).toBe('2027-01')
  expect(huecos).toBe(84)
})

test('en las páginas, el último año ocupa doce huecos', async () => {
  for (const ruta of ['/', '/estadisticas/', '/cve/', '/ca/cve/']) {
    const pagina = await delServidor(ruta)
    const grafica = $('.columnas', pagina)
    const ultimo = [...grafica.querySelectorAll('.year')].at(-1)!
    const sitio = 100 - parseFloat(ultimo.getAttribute('x')!)
    expect(sitio).toBeCloseTo(1200 / Number(grafica.dataset.huecos), 1)
  }
})

test('el puntero no muestra enero sobre los meses futuros y el teclado termina en enero', () => {
  const grafica = document.createElement('div')
  grafica.className = 'columnas'
  grafica.dataset.huecos = '12'
  grafica.innerHTML = '<svg><rect data-m="2027-01" data-v="27"></rect></svg><output hidden></output>'
  grafica.getBoundingClientRect = () => new DOMRect(0, 0, 360, 240)
  document.body.append(grafica)
  try {
    iniciarGraficas()
    const lectura = $<HTMLOutputElement>('output', grafica)
    grafica.dispatchEvent(new PointerEvent('pointermove', { clientX: 15 }))
    expect(lectura.hidden).toBe(false)
    grafica.dispatchEvent(new PointerEvent('pointermove', { clientX: 45 }))
    expect(lectura.hidden).toBe(true)
    grafica.dispatchEvent(new KeyboardEvent('keydown', { key: 'End' }))
    expect(lectura.hidden).toBe(false)
    expect(lectura.textContent).toContain('enero de 2027')
  } finally {
    grafica.remove()
  }
})

test('solo compara si hay una base y el multiplicador redondeado supera uno', () => {
  expect(vecesAnterior(27, 0)).toBeUndefined()
  expect(vecesAnterior(27, 1200)).toBeUndefined()
  expect(vecesAnterior(1201, 1200)).toBeUndefined()
  expect(vecesAnterior(1260, 1200)).toBe(1.05)
  expect(vecesAnterior(3000, 1200)).toBe(2.5)
})

test('en enero no dice «de enero a enero»', () => {
  expect(tramoAnual('2026-11')).toBe('de enero a noviembre de 2026')
  expect(tramoAnual('2026-12', true)).toBe('de gener a desembre del 2026')
  expect(tramoAnual('2027-01')).toBeUndefined()
  expect(tramoAnual('2027-01', true)).toBeUndefined()
})
