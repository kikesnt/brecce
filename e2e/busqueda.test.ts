import { expect, test } from 'bun:test'
import { contiene, normalizar, palabras } from '../src/data/busqueda'

test('ignora la puntuación alrededor de cada palabra', () => {
  expect(palabras('DNI, teléfono')).toEqual(['dni', 'telefono'])
  expect(palabras('dni,teléfono;correo')).toEqual(['dni', 'telefono', 'correo'])
  expect(palabras('BBVA - DNI , correo')).toEqual(['bbva', 'dni', 'correo'])
  expect(palabras('(dni)')).toEqual(['dni'])
  expect(palabras('"Banco Santander"')).toEqual(['banco', 'santander'])
})

test('conserva la puntuación de dentro y las búsquedas que solo tienen símbolos', () => {
  expect(palabras('Red.es c&a')).toEqual(['red.es', 'c&a'])
  expect(palabras('%')).toEqual(['%'])
  expect(palabras(',')).toEqual([','])
})

test('encuentra un nombre con apóstrofo tipográfico escrito con el del teclado', () => {
  expect(contiene(palabras("that's english"))(normalizar('That’s English!'))).toBe(true)
  expect(contiene(palabras('that’s english!'))(normalizar('That’s English!'))).toBe(true)
})

test('encuentra lo mismo con sinónimos, en singular, en plural y en catalán', () => {
  const encuentra = (texto: string, q: string) => contiene(palabras(q))(normalizar(texto))
  for (const q of ['email', 'e-mail', 'correos', 'correo electrónico', 'correus electrònics'])
    expect(encuentra('Nombre, correo y teléfono', q)).toBe(true)
  expect(encuentra('Nombre, correo y teléfono', 'teléfonos emails')).toBe(true)
  expect(encuentra('Nombre y parte de la tarjeta', 'tarjetas de crédito')).toBe(true)
  expect(encuentra('Contrasenyes xifrades', 'contrasenya')).toBe(true)
  expect(encuentra('Tres hospitales', 'hospital')).toBe(true)
  expect(encuentra('Hospital Clínic', 'hospitales')).toBe(true)
  expect(encuentra('Ayuntamiento de Reus', 'ajuntament de reus')).toBe(true)
  expect(encuentra('Universitat de València', 'universidad de valencia')).toBe(true)
})

test('encuentra las instituciones con el nombre en castellano o en catalán', () => {
  const encuentra = (texto: string, q: string) => contiene(palabras(q))(normalizar(texto))
  expect(encuentra('Departament de Salut de Catalunya', 'salud')).toBe(true)
  expect(encuentra('Servei de Salut de les Illes Balears', 'servicio de salud')).toBe(true)
  expect(encuentra('Institut Català de la Salut', 'instituto salud')).toBe(true)
  expect(encuentra('Federació d’Entitats Excursionistes de Catalunya', 'federación')).toBe(true)
  expect(encuentra('Servicio Andaluz de Salud', 'servei salut')).toBe(true)
  expect(encuentra('Datos saludables', 'salut')).toBe(false)
})

test('encuentra los datos y Hacienda con las palabras de cada día', () => {
  const encuentra = (texto: string, q: string) => contiene(palabras(q))(normalizar(texto))
  for (const q of ['móvil', 'número de móvil', 'números de teléfono', 'mòbil'])
    expect(encuentra('Nombre, correo y teléfono', q)).toBe(true)
  expect(encuentra('Nombre y teléfonos móviles', 'teléfono')).toBe(true)
  expect(encuentra('Nombre y dirección', 'domicilio')).toBe(true)
  expect(encuentra('Nom i adreça', 'domicili')).toBe(true)
  for (const q of [
    'iban',
    'cuenta corriente',
    'cuentas bancarias',
    'número de cuenta',
    'número de cuenta bancaria',
    'cuentas corrientes',
    'compte corrent',
  ])
    for (const texto of ['DNI e IBAN', 'Números de cuenta', 'Cuentas corrientes', 'Comptes corrents'])
      expect(encuentra(texto, q)).toBe(true)
  for (const q of [
    'carnet de identidad',
    'número de carnet de identidad',
    'carné de identidad',
    'carnet d’identitat',
  ])
    expect(encuentra('Nombre y DNI', q)).toBe(true)
  for (const q of ['Hacienda', 'AEAT', 'hisenda']) expect(encuentra('Agencia Tributaria', q)).toBe(true)
  expect(encuentra('Agencia Tributaria', 'hacienda iban')).toBe(false)
})

test('el singular tiene que ser una palabra entera', () => {
  expect(contiene(palabras('Sanitas'))('datos sanitarios')).toBe(false)
  expect(contiene(palabras('email'))('nombre y dni')).toBe(false)
})

test('las sugerencias admiten transposiciones y respetan el margen de cambios', async () => {
  const { parecidos } = await import('../src/data/parecidos')
  const empresas = [
    { id: 'ejemplo', nombre: 'Ejemplo' },
    { id: 'flor', nombre: 'Flor' },
  ]
  expect(parecidos('ejemlpo', empresas)).toEqual([empresas[0]])
  expect(parecidos('ejemp', empresas)).toEqual([])
  expect(parecidos('flro', empresas)).toEqual([empresas[1]])
  expect(parecidos('flxx', empresas)).toEqual([])
  expect(parecidos('ejxmplx', empresas)).toEqual([empresas[0]])
  expect(parecidos('eje mplo', empresas)).toEqual([empresas[0]])
})
