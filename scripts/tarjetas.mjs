import { sinIdioma } from '../src/data/idioma.ts'
import { createHash } from 'node:crypto'
import { availableParallelism } from 'node:os'
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas'
import { encodePng8 } from './png8.mjs'
import { laminaAnual } from './lamina-anual.mjs'
import { mosaico } from './mosaico.mjs'
import { pintarFicha } from './tarjeta-ficha.mjs'
import { columnas, rutaMosaico } from '../src/data/mosaico.ts'
import { elegirIdioma, enCa, nivel as riesgoLocal, sectorLocal } from '../src/data/idioma.ts'
import {
  articleData,
  avisoDel,
  fecha,
  miniatura,
  original,
  riesgos,
  slug,
} from '../src/data/registro.ts'
import { categoriasDato, claveDeCategoria, expone } from '../src/data/categorias.ts'
import { detallar } from '../src/data/detalle.ts'
import { claveSector, contar as contarListas, ruta } from '../src/data/filtros.ts'
import { datos, datosConGuia, leerDatos } from '../src/data/guias.ts'
import { guias } from '../src/data/guias-textos.ts'

const sha1 = (partes) => {
  const h = createHash('sha1')
  for (const p of partes) h.update(p)
  return h.digest('hex').slice(0, 20)
}

async function enParalelo(elementos, limite, tarea) {
  let indice = 0
  const trabajadores = Array.from({ length: Math.min(limite, elementos.length) }, async () => {
    while (indice < elementos.length) await tarea(elementos[indice++])
  })
  await Promise.all(trabajadores)
}

