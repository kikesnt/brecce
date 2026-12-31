import { fecha } from './registro.ts'

export const modello = 'https://www.garanteprivacy.it/i-miei-diritti'
export const asunto = 'Richiesta di accesso ai miei dati personali'
export const asuntoSupresion = 'Richiesta di cancellazione dei miei dati personali'

const saludo = (entidad?: string, aviso?: string) =>
  `Al responsabile della protezione dei dati${entidad ? ' di ' + entidad : ''}:

Mi chiamo [nome e cognome].${aviso ? ` Scrivo in merito alla violazione di dati segnalata il ${fecha(aviso)}.` : ''}`

const firma = `Potete identificarmi tramite questa email. Se serve altro, indicatemi quale dato. Non allego un documento perché non è necessario per questa richiesta.

Cordiali saluti,
[nome e cognome]`

/** Diritto di accesso (art. 15 GDPR) e informazioni dell'art. 34. */
export function solicitud(entidad?: string, aviso?: string, _ca = false) {
  return `${saludo(entidad, aviso)}

Ai sensi dell'articolo 15 del GDPR chiedo di ricevere gratuitamente, entro un mese:

1. Se una violazione ha riguardato i miei dati, e quali.
2. Una copia dei dati che avete su di me.
3. Per che cosa li usate e con chi li condividete, anche fuori dall'UE.
4. Per quanto tempo li conserverete.
5. Da dove provengono, se non li ho forniti io.
6. Se li usate per decisioni automatizzate, e come.

Se una violazione ha riguardato i miei dati, chiedo anche le informazioni dell'articolo 34 del GDPR: che cosa è successo, quali conseguenze può avere per me e quali misure avete preso o prenderete.

${firma}`
}

/** Diritto alla cancellazione (art. 17 GDPR), per chi non è più cliente. */
export function supresion(entidad?: string, aviso?: string, _ca = false) {
  return `${saludo(entidad, aviso)} Non sono più cliente e non ho alcun rapporto con voi.

Ai sensi dell'articolo 17 del GDPR chiedo la cancellazione dei miei dati personali, non più necessari per le finalità per cui sono stati raccolti, e conferma dell'esito entro un mese.

Se la legge vi obbliga a conservarne alcuni, indicatemi quali, perché e fino a quando, e limitatene il trattamento. Se li avete comunicati ad altri, informateli della cancellazione e ditemi chi sono (articolo 19 del GDPR).

${firma}`
}

export const correo = (destino: string, texto: string, tema = asunto) =>
  `mailto:${destino}?subject=${encodeURIComponent(tema)}&body=${encodeURIComponent(texto.replaceAll('\n', '\r\n'))}`
