#!/usr/bin/env node
// Pipeline automático: fuentes -> extracción (LLM) -> reglas -> migración SQL.
//
// Uso:
//   PAIS=peru OPENROUTER_API_KEY=... node ingesta/ingesta.mjs
//   PAIS=peru node ingesta/ingesta.mjs --simulado        (sin red ni IA, para probar)
//   --max 8 --salida migrations --estado ingesta/estado.json

import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cargarConfig, rutaRepo } from './config.mjs'
import { recolectar, normalizarTitulo } from './fuentes.mjs'
import { descargarTexto } from './articulo.mjs'
import { extraerConLLM, mismoIncidente, verificarCitas } from './extraer.mjs'
import { decidirPublicacion, fechaValida } from './reglas.mjs'
import { construirFicha, escribirMigracion } from './sql.mjs'
import { guardarEstado, leerEstado } from './estado.mjs'
import { guardarLogo } from './logo.mjs'

const aqui = dirname(fileURLToPath(import.meta.url))

function parsearArgs(argv) {
  const args = { simulado: false, max: 8, salida: null, estado: null, hoy: new Date().toISOString().slice(0, 10) }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--simulado') args.simulado = true
    else if (a === '--max') args.max = Number(argv[++i]) || 8
    else if (a === '--salida') args.salida = argv[++i]
    else if (a === '--estado') args.estado = argv[++i]
    else if (a === '--hoy') args.hoy = argv[++i]
  }
  return args
}

function claveFicha(empresa, fecha) {
  return normalizarTitulo(empresa).replaceAll(' ', '') + '|' + fecha
}

async function cargarSimulado(pais) {
  const dir = join(aqui, 'fixtures', pais)
  return JSON.parse(readFileSync(join(dir, 'casos.json'), 'utf8'))
}

export async function ejecutar({ pais = process.env.PAIS || 'peru', simulado = false, max = 8, salida, estado: rutaEstado, hoy, comparar, casos: dados } = {}) {
  const cfg = cargarConfig(pais)
  const args = { salida: salida || rutaRepo('migrations'), estado: rutaEstado || join(aqui, 'estado.json'), hoy }
  const estado = leerEstado(args.estado)
  // En simulado no hay IA: una fecha cercana cuenta como el mismo ataque.
  comparar ??= simulado ? async () => 'si' : mismoIncidente
  const empresasUsadas = new Map(Object.entries(estado.empresas))

  // La carga histórica llega con el texto y la extracción ya hechos.
  const casos = dados
    ?? (simulado
    ? await cargarSimulado(pais)
    : (await recolectar(cfg))
        .filter((c) => !estado.urls[c.url])
        .slice(0, max)
        .map((c) => ({ candidato: c })))

  const resumen = { pais, revisados: 0, publicados: 0, revision: 0, descartados: 0, fichas: [], migracion: null }

  for (const caso of casos) {
    const c = caso.candidato
    resumen.revisados++
    let texto, ext
    if (simulado || dados) {
      texto = caso.texto
      ext = caso.extraccion
    } else {
      try {
        const descargado = await descargarTexto(c.url)
        texto = descargado.texto
      } catch (e) {
        estado.urls[c.url] = { estado: 'error_descarga', detalle: String(e.message || e), fecha: args.hoy }
        resumen.descartados++
        continue
      }
      if (texto.length < 300) {
        estado.urls[c.url] = { estado: 'descartado', motivos: ['texto_corto'], fecha: args.hoy }
        resumen.descartados++
        continue
      }
      if (!cfg.llm.apiKey) throw new Error('Falta OPENROUTER_API_KEY (o LLM_API_KEY) para el modo real')
      try {
        ext = await extraerConLLM({ titulo: c.titulo, url: c.url, texto, cfg })
      } catch (e) {
        estado.urls[c.url] = { estado: 'error_llm', detalle: String(e.message || e).slice(0, 200), fecha: args.hoy }
        resumen.descartados++
        continue
      }
    }

    const citasValidas = verificarCitas(ext.citas, texto)
    const decision = decidirPublicacion(ext, { citasValidas, hoy: args.hoy, soloPais: cfg.soloPais })
    estado.urls[c.url] = { estado: decision.accion, motivos: decision.motivos, fecha: args.hoy }
    if (decision.accion !== 'publicar') {
      resumen[decision.accion === 'revision' ? 'revision' : 'descartados']++
      continue
    }
    const ficha = construirFicha(ext, c, {
      citasValidas,
      hoy: args.hoy,
      confirmado: decision.confirmado,
      empresasUsadas,
      cfg,
    })
    // Varios medios cuentan el mismo ataque con fechas distintas: se comparan antes de publicar.
    const previas = Object.values(estado.fichas).filter(
      // «a2a» y «a2aenergia» pueden ser la misma empresa: si un nombre empieza por el otro, se compara.
      (f) =>
        (f.empresa.startsWith(ficha.empresa.id) || ficha.empresa.id.startsWith(f.empresa)) &&
        Math.abs(Date.parse(f.fecha) - Date.parse(ficha.fecha)) <= 45 * 864e5,
    )
    if (previas.length) {
      // La misma empresa y fecha no admiten dos fichas.
      const mismo = previas.some((f) => f.empresa === ficha.empresa.id && f.fecha === ficha.fecha)
        ? 'si'
        : await comparar({ previas, texto, cfg }).catch(() => 'duda')
      if (mismo !== 'no') {
        estado.urls[c.url] = { estado: mismo === 'si' ? 'duplicado' : 'revision', motivos: ['ataque_ya_publicado'], fecha: args.hoy }
        resumen[mismo === 'si' ? 'descartados' : 'revision']++
        continue
      }
    }
    empresasUsadas.set(ficha.empresa.id, ficha.empresa.nombre)
    if (!simulado) await guardarLogo({ ...ficha.empresa, web: ext.web }, { dir: rutaRepo('public', 'logos') })
    estado.fichas[claveFicha(ficha.empresa.nombre, ficha.fecha)] = { empresa: ficha.empresa.id, fecha: ficha.fecha, confirmado: ficha.confirmado, url: c.url, hechos: ficha.hechos }
    resumen.fichas.push(ficha)
    resumen.publicados++
  }

  if (resumen.fichas.length) {
    resumen.migracion = escribirMigracion({ dir: args.salida, fichas: resumen.fichas, hoy: args.hoy })
    estado.empresas = Object.fromEntries(empresasUsadas)
    guardarEstado(args.estado, estado)
  } else {
    guardarEstado(args.estado, estado)
  }
  return resumen
}

async function main() {
  const args = parsearArgs(process.argv.slice(2))
  const resumen = await ejecutar({ ...args, salida: args.salida ? resolve(args.salida) : undefined, estado: args.estado ? resolve(args.estado) : undefined })
  console.log(`[${resumen.pais}] revisados=${resumen.revisados} publicados=${resumen.publicados} revision=${resumen.revision} descartados=${resumen.descartados}`)
  for (const f of resumen.fichas) {
    console.log(`  + ${f.empresa.nombre} (${f.fecha}) · ${f.riesgo} · ${f.confirmado ? 'confirmado' : 'sin confirmar'} · ${f.titulo}`)
  }
  if (resumen.migracion) console.log(`Migración: ${resumen.migracion.ruta}`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e)
    process.exit(1)
  })
}
