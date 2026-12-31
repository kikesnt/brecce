#!/usr/bin/env node
// Carga de brechas pasadas desde los archivos de medios con WordPress. No publica: escribe en --carpeta.
//   node ingesta/historico.mjs --desde 2026-10-01 --carpeta /tmp/historico [--contar]
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cargarConfig, rutaRepo } from './config.mjs'
import { descargarTexto } from './articulo.mjs'
import { extraerConLLM, mismoIncidente } from './extraer.mjs'
import { decodificarEntidades, normalizarTitulo } from './fuentes.mjs'
import { ejecutar } from './ingesta.mjs'

const SITIOS = ['cybersecitalia.it', 'punto-informatico.it', 'datamanager.it', 'bitmat.it', 'redhotcyber.com', 'webnews.it', 'tecnoandroid.it', 'key4biz.it', 'cybersecurity360.it', 'agendadigitale.eu', 'insicurezzadigitale.com', 'ilsoftware.it', 'futuroprossimo.it']
const TERMINOS = ['data breach', 'violazione dati', 'attacco hacker', 'dati rubati']
const INTERESA = /data ?breach|violazion|violat|hacker|hackerat|attacco informatico|ransomware|furto di dati|dati rubati|espost|trafugat|sanzion|multa/i

const arg = (n, d) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : d)
const desde = arg('--desde', '2026-10-01')
const hasta = arg('--hasta', '')
const carpeta = arg('--carpeta', '/tmp/historico')

async function buscar() {
  const vistos = new Map()
  await Promise.all(SITIOS.map(async (sitio) => {
    for (const termino of TERMINOS) {
      for (let pagina = 1; pagina <= 20; pagina++) {
        const url = `https://www.${sitio}/wp-json/wp/v2/posts?search=${encodeURIComponent(termino)}&after=${desde}T00:00:00${hasta ? `&before=${hasta}T23:59:59` : ''}&per_page=100&page=${pagina}&_fields=date,link,title`
        try {
          const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(30000) })
          const lista = await res.json()
          if (!Array.isArray(lista)) break
          for (const p of lista) {
            const titulo = decodificarEntidades(p.title.rendered)
            if (INTERESA.test(titulo)) vistos.set(normalizarTitulo(titulo), { titulo, url: p.link, medio: sitio, fecha: p.date.slice(0, 10) })
          }
          if (lista.length < 100) break
        } catch {
          break
        }
      }
    }
  }))
  return [...vistos.values()].sort((a, b) => a.fecha.localeCompare(b.fecha))
}

const cfg = { ...cargarConfig('italia'), soloReconocidas: true }
mkdirSync(carpeta, { recursive: true })
const estado = join(carpeta, 'estado.json')
if (!existsSync(estado)) copyFileSync(rutaRepo('ingesta', 'estado.json'), estado)
const vistas = JSON.parse(readFileSync(estado, 'utf8')).urls
const candidatos = (await buscar()).filter((c) => !vistas[c.url])
console.log('candidatos', candidatos.length)
if (process.argv.includes('--contar')) {
  writeFileSync(join(carpeta, 'candidatos.json'), JSON.stringify(candidatos))
  process.exit()
}
if (!cfg.llm.apiKey) throw new Error('Falta la clave de OpenRouter')

const casos = new Array(candidatos.length)
let siguiente = 0, errores = 0
await Promise.all(Array.from({ length: 8 }, async () => {
  while (siguiente < candidatos.length) {
    const i = siguiente++
    const c = candidatos[i]
    try {
      const { texto } = await descargarTexto(c.url)
      if (texto.length < 300) continue
      const extraccion = await extraerConLLM({ titulo: c.titulo, url: c.url, texto: `Data di pubblicazione: ${c.fecha}\n${texto}`, cfg })
      if (extraccion.reconocida === true) casos[i] = { candidato: c, texto, extraccion }
    } catch {
      errores++
    }
    if (i % 100 === 0) console.log('leídas', i)
  }
}))
const reconocidas = casos.filter(Boolean)
console.log('reconocidas', reconocidas.length, 'errores', errores)
const resumen = await ejecutar({ pais: 'italia', casos: reconocidas, comparar: ({ previas, texto }) => mismoIncidente({ previas, texto, cfg }), salida: join(carpeta, 'migrations'), estado, hoy: new Date().toISOString().slice(0, 10) })
console.log('publicables', resumen.publicados, 'revision', resumen.revision, 'descartadas', resumen.descartados)
for (const f of resumen.fichas) console.log(`${f.fecha} | ${f.empresa.nombre} | ${f.titulo}`)
