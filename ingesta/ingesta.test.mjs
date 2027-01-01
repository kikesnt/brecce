import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ejecutar } from './ingesta.mjs'
import { guardarLogo } from './logo.mjs'
import { verificarCitas } from './extraer.mjs'
import { parsearFeed, deduplicarCandidatos, urlGoogleNews } from './fuentes.mjs'
import { slugId, construirFicha } from './sql.mjs'
import { riesgoDe, normalizarExpuestos, decidirPublicacion, sumarDias } from './reglas.mjs'

const aqui = dirname(fileURLToPath(import.meta.url))

test('simulado: publica 2, deja 1 en revisión y descarta la reivindicación del atacante', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'brechas-auto-'))
  const salida = join(dir, 'migrations')
  const estado = join(dir, 'estado.json')
  const resumen = await ejecutar({ pais: 'peru', simulado: true, salida, estado, hoy: '2026-12-31' })
  assert.equal(resumen.revisados, 4)
  assert.equal(resumen.publicados, 2)
  assert.equal(resumen.revision, 1)
  assert.equal(resumen.descartados, 1)
  assert.match(resumen.migracion.nombre, /^0001_auto_20261231\.sql$/)
  assert.equal(readdirSync(salida).length, 1)

  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync(join(aqui, 'fixtures/esquema.sql'), 'utf8'))
  db.exec(readFileSync(resumen.migracion.ruta, 'utf8'))

  const empresas = db.prepare('SELECT * FROM empresas ORDER BY nombre').all()
  assert.equal(empresas.length, 2)
  assert.deepEqual(empresas.map((e) => e.id), ['clinicasanrafaeldearequipa', 'financieravertientedelperu'])
  assert.equal(empresas.find((e) => e.id === 'financieravertientedelperu').sector, 'Banca')

  const b = db.prepare('SELECT * FROM brechas ORDER BY empresa').all()
  assert.equal(b.length, 2)

  const financiera = b.find((x) => x.empresa === 'financieravertientedelperu')
  assert.equal(financiera.riesgo, 'Alto')
  assert.equal(financiera.expuestos, 'dni,contacto')
  assert.equal(financiera.revisar, null)
  assert.equal(financiera.revision, '2026-12-31')
  assert.doesNotMatch(financiera.datos, /^Sin confirmar/)

  const clinica = b.find((x) => x.empresa === 'clinicasanrafaeldearequipa')
  assert.equal(clinica.riesgo, 'Muy alto')
  assert.equal(clinica.expuestos, 'salud,dni')
  assert.equal(clinica.revisar, '2027-01-07')
  assert.match(clinica.datos, /^Sin confirmar\./)

  const fuentes = db.prepare('SELECT * FROM fuentes').all()
  assert.equal(fuentes.length, 2)
  assert.equal(fuentes[0].url.startsWith('https://'), true)

  // segunda pasada: no debe duplicar nada
  const resumen2 = await ejecutar({ pais: 'peru', simulado: true, salida, estado, hoy: '2026-12-31' })
  assert.equal(resumen2.publicados, 0)
  assert.equal(readdirSync(salida).length, 1)
})

test('simulado Italia: publica en italiano con claves internas del esquema intactas', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'brechas-auto-it-'))
  const resumen = await ejecutar({
    pais: 'italia',
    simulado: true,
    salida: join(dir, 'migrations'),
    estado: join(dir, 'estado.json'),
    hoy: '2026-12-31',
  })
  assert.equal(resumen.publicados, 2)
  assert.equal(resumen.descartados, 1)
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync(join(aqui, 'fixtures/esquema.sql'), 'utf8'))
  db.exec(readFileSync(resumen.migracion.ruta, 'utf8'))
  const banca = db.prepare("SELECT * FROM brechas WHERE empresa = 'bancaauroradeltirreno'").get()
  assert.equal(banca.riesgo, 'Alto')
  assert.equal(banca.expuestos, 'dni,iban,contacto')
  assert.match(banca.titulo, /^Accesso non autorizzato/)
  assert.equal(banca.revisar, null)
  const clinica = db.prepare("SELECT * FROM brechas WHERE empresa = 'clinicasantacrocediverona'").get()
  assert.equal(clinica.riesgo, 'Muy alto')
  assert.match(clinica.datos, /^Non confermato\./)
  assert.equal(clinica.revisar, '2027-01-07')
  const empresa = db.prepare("SELECT * FROM empresas WHERE id = 'bancaauroradeltirreno'").get()
  assert.equal(empresa.sector, 'Banca')
})

