import { categoriasDato, claveDeCategoria, enClave } from './categorias.ts'
import type { Riesgo } from './registro.ts'

// Las claves y los identificadores del registro son estables. Solo se traducen los
// segmentos de navegación, nunca los nombres de las entidades ni la consulta.
export const seccionesCa = {
  '2026': '2026',
  brechas: 'bretxes',
  brecha: 'bretxa',
  empresas: 'empreses',
  empresa: 'empresa',
  instituciones: 'institucions',
  guias: 'guies',
  proveedores: 'proveidors',
  sanciones: 'sancions',
  plazos: 'terminis',
  estadisticas: 'estadistiques',
  cve: 'cve',
  'mis-empresas': 'les-meves-empreses',
  conectar: 'connectar',
  manifiesto: 'manifest',
  criterios: 'criteris',
  'aviso-legal': 'avis-legal',
  avisar: 'avisar',
  'sin-conexion': 'sense-connexio',
}
const guiasCa = {
  salud: 'salut',
  tarjeta: 'targeta',
  contrasena: 'contrasenya',
  telefono: 'telefon',
}
const riesgosCa: Record<Riesgo, string> = {
  'Muy alto': 'Molt alt',
  Alto: 'Alt',
  Medio: 'Mitjà',
  Bajo: 'Baix',
}
const riesgosIt: Record<Riesgo, string> = { 'Muy alto': 'Molto alto', Alto: 'Alto', Medio: 'Medio', Bajo: 'Basso' }
export const nivel = (riesgo: Riesgo, ca: boolean) => (ca ? riesgosCa[riesgo] : riesgosIt[riesgo])

export const sectoresCa = new Map(
  Object.entries({
    Tecnología: 'Tecnologia',
    Salud: 'Salut',
    Administración: 'Administració',
    Energía: 'Energia',
    Seguros: 'Assegurances',
    Comercio: 'Comerç',
    Transporte: 'Transport',
    Servicios: 'Serveis',
    Alimentación: 'Alimentació',
    Telecomunicaciones: 'Telecomunicacions',
    Turismo: 'Turisme',
    Banca: 'Banca',
    Deporte: 'Esport',
    Pagos: 'Pagaments',
    Educación: 'Educació',
    Juego: 'Joc',
    Política: 'Política',
    Ocio: 'Lleure',
  }),
)
const sectoresIt = new Map(
  Object.entries({
    Tecnología: 'Tecnologia', Salud: 'Sanità', Administración: 'Pubblica amministrazione', Energía: 'Energia',
    Seguros: 'Assicurazioni', Comercio: 'Commercio', Transporte: 'Trasporti', Servicios: 'Servizi',
    Alimentación: 'Alimentare', Telecomunicaciones: 'Telecomunicazioni', Turismo: 'Turismo', Banca: 'Banca',
    Deporte: 'Sport', Pagos: 'Pagamenti', Educación: 'Istruzione', Juego: 'Giochi', Política: 'Politica', Ocio: 'Tempo libero',
  }),
)
export const sectorLocal = (nombre: string, ca: boolean) => (ca ? sectoresCa : sectoresIt).get(nombre) ?? nombre

export const claveSector = enClave

const filtrosCa: string[][] = [
  ['reiteradas', 'reiterades'],
  ...Object.entries(riesgosCa).map(([es, ca]) => [
    'riesgo-' + claveSector(es),
    'risc-' + claveSector(ca),
  ]),
  ...Array.from(sectoresCa, ([es, ca]) => ['sector-' + claveSector(es), 'sector-' + claveSector(ca)]),
  ...categoriasDato.map((categoria) => [
    'dato-' + claveDeCategoria(categoria),
    'dada-' + claveDeCategoria(categoria, true),
  ]),
]

// URL públicas en italiano. El código sigue usando los nombres internos.
const seccionesIt = {
  brechas: 'violazioni',
  brecha: 'violazione',
  empresas: 'aziende',
  empresa: 'azienda',
  instituciones: 'enti',
  guias: 'guide',
  proveedores: 'fornitori',
  sanciones: 'sanzioni',
  plazos: 'tempi',
  'mis-empresas': 'le-mie-aziende',
  manifiesto: 'manifesto',
  criterios: 'criteri',
  'aviso-legal': 'avviso-legale',
  avisar: 'segnala',
  'sin-conexion': 'senza-connessione',
}
const guiasIt = {
  salud: 'dati-sanitari',
  dni: 'codice-fiscale',
  tarjeta: 'carta-di-credito',
  contrasena: 'password',
  telefono: 'email-telefono',
}
const filtrosIt: string[][] = [
  ['reiteradas', 'ripetute'],
  ...Object.entries(riesgosIt).map(([es, it]) => ['riesgo-' + claveSector(es), 'rischio-' + claveSector(it)]),
  ...Array.from(sectoresIt, ([es, it]) => ['sector-' + claveSector(es), 'settore-' + claveSector(it)]),
]

type Tablas = [Record<string, string>, Record<string, string>, string[][]]
const diccionario = ([enSecciones, enGuias, enFiltros]: Tablas, invertir: boolean) => {
  const tabla = (pares: string[][]) => new Map(pares.map(([es, ca]) => (invertir ? [ca, es] : [es, ca])))
  const secciones = tabla(Object.entries(enSecciones))
  const guias = tabla(Object.entries(enGuias))
  const filtros = tabla(enFiltros)
  return (ruta: string) => {
    const corte = ruta.search(/[?#]/)
    const partes = (corte < 0 ? ruta : ruta.slice(0, corte)).split('/')
    const seccion = partes[1]
    partes[1] = secciones.get(seccion) ?? seccion
    const base = invertir ? partes[1] : seccion
    if (base === 'guias' && partes[2]) partes[2] = guias.get(partes[2]) ?? partes[2]
    if (base === 'brechas' || base === 'empresas' || base === 'instituciones')
      for (let i = 2; i < partes.length; i++) partes[i] = filtros.get(partes[i]) ?? partes[i]
    return partes.join('/') + (corte < 0 ? '' : ruta.slice(corte))
  }
}

const alCatalan = diccionario([seccionesCa, guiasCa, filtrosCa], false)
const alCastellano = diccionario([seccionesCa, guiasCa, filtrosCa], true)
const alItaliano = diccionario([seccionesIt, guiasIt, filtrosIt], false)
const delItaliano = diccionario([seccionesIt, guiasIt, filtrosIt], true)
export const esCa = (_ruta: string) => false
export const sinIdioma = (ruta: string) => (esCa(ruta) ? alCastellano(ruta.slice(3) || '/') : delItaliano(ruta))

/** Solo para destinos internos de la web. Los recursos y las API conservan su URL. */
export const enCa = (ruta: string) => '/ca' + alCatalan(ruta)
export const localizar = (ruta: string, ca: boolean) => (ca ? enCa(ruta) : alItaliano(ruta))
export const elegirIdioma = (ca: boolean) => (es: string, cat: string) => (ca ? cat : es)
export function idioma({ pathname }: { pathname: string }) {
  const ca = esCa(pathname)
  return {
    ca,
    lang: 'it',
    enlace: (ruta: string) => localizar(ruta, ca),
    t: elegirIdioma(ca),
  }
}
