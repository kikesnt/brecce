// Reglas de publicación automáticas: qué se publica, con qué riesgo y con qué etiqueta.

export const SECTORES = [
  'Administración',
  'Alimentación',
  'Banca',
  'Comercio',
  'Deporte',
  'Educación',
  'Energía',
  'Juego',
  'Ocio',
  'Pagos',
  'Política',
  'Salud',
  'Seguros',
  'Servicios',
  'Tecnología',
  'Telecomunicaciones',
  'Transporte',
  'Turismo',
]

export const EXPUESTOS_VALIDOS = ['salud', 'dni', 'tarjeta', 'iban', 'contrasena', 'contacto']

const SINONIMOS = {
  salud: 'salud',
  salute: 'salud',
  health: 'salud',
  medico: 'salud',
  medicos: 'salud',
  dni: 'dni',
  nie: 'dni',
  documento: 'dni',
  identificacion: 'dni',
  codicefiscale: 'dni',
  cartaidentita: 'dni',
  patente: 'dni',
  pasaporte: 'dni',
  tarjeta: 'tarjeta',
  card: 'tarjeta',
  cartadicredito: 'tarjeta',
  cartedicredito: 'tarjeta',
  iban: 'iban',
  cuenta: 'iban',
  banco: 'iban',
  contocorrente: 'iban',
  bonifico: 'iban',
  contrasena: 'contrasena',
  password: 'contrasena',
  clave: 'contrasena',
  credenziali: 'contrasena',
  contacto: 'contacto',
  correo: 'contacto',
  email: 'contacto',
  telefono: 'contacto',
  direccion: 'contacto',
  indirizzo: 'contacto',
  recapiti: 'contacto',
  recapito: 'contacto',
  contatti: 'contacto',
  contatto: 'contacto',
}

function sinAcentos(s) {
  return String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function normalizarExpuestos(lista) {
  const salida = new Set()
  for (const item of Array.isArray(lista) ? lista : []) {
    const clave = sinAcentos(item).replace(/[^a-z]/g, '')
    const canon = EXPUESTOS_VALIDOS.includes(clave) ? clave : SINONIMOS[clave]
    if (canon) salida.add(canon)
  }
  return [...salida]
}

/** Riesgo según los datos expuestos (criterio de brechas.es, resumido). */
export function riesgoDe(expuestos) {
  const set = new Set(expuestos)
  if (set.has('salud') || set.has('tarjeta')) return 'Muy alto'
  if (set.has('dni') || set.has('iban') || set.has('contrasena')) return 'Alto'
  if (set.has('contacto')) return 'Medio'
  return 'Medio' // alcance sin datos confirmados: no se rebaja a Bajo
}

export function normalizarSector(sector) {
  const s = sinAcentos(sector)
  return SECTORES.find((x) => sinAcentos(x) === s) || 'Servicios'
}

export function esFechaISO(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s))) return false
  const d = new Date(s + 'T00:00:00Z')
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}

export function fechaValida(fecha, hoy) {
  if (!esFechaISO(fecha)) return false
  return fecha >= '2015-01-01' && fecha <= sumarDias(hoy, 1)
}

export function sumarDias(iso, dias) {
  const d = new Date(iso + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + dias)
  return d.toISOString().slice(0, 10)
}

/**
 * Decide qué hacer con una extracción.
 * @returns {{accion:'publicar'|'revision'|'descartar', confirmado?:boolean, motivos:string[]}}
 */
export function decidirPublicacion(ext, { citasValidas = [], hoy, soloPais = false }) {
  if (!ext || ext.es_brecha === false) return { accion: 'descartar', motivos: ['no_es_brecha'] }
  if (soloPais && ext.en_pais !== true) return { accion: 'descartar', motivos: ['fuera_del_pais'] }
  const tipo = String(ext.tipo_fuente || 'otro')
  if (tipo === 'atacante') return { accion: 'descartar', motivos: ['solo_fuente_atacante'] }
  const empresa = String(ext.empresa || '').trim()
  if (empresa.length < 2) return { accion: 'descartar', motivos: ['sin_empresa'] }
  // El Garante (o su equivalente) informa o sanciona; no es la organización afectada.
  const empresaNorm = sinAcentos(empresa).replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim()
  if (/garante/.test(empresaNorm) || empresaNorm === 'gpdp') {
    return { accion: 'descartar', motivos: ['autoridad_no_es_la_empresa'] }
  }
  if (!fechaValida(ext.fecha, hoy)) return { accion: 'revision', motivos: ['fecha_invalida'] }
  if (!citasValidas.length) return { accion: 'revision', motivos: ['sin_citas_verificadas'] }
  const confianza = Number(ext.confianza ?? 0)
  const primaria = ['comunicado_empresa', 'autoridad', 'lista_oficial'].includes(tipo)
  if (primaria) {
    if (confianza < 0.5) return { accion: 'revision', motivos: ['confianza_baja'] }
    return { accion: 'publicar', confirmado: true, motivos: [] }
  }
  // prensa u otro: solo se publica como "sin confirmar" si el extractor está seguro
  if (confianza < 0.7) return { accion: 'revision', motivos: ['confianza_baja_sin_confirmar'] }
  return { accion: 'publicar', confirmado: false, motivos: [] }
}