test('verificarCitas normaliza espacios, comillas y mayúsculas', () => {
  const texto = 'La entidad asegura que “las contraseñas   y los datos de tarjetas” no se vieron afectados.'
  const ok = verificarCitas(['las contraseñas y los datos de tarjetas no se vieron afectados'], texto)
  assert.equal(ok.length, 1)
  const mal = verificarCitas(['una frase que no existe en la noticia'], texto)
  assert.equal(mal.length, 0)
})

test('riesgo y expuestos según criterio del sitio', () => {
  assert.equal(riesgoDe(normalizarExpuestos(['salud'])), 'Muy alto')
  assert.equal(riesgoDe(normalizarExpuestos(['tarjeta'])), 'Muy alto')
  assert.equal(riesgoDe(normalizarExpuestos(['dni'])), 'Alto')
  assert.equal(riesgoDe(normalizarExpuestos(['contraseña'])), 'Alto')
  assert.equal(riesgoDe(normalizarExpuestos(['correo', 'teléfono'])), 'Medio')
  assert.equal(riesgoDe([]), 'Medio')
  assert.deepEqual(normalizarExpuestos(['salud', 'email', 'desconocido']), ['salud', 'contacto'])
})

test('decidirPublicacion aplica reglas de fuente y confianza', () => {
  const hoy = '2026-12-31'
  const base = { es_brecha: true, empresa: 'ACME', fecha: '2026-12-30', confianza: 0.9 }
  const citas = ['cita válida']
  assert.equal(decidirPublicacion({ ...base, tipo_fuente: 'comunicado_empresa' }, { citasValidas: citas, hoy }).accion, 'publicar')
  assert.equal(decidirPublicacion({ ...base, tipo_fuente: 'comunicado_empresa' }, { citasValidas: citas, hoy }).confirmado, true)
  assert.equal(decidirPublicacion({ ...base, tipo_fuente: 'prensa' }, { citasValidas: citas, hoy }).confirmado, false)
  assert.equal(decidirPublicacion({ ...base, tipo_fuente: 'atacante' }, { citasValidas: citas, hoy }).accion, 'descartar')
  assert.equal(decidirPublicacion({ ...base, tipo_fuente: 'prensa', confianza: 0.5 }, { citasValidas: citas, hoy }).accion, 'revision')
  assert.equal(decidirPublicacion({ ...base, tipo_fuente: 'prensa' }, { citasValidas: [], hoy }).accion, 'revision')
  assert.equal(decidirPublicacion({ ...base, tipo_fuente: 'prensa', fecha: '2026-12-32' }, { citasValidas: citas, hoy }).accion, 'revision')
  assert.equal(decidirPublicacion({ es_brecha: false }, { citasValidas: citas, hoy }).accion, 'descartar')
})

test('parsearFeed entiende RSS de Google News y quita el medio del titular', () => {
  const xml = `<?xml version="1.0"?><rss><channel>
    <item><title>Clínica X sufre filtración de datos - Diario Local</title><link>https://news.google.com/rss/articles/abc</link><pubDate>Tue, 30 Dec 2026 10:00:00 GMT</pubDate><source url="https://diariolocal.pe">Diario Local</source></item>
    <item><title><![CDATA[Banco Y notifica un incidente]]></title><link>https://ejemplo.pe/nota</link></item>
  </channel></rss>`
  const items = parsearFeed(xml, { origen: 'google-news' })
  assert.equal(items.length, 2)
  assert.equal(items[0].titulo, 'Clínica X sufre filtración de datos')
  assert.equal(items[0].medio, 'Diario Local')
  assert.equal(items[1].titulo, 'Banco Y notifica un incidente')
  assert.equal(urlGoogleNews('ciberataque', { hl: 'es-419', gl: 'PE', ceid: 'PE:es-419' }).includes('gl=PE'), true)
  assert.equal(deduplicarCandidatos([...items, items[0]]).length, 2)
})

test('slugId cumple el CHECK [a-z0-9] y evita colisiones', () => {
  assert.equal(slugId('Financiera Vertiente del Perú, S.A.C.'), 'financieravertientedelperusac')
  const usados = new Map([['acme', 'ACME Perú']])
  assert.equal(slugId('ACME', usados), 'acme2')
  assert.equal(slugId('áéíóú'), 'aeiou')
  assert.match(slugId('!!!'), /^[a-z0-9]+$/)
  assert.equal(sumarDias('2026-12-31', 7), '2027-01-07')
})

