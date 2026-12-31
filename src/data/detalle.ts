import { codigoDatos, type Dato } from './guias.ts'

// Se buscan en el texto en minúsculas y sin tildes.
const patrones: [letra: string, patron: RegExp][] = [
  ['n', /\bnom[ei]\b(?! utente)|\bcognom[ei]\b|dati (anagrafici|identificativi|di identificazione)/],
  ['g', /copi[ae] (del|della|dei|di) (document|carta d|passaport|patente)/],
  ['h', /\bfotografi[ae]\b|\bfoto\b|\bselfie\b/],
  ['f', /(data|luogo) di nascita/],
  ['e', /\be-?mail\b|posta elettronica/],
  ['o', /\btelefon\w+|\bcellular\w+/],
  ['a', /\bindirizz[oi]\b(?! (ip|e-?mail|di posta))|\bresidenza\b|\bdomicilio\b/],
  ['q', /previdenzial|\binps\b/],
  ['x', /\bsesso\b|\bnazionalita\b|\bcittadinanza\b|stato civile/],
  ['l', /busta paga|buste paga|curriculum|lavorativ|professione|titoli? di studio/],
  ['k', /\bpolizz[ae]\b|\bcontratt[oi]\b|contrattual/],
  ['p', /\bordini\b|\bacquisti\b|\bfattur[ae]\b/],
  ['r', /prenotazion|\bbigliett[oi]\b|\bsoggiorn|\bviagg[oi]\b/],
  ['v', /\btarg[ah]e?\b|\btelaio\b/],
  ['u', /nom[ei] utente|username/],
  ['j', /\bconversazion[ei]\b|\bchat\b|\bmessaggi\b/],
  ['y', /dati (economici|finanziari)|economici e patrimoniali|\breddit[oi]\b|\bsaldo\b|movimenti bancari/],
  ['z', /\bdenunc[ei]\w*|\bsanzion[ei]\b|\bmult[ae]\b|procediment[oi] penal/],
  ['w', /\bip\b|geolocalizzazione|\bposizione\b/],
  ['b', /\bfirm[ae]\b(?! digitale)/],
]

const sinTildes = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
/** Desde aquí, la frase dice qué queda fuera o qué asegura solo el atacante. */
const descarte = /\b(non|ne|senza|esclus\w+|nega\w*|secondo l.attaccante)\b.*/
const sinConfirmar = /^(nessun dato confermato|non confermato|non ha confermato)/
export const estaSinConfirmar = (texto: string) => sinConfirmar.test(sinTildes(texto))
const sinDetalle = /\b(non|senza)\b[^.]*\b(dettagli|chiarit|precisat|specificat|reso noto|detto\b|pubblicat)|\boscurat/
export const estaSinDetallar = (texto: string) => sinDetalle.test(sinTildes(texto))

const fuera = /(?<!\bnon (?:sono stat[ei] )?)\b(?:esclus\w+|non coinvolt\w+)\b(.*)/
/** Solo los delicados: son los que más tranquiliza saber que no están. */
const patronesFuera: [letra: string, patron: RegExp][] = [
  ['d', /codice fiscale|documenti d.identita|carta d.identita/],
  ['c', /\bpassword\b|credenziali/],
  ['t', /carte? di (credito|debito|pagamento)/],
  ['i', /bancari|\biban\b|numer[oi] di conto/],
  ['s', /\bsalute\b|sanitari|clinic/],
]
/** Letras de los datos delicados que la entidad descarta, salvo los que la ficha da por expuestos. */
export function descartar(texto: string, expuestas: string) {
  const frases = sinTildes(texto).split(/[.;:]\s+/)
  const dicho = frases
    .map((frase) => frase.match(fuera)?.[1].replace(/\bno le consta\b.*/, '') ?? '')
    .join('. ')
  // Si otra frase habla del mismo dato, puede matizarlo o contradecirlo.
  const resto = frases.filter((frase) => !fuera.test(frase)).join('. ')
  return patronesFuera
    .filter(([letra, patron]) => !expuestas.includes(letra) && patron.test(dicho) && !patron.test(resto))
    .map(([letra]) => letra)
    .join('')
}

/**
 * Letras de `cruzables` que cita el texto de una ficha. Los datos con guía salen de `expuestos`, que se
 * revisa a mano. El resto se busca en el texto, sin lo que la entidad excluye.
 */
export function detallar(texto: string, expuestos: Dato[]) {
  const limpio = sinTildes(texto)
  const afirmado = sinConfirmar.test(limpio)
    ? ''
    : limpio
                .split(/[.;:]\s+/)
        .map((frase) => frase.replace(descarte, ''))
        .join('. ')
  const contacto = expuestos.includes('contacto')
  const letras = patrones
    .filter(([letra, patron]) => (contacto || !'eoa'.includes(letra)) && patron.test(afirmado))
    .map(([letra]) => letra)
  const detallado = letras.some((letra) => 'eoa'.includes(letra))
  const guias = codigoDatos(expuestos.filter((dato) => dato !== 'contacto' || !detallado))
  return guias + letras.join('')
}
