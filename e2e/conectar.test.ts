import { beforeAll, expect, spyOn, test, vi } from 'bun:test'
import { $, abrir, hasta } from './navegador'

beforeAll(() => abrir('/conectar/'))

test('anuncia que se ha copiado aunque el botón tenga aria-label', async () => {
  const boton = $('[data-copiar="direccion-claude"]')
  const estado = $('#estado')
  expect(estado.getAttribute('role')).toBe('status')
  expect(estado.textContent).toBe('')
  boton.click()
  await hasta(() => estado.textContent === 'Texto copiado')
  expect(boton.textContent).toBe('Texto copiado')
  expect(boton.getAttribute('aria-label')).toBe('Copiar la dirección')
  expect(await navigator.clipboard.readText()).toBe($('#direccion-claude').textContent!)
})

test('anuncia que hay que copiarlo a mano si el navegador no deja', async () => {
  using escribir = spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('Sin permiso'))
  $('[data-copiar="codex"]').click()
  await hasta(() => $('#estado').textContent === 'Cópialo a mano')
  expect(escribir).toHaveBeenCalledTimes(1)
})

test('el primer botón no borra el aviso de una copia posterior', async () => {
  vi.useFakeTimers()
  try {
    const estado = $('#estado')
    $('[data-copiar="direccion-claude"]').click()
    await vi.advanceTimersByTimeAsync(1000)
    expect(estado.textContent).toBe('Texto copiado')
    $('[data-copiar="direccion-chatgpt"]').click()
    await vi.advanceTimersByTimeAsync(1500)
    expect(estado.textContent).toBe('Texto copiado')
    await vi.advanceTimersByTimeAsync(1000)
    expect(estado.textContent).toBe('')
  } finally {
    vi.useRealTimers()
  }
})