test('solo país: descarta lo de fuera o sin indicar, y no afecta a otros países', () => {
  const ext = { es_brecha: true, empresa: 'Acme Corp', fecha: '2026-12-30', tipo_fuente: 'autoridad', confianza: 0.9 }
  const opciones = { citasValidas: ['cita literal larga'], hoy: '2026-12-31', soloPais: true }
  assert.deepEqual(decidirPublicacion({ ...ext, en_pais: false }, opciones).motivos, ['fuera_del_pais'])
  assert.deepEqual(decidirPublicacion(ext, opciones).motivos, ['fuera_del_pais'])
  assert.equal(decidirPublicacion({ ...ext, en_pais: true }, opciones).accion, 'publicar')
  assert.equal(decidirPublicacion(ext, { ...opciones, soloPais: false }).accion, 'publicar')
})

test('logo: solo guarda el PNG de una web pública cuyo título coincide', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'brechas-logo-'))
  const png = Buffer.alloc(24)
  png.write('PNG', 1, 'latin1')
  png.writeUInt32BE(64, 16)
  const fetchImpl = async (url) =>
    url.endsWith('.png')
      ? new Response(png)
      : new Response('<title>Acme Italia</title><link rel="icon" href="/i.png">')
  const probar = (id, nombre, web) => guardarLogo({ id, nombre, web }, { dir, fetchImpl })
  assert.equal(await probar('otra', 'Banca Otra', 'acme.it'), false)
  assert.equal(await probar('ip', 'Acme', '127.0.0.1'), false)
  assert.equal(await probar('acme', 'Acme', 'acme.it'), true)
  assert.equal(await probar('acme', 'Acme', 'acme.it'), false)
  assert.deepEqual(readdirSync(dir), ['acme.png'])
})

test('repetidos: no republica la misma empresa en otra fecha cercana y quita la forma jurídica', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'brechas-rep-'))
  const estado = join(dir, 'estado.json')
  const opciones = { pais: 'italia', simulado: true, salida: join(dir, 'migrations'), estado, hoy: '2026-12-31' }
  await ejecutar(opciones)
  const guardado = JSON.parse(readFileSync(estado, 'utf8'))
  for (const f of Object.values(guardado.fichas)) f.fecha = '2026-12-01'
  writeFileSync(estado, JSON.stringify({ ...guardado, urls: {} }))
  assert.equal((await ejecutar(opciones)).publicados, 0)
  writeFileSync(estado, JSON.stringify({ ...guardado, urls: {} }))
  const duda = await ejecutar({ ...opciones, comparar: async () => 'duda' })
  assert.equal(duda.publicados, 0)
  writeFileSync(estado, JSON.stringify({ ...guardado, urls: {} }))
  assert.equal((await ejecutar({ ...opciones, comparar: async () => 'no' })).publicados, 2)
  const ficha = construirFicha({ empresa: 'Acme S.p.A.', fecha: '2026-12-30' }, { url: 'https://a.it' }, { hoy: '2026-12-31' })
  assert.equal(ficha.empresa.id, 'acme')
})

test('un nombre que empieza igual («A2A Energia» tras «A2A») no publica el mismo ataque dos veces', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'brechas-auto-a2a-'))
  const [base] = JSON.parse(readFileSync(join(aqui, 'fixtures/italia/casos.json'), 'utf8'))
  const caso = (empresa, url) => ({ ...base, candidato: { ...base.candidato, url }, extraccion: { ...base.extraccion, empresa } })
  const resumen = await ejecutar({
    pais: 'italia',
    simulado: true,
    salida: join(dir, 'migrations'),
    estado: join(dir, 'estado.json'),
    hoy: '2026-12-31',
    casos: [caso('A2A', 'https://example.it/1'), caso('A2A Energia', 'https://example.it/2')],
  })
  assert.equal(resumen.publicados, 1)
})

test('la fecha de alta queda escrita en la migración, no la pone la base de datos', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'brechas-auto-alta-'))
  const resumen = await ejecutar({ pais: 'italia', simulado: true, salida: join(dir, 'migrations'), estado: join(dir, 'estado.json'), hoy: '2026-12-31' })
  assert.match(readFileSync(resumen.migracion.ruta, 'utf8'), /, '\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ', NULL\);/)
})