export async function tarjetas({ dir, registro }) {
  const { empresas, historial, origenes, sanciones } = registro
  // Workers Builds solo conserva esta carpeta entre compilaciones. En otra, cada despliegue tarda dos minutos más.
  const carpetaCache = 'node_modules/.astro/tarjetas'
  await mkdir(carpetaCache, { recursive: true })
  const enUso = new Set()
  const rutaCache = (nombre) => {
    enUso.add(nombre)
    return join(carpetaCache, nombre)
  }

  const huellaBuf = await readFile('public/huella.svg')
  const fuentesBuf = []
  for (const family of ['RegistroSerif', 'RegistroSans']) {
    const buf = await readFile('src/fonts/' + family + '.woff2')
    fuentesBuf.push(buf)
    if (!GlobalFonts.register(buf, family)) throw new Error('No se pudo cargar ' + family)
  }
  // El diseño de las fichas entra en la firma: al cambiarlo se renuevan sus tarjetas en caché.
  const diseno = await Promise.all(
    ['scripts/tarjeta-ficha.mjs', 'src/data/titular.ts'].map((archivo) => readFile(archivo)),
  )
  const firmaBase = sha1(['og-v2-png8:', huellaBuf, ...fuentesBuf, ...diseno])
  const huella = await loadImage(huellaBuf)
  const tinta = '#19191b'
  const gris = '#575759'
  const rojo = '#c32a21'
  const concurrencia = Math.max(2, availableParallelism())

  // Cada PNG se lee una sola vez (hash para caché incremental + imagen decodificada solo si hace falta).
  const bytesLogo = new Map()
  const hashLogo = new Map()
  const imagenes = new Map()
  const leerLogo = (id) => {
    let promesa = bytesLogo.get(id)
    if (!promesa) {
      promesa = readFile('public' + original(id)).catch(async (error) => {
        if (error.code !== 'ENOENT') throw error
        // Sin logo, un monograma: las fichas automáticas no traen ninguno.
        const lienzo = createCanvas(128, 128)
        const c = lienzo.getContext('2d')
        c.fillStyle = '#19191b'
        c.fillRect(0, 0, 128, 128)
        c.fillStyle = '#fcfbf8'
        c.font = '56px RegistroSans'
        c.textAlign = 'center'
        const nombre = empresas.find((e) => e.id === id).nombre
        c.fillText(nombre.split(/\s+/).slice(0, 2).map((p) => p[0].toUpperCase()).join(''), 64, 83)
        const png = await lienzo.encode('png')
        await writeFile('public' + original(id), png)
        await writeFile(new URL(original(id).slice(1), dir), png)
        return png
      })
      bytesLogo.set(id, promesa)
    }
    return promesa
  }
  const firmaLogo = async (id) => {
    let firma = hashLogo.get(id)
    if (!firma) {
      firma = sha1([await leerLogo(id)])
      hashLogo.set(id, firma)
    }
    return firma
  }
  const marcaDe = (id) => {
    let promesa = imagenes.get(id)
    if (!promesa) {
      promesa = leerLogo(id).then((buf) => loadImage(buf))
      imagenes.set(id, promesa)
    }
    return promesa
  }

  const directorios = new Map()
  function crearDirectorio(archivo) {
    const carpeta = new URL('.', archivo).href
    let promesa = directorios.get(carpeta)
    if (!promesa) {
      promesa = mkdir(new URL(carpeta), { recursive: true })
      directorios.set(carpeta, promesa)
    }
    return promesa
  }

  function crearPintor() {
    const canvas = createCanvas(1200, 630)
    const ctx = canvas.getContext('2d')

    function texto(value, x, y, font, color = tinta, max = 1060) {
      ctx.fillStyle = color
      ctx.font = font
      ctx.fillText(value, x, y, max)
    }

    function titular(value, y, max, size) {
      // Equilibra las dos líneas y reduce el cuerpo antes de cortar nombres largos.
      for (; size >= 36; size -= 2) {
        ctx.font = size + 'px RegistroSerif'
        const width = (s) => ctx.measureText(s).width
        if (width(value) <= max) return texto(value, 70, y, ctx.font)
        const words = value.split(' ')
        let best = max
        let lines
        for (let i = 1; i < words.length; i++) {
          const a = words.slice(0, i).join(' ')
          const b = words.slice(i).join(' ')
          const longitud = Math.max(width(a), width(b))
          if (longitud < best) {
            best = longitud
            lines = [a, b]
          }
        }
        if (lines) {
          texto(lines[0], 70, y - size * 0.53, ctx.font)
          texto(lines[1], 70, y + size * 0.53, ctx.font)
          return
        }
      }
      throw new Error('Titular demasiado largo para la tarjeta ' + value)
    }

    return async function guardar({ path, categoria, titulo, pie, detalle, empresa, riesgo }) {
      const file = new URL('og' + path.slice(0, -1) + '.png', dir)
      await crearDirectorio(file)
      const nombreEmpresa = empresa ? historial.get(empresa)[0].nombre : ''
      const clave = sha1([
        firmaBase,
        categoria,
        '\0',
        titulo,
        '\0',
        pie,
        '\0',
        detalle,
        '\0',
        riesgo ?? '',
        '\0',
        nombreEmpresa,
        '\0',
        empresa ? await firmaLogo(empresa) : '',
      ])
      const enCache = rutaCache('og-' + clave + '.png')
      const exportar = async () => {
        const png8 = await encodePng8(ctx.getImageData(0, 0, 1200, 630).data, 1200, 630)
        return Promise.all([writeFile(file, png8), writeFile(enCache, png8)])
      }
      try {
        await copyFile(enCache, file)
        return
      } catch {
        // No estaba en caché: se renderiza y se guarda para los siguientes builds.
      }
      if (riesgo) {
        pintarFicha(ctx, {
          huella,
          marca: await marcaDe(empresa),
          nombre: nombreEmpresa,
          titulo,
          aviso: pie,
          riesgo,
          etiqueta: categoria,
          nivel: detalle,
        })
        return exportar()
      }
      ctx.fillStyle = '#fcfbf8'
      ctx.fillRect(0, 0, 1200, 630)
      ctx.drawImage(huella, 68, 54, 51, 54)
      texto('brecce.org', 132, 98, '50px RegistroSerif')
      ctx.textAlign = 'right'
      texto(categoria.toUpperCase(), 1130, 92, '24px RegistroSans', rojo)
      ctx.textAlign = 'left'
      ctx.fillStyle = '#d6d3cd'
      for (const y of [146, 492]) ctx.fillRect(70, y, 1060, 2)
      if (empresa) {
        const marca = await marcaDe(empresa)
        const scale = 96 / Math.max(marca.width, marca.height)
        const w = marca.width * scale
        const h = marca.height * scale
        ctx.drawImage(marca, 70, 211 + (96 - h) / 2, w, h)
        let size = 58
        while (size > 34) {
          ctx.font = size + 'px RegistroSerif'
          if (ctx.measureText(nombreEmpresa).width <= 936) break
          size -= 2
        }
        texto(nombreEmpresa, 194, 259 + size * 0.35, size + 'px RegistroSerif', tinta, 936)
        titular(titulo, 411, 1060, 57)
      } else titular(titulo, 348, 1060, 86)
      texto(pie, 70, 572, '29px RegistroSans', gris, 650)
      ctx.textAlign = 'right'
      texto(detalle, 1130, 572, '29px RegistroSans', tinta, 385)
      ctx.textAlign = 'left'
      return exportar()
    }
  }

  const letrasPorSlug = new Map(
    registro.brechas.map((b) => [slug(b), detallar(b.datos, leerDatos(b.expuestos))]),
  )

  function componer(brechas, ca) {
    const t = elegirIdioma(ca)
    const contar = (casos) =>
      casos.length === 1
        ? t('1 violazione documentata', '')
        : casos.length + t(' violazioni documentate', '')
    const resumen = (path, titulo, total) => ({
      path,
      categoria: t('Registro pubblico', ''),
      titulo,
      pie: total,
      detalle: 'Italia',
    })

    // Las listas de empresas e instituciones de un filtro. Las vacías no tienen tarjeta.
    const publicas = new Map(empresas.map((e) => [e.id, e.publica]))
    const listas = (filtros, detalle, casos) => {
      const recuento = contarListas(
        casos.map((b) => ({ empresa: b.empresa, publica: publicas.get(b.empresa) })),
      )
      return [
        ['empresas', t('Aziende', ''), '1 azienda'],
        ['instituciones', t('Enti', ''), t('1 ente', '')],
      ]
        .filter(([vista]) => recuento[vista])
        .map(([vista, nombre, una]) =>
          resumen(
            sinIdioma(ruta(vista, filtros)),
            nombre + t(' con violazioni ', '') + detalle,
            recuento[vista] === 1 ? una : recuento[vista] + ' ' + nombre.toLowerCase(),
          ),
        )
    }

    const sectores = new Map(empresas.map((e) => [e.id, e.sector]))

    const tareas = [
      ...(ca
        ? [resumen('/', 'Bretxes de seguretat i exposició de dades personals', contar(brechas))]
        : []),
      ...brechas.map((b) => ({
        path: '/brecha/' + slug(b) + '/',
        categoria: t('Rischio stimato', ''),
        titulo: b.titulo,
        pie: avisoDel(b.fecha, ca) + fecha(b.fecha, false, ca),
        detalle: riesgoLocal(b.riesgo, ca).toLowerCase(),
        empresa: b.empresa,
        riesgo: b.riesgo,
      })),
      ...empresas.map((e) => {
        const casos = historial.get(e.id)
        return {
          path: '/empresa/' + e.id + '/',
          categoria: t(
            'Cronologia',
            '',
          ),
          titulo: contar(casos),
          pie:
            'Ultima segnalazione: ' +
            fecha(casos[0].fecha, false, ca),
          detalle: sectorLocal(e.sector, ca),
          empresa: e.id,
        }
      }),
      ...listas({}, t('di dati', ''), brechas),
      resumen(
        '/brechas/',
        t('Tutte le violazioni di dati', ''),
        contar(brechas),
      ),
      ...[...Map.groupBy(brechas, (b) => b.fecha.slice(0, 4))].flatMap(([anio, casos]) => [
        resumen(
          sinIdioma(ruta('brechas', { anio })),
          t('Violazioni di dati del ', '') + anio,
          contar(casos),
        ),
        ...listas({ anio }, 'del ' + anio, casos),
      ]),
      ...riesgos.flatMap((riesgo) => {
        const casos = brechas.filter((b) => b.riesgo === riesgo)
        const nivel = t('di rischio ', '') + riesgoLocal(riesgo, ca).toLowerCase()
        return [
          resumen(sinIdioma(ruta('brechas', { riesgo })), t('Violazioni ', '') + nivel, contar(casos)),
          ...listas({ riesgo }, nivel, casos),
        ]
      }),
      ...[...Map.groupBy(brechas, (b) => sectores.get(b.empresa))].flatMap(([nombre, casos]) => {
        const sector = claveSector(nombre)
        return [
          resumen(
            sinIdioma(ruta('brechas', { sector })),
            t('Violazioni del settore ', '') + sectorLocal(nombre, ca),
            contar(casos),
          ),
          ...listas({ sector }, 'del settore ' + sectorLocal(nombre, ca), casos),
        ]
      }),
      ...categoriasDato.flatMap((categoria) => {
        const casos = brechas.filter((b) => expone(letrasPorSlug.get(slug(b)), categoria))
        if (!casos.length) return []
        const dato = claveDeCategoria(categoria)
        const detalle = 'con ' + categoria.conEs
        return [
          resumen(
            sinIdioma(ruta('brechas', { dato })),
            t('Violazioni ', '') + detalle,
            contar(casos),
          ),
          ...listas({ dato }, detalle, casos),
        ]
      }),
      ...[brechas.filter((b) => historial.get(b.empresa).length > 1)].flatMap((casos) => [
        resumen(
          sinIdioma(ruta('brechas', { reiteradas: true })),
          t('Organizzazioni con più violazioni', ''),
          contar(casos),
        ),
        ...listas({ reiteradas: true }, t('in più di un’occasione', ''), casos),
      ]),
      resumen('/pro/', 'Per aziende e professionisti', 'Vigilanza, API e report'),
      resumen('/plazos/', 'Quanto ci mettono ad avvisare', 'Dall’incidente all’avviso'),
      resumen('/sanciones/', 'Multe per violazioni di dati', 'Le decisioni del Garante'),
      resumen('/proveedores/', 'Fornitori attaccati', 'Un guasto, molte organizzazioni'),
      resumen(
        '/avisar/',
        t('Segnala una violazione', ''),
        t('segnala@brecce.org', ''),
      ),
      resumen(
        '/criterios/',
        t('Come verifichiamo le violazioni', ''),
        t('Criteri e privacy', ''),
      ),
      resumen(
        '/aviso-legal/',
        t('Avviso legale', ''),
        t('Titolare e condizioni', ''),
      ),
      resumen(
        '/manifiesto/',
        'Manifesto',
        t('Perché esiste Brecce', ''),
      ),
      resumen(
        '/guias/',
        t('Che cosa fare se i tuoi dati sono stati esposti', ''),
        t('Guide passo per passo', ''),
      ),
      ...datos.map((dato) =>
        resumen(
          datosConGuia[dato].ruta,
          guias[dato].titulo,
          t('Guida passo per passo', ''),
        ),
      ),
      resumen(
        '/mis-empresas/',
        t('Quali tuoi dati si possono incrociare', ''),
        t('La lista resta nel tuo browser', ''),
      ),
    ]

    return ca ? tareas.map((tarjeta) => ({ ...tarjeta, path: enCa(tarjeta.path) })) : tareas
  }

  const tareas = [
    ...componer(registro.brechas, false),
  ]

  // Genera las tarjetas OG con un pool acotado de lienzos en paralelo (o copia desde caché incremental).
  let indiceTarjeta = 0
  await Promise.all(
    Array.from({ length: Math.min(concurrencia, tareas.length) }, async () => {
      const guardar = crearPintor()
      while (indiceTarjeta < tareas.length) await guardar(tareas[indiceTarjeta++])
    }),
  )

  // El informe tiene una portada horizontal y una lámina vertical descargable.
  for (const ca of [false]) {
    const base = ca ? 'ca/2026' : '2026'
    await writeFile(new URL('og/' + base + '.png', dir), await laminaAnual(registro.brechas, ca, false))
    await writeFile(new URL(base + '/resumen.png', dir), await laminaAnual(registro.brechas, ca, true))
  }

  // Los logos ya están leídos. Respeta el orden del índice: define la posición de cada empresa.
  const firmas = await Promise.all(empresas.map(({ id }) => firmaLogo(id)))
  const firmaMosaico = sha1([`mosaico-48-q50-s6:${columnas}:`, ...firmas])
  const cacheMosaico = rutaCache('mosaico-' + firmaMosaico + '.avif')
  const archivoMosaico = new URL(rutaMosaico.slice(1), dir)
  try {
    await copyFile(cacheMosaico, archivoMosaico)
  } catch {
    const imagen = await mosaico(empresas, marcaDe)
    await Promise.all([writeFile(archivoMosaico, imagen), writeFile(cacheMosaico, imagen)])
  }

  // Los logos se muestran a 24–40 px. 64 px cubre >2x retina en listas/fichas y ahorra ~26 % en AVIF.
  await enParalelo(empresas, concurrencia, async ({ id }) => {
    const destino = (path) => new URL(path.slice(1), dir)
    const archivoAvif = destino(miniatura(id))
    const clave = sha1(['avif-64-q45-s4:', await firmaLogo(id)])
    const enCache = rutaCache('logo-' + clave + '.avif')
    try {
      await copyFile(enCache, archivoAvif)
    } catch {
      const marca = await marcaDe(id)
      const mayor = Math.max(marca.width, marca.height)
      const lado = Math.min(64, mayor)
      const w = (marca.width * lado) / mayor
      const h = (marca.height * lado) / mayor
      const icono = createCanvas(lado, lado)
      const pincel = icono.getContext('2d')
      pincel.imageSmoothingQuality = 'high'
      pincel.drawImage(marca, (lado - w) / 2, (lado - h) / 2, w, h)
      const avif = await icono.encode('avif', { quality: 45, speed: 4, threads: 1 })
      await Promise.all([writeFile(archivoAvif, avif), writeFile(enCache, avif)])
    }
    await rm(destino(original(id)))
  })

  // En local se guardan las de otras ramas y las de la muestra. En Cloudflare, solo las de esta compilación:
  // la carpeta se descarga y se sube entera en cada despliegue.
  if (process.env.WORKERS_CI)
    for (const nombre of await readdir(carpetaCache))
      if (!enUso.has(nombre)) await rm(join(carpetaCache, nombre))
}
