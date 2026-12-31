import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const aqui = dirname(fileURLToPath(import.meta.url))

export const PAISES = ['peru', 'brasil', 'italia', 'alemania']

/** Lee un .env sencillo (CLAVE=valor) sin dependencias; no pisa variables ya definidas. */
function leerEnv(ruta) {
  if (!existsSync(ruta)) return {}
  const salida = {}
  for (const linea of readFileSync(ruta, 'utf8').split('\n')) {
    const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m) salida[m[1]] = m[2].replace(/^['"]|['"]$/g, '')
  }
  return salida
}

/** Clave de OpenRouter: variable de entorno, .env del repo o ~/.config/brecce/openrouter.key */
function leerApiKey() {
  if (process.env.LLM_API_KEY || process.env.OPENROUTER_API_KEY) {
    return process.env.LLM_API_KEY || process.env.OPENROUTER_API_KEY
  }
  const delEnv = leerEnv(join(aqui, '..', '.env'))
  if (delEnv.OPENROUTER_API_KEY || delEnv.LLM_API_KEY) return delEnv.LLM_API_KEY || delEnv.OPENROUTER_API_KEY
  const rutaClave = join(homedir(), '.config', 'brecce', 'openrouter.key')
  if (existsSync(rutaClave)) return readFileSync(rutaClave, 'utf8').trim()
  return ''
}

/** Carga la configuración del país y las variables de entorno del LLM. */
export function cargarConfig(pais = process.env.PAIS || 'peru') {
  const ruta = join(aqui, 'paises', `${pais}.json`)
  if (!existsSync(ruta)) throw new Error(`País desconocido: ${pais}. Elige: ${PAISES.join(', ')}`)
  const cfg = JSON.parse(readFileSync(ruta, 'utf8'))
  const entorno = leerEnv(join(aqui, '..', '.env'))
  return {
    ...cfg,
    pais,
    llm: {
      baseUrl: (process.env.LLM_BASE_URL || entorno.LLM_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/+$/, ''),
      apiKey: leerApiKey(),
      model: process.env.LLM_MODEL || entorno.LLM_MODEL || cfg.llmModel || 'openai/gpt-4o-mini',
    },
    hibpKey: process.env.HIBP_API_KEY || entorno.HIBP_API_KEY || '',
  }
}

/** Ruta por defecto dentro del repo. */
export function rutaRepo(...partes) {
  return join(aqui, '..', ...partes)
}
