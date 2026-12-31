// Estado persistente para no reprocesar URLs ni duplicar fichas.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const VACIO = { urls: {}, fichas: {}, empresas: {}, revision: {} }

export function leerEstado(ruta) {
  if (!existsSync(ruta)) return structuredClone(VACIO)
  try {
    return { ...structuredClone(VACIO), ...JSON.parse(readFileSync(ruta, 'utf8')) }
  } catch {
    return structuredClone(VACIO)
  }
}

export function guardarEstado(ruta, estado) {
  mkdirSync(dirname(ruta), { recursive: true })
  writeFileSync(ruta, JSON.stringify(estado, null, 2) + '\n')
}
