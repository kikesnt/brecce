// Extracción con LLM (API compatible con OpenAI) y verificación de citas.

export function promptSistema(cfg = {}) {
  const idioma = cfg.idiomaDestino || 'el mismo idioma del texto'
  const prefijo = cfg.sinConfirmar || 'Sin confirmar.'
  return `Eres un periodista de datos que rellena fichas de un registro público de brechas de datos personales.
Recibes el texto de una noticia o comunicado y devuelves SOLO un JSON válido, sin markdown.
Escribe todos los textos de la ficha (titulo, resumen, hechos, datos, respuesta, consejo) en ${idioma}, aunque la noticia esté en otro idioma, sin mezclar palabras de otras lenguas. Los nombres propios, importes, expedientes y referencias legales se dejan tal cual.
Si el texto NO describe una brecha, filtración o exposición de datos personales de una organización concreta, devuelve {"es_brecha": false}. En particular, NO es una brecha que una autoridad (por ejemplo el Garante) publique estadísticas, balances o cifras agregadas de notificaciones: eso no es una brecha sufrida por esa autoridad. Tampoco es una brecha un artículo de consejos, prevención o alertas de estafas (por ejemplo, de una asociación de consumidores) que no relate un incidente concreto sufrido por una organización concreta.

Esquema exacto:
{
  "es_brecha": true,${cfg.soloPais ? `\n  "en_pais": true si la organización es de ${cfg.nombre} o el texto dice que hay personas en ${cfg.nombre} afectadas; si no, false (que la noticia salga en un medio de ${cfg.nombre} no basta),` : ''}
  "empresa": "nombre de la organización afectada (empresa, ayuntamiento, universidad, etc.)",
  "web": "dominio de la web oficial de la organización afectada (ej. ejemplo.it), o \"\" si no lo sabes con seguridad",
${cfg.soloReconocidas ? '  "reconocida": true solo si la propia organización o una autoridad ha confirmado el incidente; si solo lo dice un atacante o un tercero, false,\n' : ''}  "sector": uno de ["Administración","Alimentación","Banca","Comercio","Deporte","Educación","Energía","Juego","Ocio","Pagos","Política","Salud","Seguros","Servicios","Tecnología","Telecomunicaciones","Transporte","Turismo"],
  "fecha": "AAAA-MM-DD de la comunicación o publicación (la fecha de la noticia si no hay otra)",
  "titulo": "titular de una línea, sin el nombre del medio",
  "resumen": "qué datos se expusieron, máximo 60 caracteres",
  "hechos": "2-4 frases con lo que pasó, sin inventar nada",
  "datos": "qué datos pudieron quedar expuestos, con matices (confirmados vs posibles); si el alcance no está confirmado empieza exactamente por «${prefijo}» (en ${idioma})",
  "respuesta": "qué ha dicho o hecho la organización",
  "consejo": "qué debería hacer una persona afectada",
  "expuestos": subconjunto de ["salud","dni","tarjeta","iban","contrasena","contacto"] (contacto = teléfono, correo o dirección),
  "tipo_fuente": uno de ["comunicado_empresa","autoridad","lista_oficial","prensa","atacante","otro"],
  "confianza": número entre 0 y 1,
  "citas": ["2 o 3 fragmentos literales, copiados exactamente del texto, que respalden los hechos"]
}

Reglas:
- No inventes fechas, cifras ni nombres: si no aparecen, déjalos fuera del relato.
- "empresa" es la organización que sufre la brecha: nunca el medio que publica, ni el atacante, ni el Garante o la autoridad que informa o sanciona.
- tipo_fuente es "comunicado_empresa" solo si el texto reproduce o enlaza el comunicado de la propia organización afectada; "autoridad" si es una autoridad pública; "prensa" si es una noticia; "atacante" si solo son afirmaciones del atacante.
- Las citas deben estar en el idioma original del texto, copiadas literalmente.`
}

export function normalizarTexto(s) {
  return String(s)
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/** Cuántas citas aparecen literalmente en el texto (comparación laxa en espacios y comillas). */
export function verificarCitas(citas, texto) {
  const fuente = normalizarTexto(texto)
  const validas = []
  for (const cita of citas || []) {
    const c = normalizarTexto(cita)
    if (c.length >= 12 && fuente.includes(c)) validas.push(cita)
  }
  return validas
}

export function parsearJsonSalida(contenido) {
  const limpio = String(contenido)
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/, '')
    .trim()
  return JSON.parse(limpio)
}

async function preguntar(messages, cfg, fetchImpl = fetch) {
  const res = await fetchImpl(`${cfg.llm.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${cfg.llm.apiKey}`,
      'HTTP-Referer': 'https://example.org',
      'X-Title': 'brechas-auto',
    },
    body: JSON.stringify({ model: cfg.llm.model, temperature: 0, response_format: { type: 'json_object' }, messages }),
    signal: AbortSignal.timeout(60000),
  })
  if (!res.ok) throw new Error(`LLM HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`)
  const data = await res.json()
  const contenido = data?.choices?.[0]?.message?.content
  if (!contenido) throw new Error('El LLM no devolvió contenido')
  return parsearJsonSalida(contenido)
}

export function extraerConLLM({ titulo, url, texto, cfg, fetchImpl }) {
  return preguntar(
    [
      { role: 'system', content: promptSistema(cfg) },
      { role: 'user', content: `Título: ${titulo}\nURL: ${url}\n\nTexto:\n${texto.slice(0, 24000)}` },
    ],
    cfg,
    fetchImpl,
  )
}

/** ¿La noticia cuenta un ataque ya publicado de la misma organización? 'si', 'no' o 'duda'. */
export async function mismoIncidente({ previas, texto, cfg, fetchImpl }) {
  const respuesta = await preguntar(
    [
      {
        role: 'system',
        content:
          'Comparas una noticia con fichas ya publicadas de la misma organización. Responde SOLO JSON: {"mismo": "si" | "no" | "duda"}. "si": la noticia cuenta uno de esos ataques (otro medio, nuevos detalles, cifras o reacciones). "no": el texto muestra claramente que es un ataque distinto, ocurrido en otro momento. "duda": no se puede saber.',
      },
      {
        role: 'user',
        content: `Fichas publicadas:\n${previas.map((f) => `- ${f.fecha}: ${f.hechos || 'sin descripción'}`).join('\n')}\n\nNoticia:\n${texto.slice(0, 12000)}`,
      },
    ],
    cfg,
    fetchImpl,
  )
  return ['si', 'no'].includes(respuesta?.mismo) ? respuesta.mismo : 'duda'
}
