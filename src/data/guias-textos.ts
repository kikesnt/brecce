// Testi delle guide (da sito/guias.json).
import type { Dato } from './guias.ts'

export const revisionGuias = '2026-12-31'

export const guias: Record<Dato, { titulo: string; descripcion: string; intro: string; passi: string[] }> = {
  "salud": {
    "titulo": "Dati sanitari: cosa fare",
    "descripcion": "Cartelle cliniche, diagnosi, referti, ricette",
    "intro": "I dati sanitari sono tra i più delicati: rivelano condizioni di salute, terapie e visite. Se sono stati esposti, il rischio principale è il phishing mirato o la discriminazione. Ecco cosa fare per prima cosa.",
    "passi": [
      "Chiedi alla struttura o all'azienda sanitaria se i tuoi dati sono coinvolti e quali documenti.",
      "Diffida di email, SMS o chiamate che citano diagnosi, ricette o appuntamenti e chiedono pagamenti, codici o documenti.",
      "Controlla il Fascicolo Sanitario Elettronico e segnala accessi o documenti che non riconosci.",
      "Se ricevi richieste sospette, segnala al Garante per la protezione dei dati personali e alla polizia postale."
    ]
  },
  "dni": {
    "titulo": "Codice fiscale: cosa fare",
    "descripcion": "Documenti d'identità, codice fiscale, patente, passaporto",
    "intro": "Il codice fiscale identifica una persona in quasi ogni rapporto con banche, servizi e amministrazioni. Da solo non basta per rubare un'identità, ma insieme ad altri dati sì.",
    "passi": [
      "Non condividere copie dei documenti se non sono strettamente necessarie.",
      "Controlla estratti conto, visure e richieste di finanziamento o utenze che non hai fatto.",
      "Attiva le notifiche della banca e dell'home banking per ogni operazione.",
      "Se trovi movimenti o contratti sconosciuti, segnala subito alla banca e presenta denuncia."
    ]
  },
  "tarjeta": {
    "titulo": "Carta di credito: cosa fare",
    "descripcion": "Numero, scadenza e codice di sicurezza",
    "intro": "Con numero, scadenza e codice di sicurezza si possono fare acquisti online senza avere la carta in mano. È il dato con il rischio economico più diretto.",
    "passi": [
      "Controlla i movimenti della carta e attiva le notifiche per ogni addebito.",
      "Blocca la carta dall'app o chiamando la banca e chiedi la riemissione.",
      "Se trovi addebiti che non riconosci, chiedi il rimborso e presenta denuncia.",
      "Diffida di email o SMS che chiedono di «confermare» i dati della carta."
    ]
  },
  "iban": {
    "titulo": "IBAN: cosa fare",
    "descripcion": "Coordinate bancarie e addebiti",
    "intro": "Con l'IBAN si possono attivare addebiti diretti (SDD) o bonifici truffaldini. Da solo non permette di prelevare, ma va tenuto d'occhio.",
    "passi": [
      "Controlla i movimenti del conto e gli addebiti diretti attivi.",
      "Se vedi un addebito SDD che non riconosci, chiedi alla banca di stornarlo e revocare il mandato.",
      "Segnala alla banca eventuali richieste di bonifico o comunicazioni sospette.",
      "Se hai cambiato conto di recente, avvisa chi ti paga."
    ]
  },
  "contrasena": {
    "titulo": "Password: cosa fare",
    "descripcion": "Credenziali di accesso e account",
    "intro": "Una password esposta è una chiave che non è più solo tua. Il pericolo aumenta se la usi su più servizi.",
    "passi": [
      "Cambia la password sul servizio coinvolto e su tutti quelli dove usavi la stessa.",
      "Attiva l'autenticazione a due fattori dove possibile.",
      "Controlla le sessioni attive e gli accessi recenti nei tuoi account.",
      "Usa un gestore di password e una password diversa per ogni servizio."
    ]
  },
  "contacto": {
    "titulo": "Email e telefono: cosa fare",
    "descripcion": "Dati di contatto, truffe e phishing",
    "intro": "Email, telefono e indirizzo sono dati di contatto: sembrano innocui, ma permettono truffe mirate che citano dati veri per guadagnarsi fiducia.",
    "passi": [
      "Diffida dei messaggi che citano dati o acquisti reali per chiedere pagamenti o codici.",
      "Non condividere codici OTP o password, nemmeno con chi dice di essere la tua banca.",
      "Verifica il mittente e apri i servizi solo digitando l'indirizzo ufficiale.",
      "Segnala i messaggi sospetti al Garante o alla polizia postale."
    ]
  }
}
