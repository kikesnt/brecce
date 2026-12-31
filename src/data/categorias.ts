// Va aparte de cruce.ts, que lleva los dibujos y las guías, para no cargarlos en todas las páginas con buscador.

/** Tipo de dato expuesto por el que se puede filtrar. */
export interface CategoriaDato {
  /** La de `detallar` en detalle.ts. */
  letra: string
  /** El nombre en castellano da también la clave de la URL. */
  es: string
  ca: string
  /** Cómo sigue «Brechas de seguridad con…» en los títulos. */
  conEs: string
  conCa: string
  /** Valor estable del argumento dataType de MCP. */
  mcp: string
}

const categoria = (
  letra: string,
  mcp: string,
  es: string,
  ca: string,
  conEs: string,
  conCa: string,
): CategoriaDato => ({ letra, mcp, es, ca, conEs, conCa })

/** En el orden en que se muestran: primero los más peligrosos en malas manos. */
// prettier-ignore
export const categoriasDato = [
  categoria('d', 'dni-or-passport', 'Documento d’identità', 'DNI o passaport', 'documenti d’identità', 'DNI o passaport'),
  categoria('g', 'dni-copy', 'Copia del documento', 'Còpia del DNI', 'copie di documenti', 'còpies del DNI'),
  categoria('c', 'password', 'Password', 'Contrasenya', 'password', 'contrasenyes'),
  categoria('t', 'card', 'Carta di pagamento', 'Targeta', 'dati di carte', 'dades de targetes'),
  categoria('i', 'bank-account', 'Conto bancario', 'Compte bancari', 'dati bancari', 'comptes bancaris'),
  categoria('s', 'health', 'Salute', 'Salut', 'dati sanitari', 'dades de salut'),
  categoria('q', 'social-security', 'Previdenza sociale', 'Seguretat Social', 'dati previdenziali', 'dades de la Seguretat Social'),
  categoria('n', 'name', 'Nome', 'Nom', 'nomi', 'noms'),
  categoria('h', 'photo', 'Fotografia', 'Fotografia', 'fotografie', 'fotografies'),
  categoria('o', 'phone', 'Telefono', 'Telèfon', 'numeri di telefono', 'telèfons'),
  categoria('e', 'email', 'Email', 'Correu', 'email', 'correus'),
  categoria('a', 'address', 'Indirizzo', 'Adreça', 'indirizzi', 'adreces'),
  categoria('m', 'contact', 'Recapiti', 'Contacte', 'recapiti', 'dades de contacte'),
  categoria('u', 'username', 'Nome utente', 'Usuari', 'nomi utente', 'noms d’usuari'),
  categoria('j', 'private-messages', 'Messaggi privati', 'Missatges privats', 'messaggi privati', 'missatges privats'),
  categoria('f', 'birth-date', 'Data di nascita', 'Naixement', 'date di nascita', 'dates de naixement'),
  categoria('x', 'sex-or-nationality', 'Sesso o nazionalità', 'Sexe o nacionalitat', 'sesso o nazionalità', 'sexe o nacionalitat'),
  categoria('l', 'work-or-education', 'Lavoro o studi', 'Feina o estudis', 'dati di lavoro o studio', 'dades de feina o estudis'),
  categoria('y', 'financial-situation', 'Dati economici', 'Dades econòmiques', 'dati economici', 'dades econòmiques'),
  categoria('z', 'complaints-or-penalties', 'Denunce o sanzioni', 'Denúncies o sancions', 'denunce o sanzioni', 'denúncies o sancions'),
  categoria('k', 'contracts', 'Contratti', 'Contractes', 'contratti', 'contractes'),
  categoria('p', 'purchases', 'Acquisti', 'Compres', 'dati sugli acquisti', 'dades de compres'),
  categoria('r', 'travel-bookings', 'Viaggi e prenotazioni', 'Viatges i reserves', 'viaggi e prenotazioni', 'viatges i reserves'),
  categoria('v', 'vehicle', 'Veicolo', 'Vehicle', 'dati di veicoli', 'dades de vehicles'),
  categoria('w', 'ip-or-location', 'IP o posizione', 'IP o ubicació', 'IP o posizione', 'IP o ubicació'),
  categoria('b', 'signature', 'Firma', 'Signatura', 'firme', 'signatures'),
]

/** Pasa un nombre a la forma que usa en las URL: «Cuenta bancaria» → «cuenta-bancaria». */
export const enClave = (nombre: string) =>
  nombre
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

export const claveDeCategoria = ({ es, ca }: CategoriaDato, enCatalan = false) =>
  enClave(enCatalan ? ca : es)

export const categoriaPorClave = (clave?: string | null) =>
  categoriasDato.find((c) => claveDeCategoria(c) === clave)

/**
 * Si una ficha con esas letras expone la categoría. La «m» solo está cuando la ficha no dice qué contacto es,
 * así que «Contacto» incluye también el teléfono, el correo y la dirección.
 */
export const expone = (letras: string, { letra }: CategoriaDato) =>
  letra === 'm' ? /[moea]/.test(letras) : letras.includes(letra)
