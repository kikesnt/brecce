// Genera la migración SQL que entiende brechas.es (mismas tablas y restricciones que muestra/).

import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  normalizarExpuestos,
  normalizarSector,
  riesgoDe,
  sumarDias,
} from './reglas.mjs'

export function sqlTexto(v) {
  if (v === null || v === undefined) return 'NULL'
  return "'" + String(v).replaceAll("'", "''") + "'"
}

export function sqlNumero(v) {
  return v === null || v === undefined || Number.isNaN(Number(v)) ? 'NULL' : String(Number(v))
}

/** id de empresa: solo [a-z0-9], como exige el CHECK de la tabla. */
export function slugId(nombre, usados = new Map()) {
  let base = String(nombre)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
  if (!base) {
    let h = 0
    for (const ch of String(nombre)) h = (h * 31 + ch.codePointAt(0)) >>> 0
    base = 'empresa' + h.toString(36)
  }
  base = base.slice(0, 40)
  let id = base
  let n = 2
  while (usados.has(id) && usados.get(id) !== nombre) {
    id = base.slice(0, 36) + n
    n++
  }
  return id
}

function recortar(s, max) {
  const t = String(s || '').replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  const corte = t.slice(0, max - 1)
  const ultimo = corte.lastIndexOf(' ')
  return (ultimo > max * 0.6 ? corte.slice(0, ultimo) : corte).trimEnd() + '…'
}

function limpiarFuente(c) {
  const t = String(c.titulo || '').replace(/\s+/g, ' ').trim()
  return c.medio ? `${c.medio} · ${t}`.slice(0, 140) : t.slice(0, 140)
}

/** Convierte extracción + candidato en la ficha normalizada que se inserta. */
export function construirFicha(ext, candidato, { citasValidas = [], hoy, confirmado, empresasUsadas = new Map(), cfg = {} }) {
  // «Acme S.p.A.» y «Acme» son la misma empresa.
  const nombre = String(ext.empresa).trim().replace(/[\s,]+(s\.?\s?p\.?\s?a|s\.?r\.?l|s\.a|inc|ltd|gmbh)\.?$/i, '')
  const expuestos = normalizarExpuestos(ext.expuestos)
  const prefijo = cfg.sinConfirmar || 'Sin confirmar.'
  let datos = String(ext.datos || '').trim()
  if (!confirmado && !datos.toLowerCase().startsWith(prefijo.toLowerCase()) && !/^sin confirmar/i.test(datos)) {
    datos = datos ? `${prefijo} ${datos}` : `${prefijo} ${cfg.datosSinConfirmar || 'No hay datos afectados confirmados.'}`
  }
  if (confirmado) datos = datos.replace(/^(sin confirmar|non confermato|non confermare|no confirmado)[.,:;\s-]*/i, '').trim()
  const fecha = ext.fecha
  const revision = fecha > hoy ? fecha : hoy
  return {
    empresa: {
      id: slugId(nombre, empresasUsadas),
      nombre,
      sector: normalizarSector(ext.sector),
    },
    fecha,
    riesgo: riesgoDe(expuestos),
    resumen: recortar(ext.resumen || ext.titulo, 60),
    titulo: recortar(ext.titulo, 90),
    hechos: String(ext.hechos || '').trim(),
    datos: datos.slice(0, 1200),
    respuesta: String(ext.respuesta || cfg.respuestaDesconocida || 'No hay una respuesta pública conocida de la entidad.').trim().slice(0, 800),
    consejo: String(ext.consejo || cfg.consejoBase || 'Cambia las contraseñas reutilizadas y desconfía de mensajes que citen datos tuyos.').trim().slice(0, 600),
    revision,
    revisar: confirmado ? null : sumarDias(revision, 7),
    expuestos,
    confirmado,
    fuentes: [
      {
        orden: 0,
        titulo: limpiarFuente(candidato),
        url: candidato.url,
      },
    ],
    citasValidas,
  }
}

export function sentenciasFicha(ficha) {
  const e = ficha.empresa
  const filas = []
  filas.push(
    `INSERT OR IGNORE INTO empresas (id, nombre, sector, ibex35, gran_empresa, publica, participacion_publica, privacidad) VALUES (${[
      sqlTexto(e.id),
      sqlTexto(e.nombre),
      sqlTexto(e.sector),
      'NULL',
      '0',
      'NULL',
      'NULL',
      'NULL',
    ].join(', ')});`
  )
  const brechaCols = [
    'empresa', 'fecha', 'riesgo', 'resumen', 'titulo', 'hechos', 'datos', 'respuesta', 'consejo',
    'revision', 'revisar', 'expuestos', 'incidente', 'deteccion', 'aviso', 'origen', 'proveedor_anonimo',
    'anadida', 'destacados',
  ]
  const brechaVals = [
    sqlTexto(e.id),
    sqlTexto(ficha.fecha),
    sqlTexto(ficha.riesgo),
    sqlTexto(ficha.resumen),
    sqlTexto(ficha.titulo),
    sqlTexto(ficha.hechos),
    sqlTexto(ficha.datos),
    sqlTexto(ficha.respuesta),
    sqlTexto(ficha.consejo),
    sqlTexto(ficha.revision),
    sqlTexto(ficha.revisar),
    sqlTexto(ficha.expuestos.join(',')),
    'NULL', 'NULL', 'NULL', 'NULL', '0',
    // Fecha fija: si queda NULL, cada compilación la rellena con su hora y todo sale como nuevo.
    sqlTexto(new Date().toISOString().slice(0, 19) + 'Z'), 'NULL',
  ]
  filas.push(
    `INSERT OR IGNORE INTO brechas (${brechaCols.join(', ')}) VALUES (${brechaVals.join(', ')});`
  )
  for (const f of ficha.fuentes) {
    if (!f.url || !/^https?:\/\//.test(f.url)) continue
    filas.push(
      `INSERT OR IGNORE INTO fuentes (empresa, fecha, orden, titulo, url) VALUES (${[
        sqlTexto(e.id), sqlTexto(ficha.fecha), sqlNumero(f.orden), sqlTexto(f.titulo), sqlTexto(f.url),
      ].join(', ')});`
    )
  }
  return filas
}

export function siguienteNumero(dir) {
  if (!existsSync(dir)) return 1
  let max = 0
  for (const f of readdirSync(dir)) {
    const m = f.match(/^(\d+)_.*\.sql$/)
    if (m) max = Math.max(max, Number(m[1]))
  }
  return max + 1
}

export function escribirMigracion({ dir, fichas, hoy, sufijo = '' }) {
  mkdirSync(dir, { recursive: true })
  const numero = siguienteNumero(dir)
  const nombre = `${String(numero).padStart(4, '0')}_auto_${hoy.replaceAll('-', '')}${sufijo}.sql`
  const lineas = [
    `-- Generado automáticamente por ingesta/ el ${hoy}.`,
    `-- Fichas: ${fichas.length}. Revisa las fuentes enlazadas antes de desplegar si algo no cuadra.`,
    '',
  ]
  for (const ficha of fichas) {
    lineas.push(`-- ${ficha.empresa.nombre} (${ficha.fecha}) · ${ficha.confirmado ? 'confirmado' : 'sin confirmar'} · riesgo ${ficha.riesgo}`)
    lineas.push(...sentenciasFicha(ficha))
    lineas.push('')
  }
  const ruta = join(dir, nombre)
  writeFileSync(ruta, lineas.join('\n'))
  return { ruta, nombre, numero }
}
