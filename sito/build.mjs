#!/usr/bin/env node
// Genera el sitio estático italiano de Brecce a partir de datos.json y guias.json -> dist/
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const aqui = dirname(fileURLToPath(import.meta.url))
const dist = join(aqui, 'dist')
const SITE = 'https://brecce.org'
const datos = JSON.parse(readFileSync(join(aqui, 'datos.json'), 'utf8'))
const { guide } = JSON.parse(readFileSync(join(aqui, 'guias.json'), 'utf8'))
const fichas = [...datos.fichas].sort((a, b) => b.fecha.localeCompare(a.fecha))
const AGIORNATO = datos.aggiornato
const LOGOS = new Set(
  existsSync(join(aqui, 'assets/logos'))
    ? readdirSync(join(aqui, 'assets/logos')).filter((f) => f.endsWith('.png')).map((f) => f.replace(/\.png$/, ''))
    : [],
)
const logoDe = (f) => {
  const k = f.id.replace(/-\d{4}-\d{2}-\d{2}$/, '')
  return LOGOS.has(k) ? `/logos/${k}.png` : null
}
const mono = (f) =>
  logoDe(f)
    ? `<div class="mono has-logo" aria-hidden="true"><img src="${logoDe(f)}" alt="" loading="lazy" width="32" height="32"></div>`
    : `<div class="mono" aria-hidden="true">${esc(initials(f.empresa))}</div>`

const MESI = ['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre']
const esc = (s = '') => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const fmtDate = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${MESI[m - 1]} ${y}` }
const riskClass = (r) => ({ 'Molto alto': 'molto', Alto: 'alto', Medio: 'medio', Basso: 'basso' })[r] || 'medio'
const initials = (name) => name.replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('')
const RISK_ORDER = { 'Molto alto': 4, Alto: 3, Medio: 2, Basso: 1 }

const BARS = { Basso: 1, Medio: 2, Alto: 3, 'Molto alto': 4 }
const bars = (risk) => {
  const c = riskClass(risk), n = BARS[risk] || 2
  const hs = [4, 7, 10, 13]
  return `<svg class="rb" width="16" height="14" viewBox="0 0 16 14" aria-hidden="true">${hs.map((h, i) => `<rect x="${i * 4}" y="${14 - h}" width="3" height="${h}" rx=".8" fill="currentColor" opacity="${i < n ? 1 : 0.22}"/>`).join('')}</svg>`
}


const icon = (size = 32) => `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true"><rect width="64" height="64" rx="15" fill="#10131a"/><path d="M44.1 27.9A15 15 0 1 1 32.6 18.2" fill="none" stroke="#f7f6f2" stroke-width="6" stroke-linecap="round"/><circle cx="44.6" cy="15.8" r="4.3" fill="#6f9bff"/></svg>`

function head({ title, desc, path = '/', jsonld }) {
  const canonical = SITE + path
  return `<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#f6f5f0" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0e1013" media="(prefers-color-scheme: dark)">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${canonical}">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">
<link rel="icon" type="image/png" sizes="48x48" href="/favicon-48.png">
<link rel="icon" type="image/png" sizes="96x96" href="/favicon-96.png">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<script>try{var t=localStorage.getItem('brecce-theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t)}catch(e){}</script>
<link rel="stylesheet" href="/assets/site.css">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Brecce">
<meta property="og:locale" content="it_IT">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${canonical}">
<meta name="twitter:card" content="summary">
<script type="application/ld+json">${JSON.stringify(jsonld || { '@context': 'https://schema.org', '@graph': [
    { '@type': 'Organization', '@id': SITE + '/#org', name: 'Brecce', url: SITE + '/', logo: { '@type': 'ImageObject', url: SITE + '/icon-512.png', width: 512, height: 512 }, email: 'ciao@brecce.org' },
    { '@type': 'WebSite', '@id': SITE + '/#website', url: SITE + '/', name: 'Brecce', inLanguage: 'it-IT', publisher: { '@id': SITE + '/#org' }, potentialAction: { '@type': 'SearchAction', target: SITE + '/violazioni/?q={search_term_string}', 'query-input': 'required name=search_term_string' } },
  ] })}</script>
</head>`
}

function header(active = '') {
  const item = (href, label, key) => `<a href="${href}"${active === key ? ' aria-current="page"' : ''}>${label}</a>`
  const links = [
    item('/violazioni/', 'Violazioni', 'violazioni'),
    item('/guide/', 'Guide', 'guide'),
    item('/criteri/', 'Criteri', 'criteri'),
    item('/manifesto/', 'Manifesto', 'manifesto'),
  ].join('')
  return `<header class="site">
  <div class="wrap bar">
    <a class="brand" href="/" aria-label="Brecce, home">
      ${icon(32)}
      <span>brecce</span><span class="div" aria-hidden="true"></span>
      <small>Registro civico<br>delle violazioni di dati</small>
    </a>
    <nav class="main" aria-label="Principale">${links}</nav>
    <a class="pro-link" href="/pro/">Per aziende →</a>
    <button class="theme-btn" type="button" aria-label="Cambia tema" title="Tema chiaro o scuro">
      <svg class="moon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>
      <svg class="sun" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
    </button>
    <details class="menu">
      <summary aria-label="Apri il menu di navigazione"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>Menu</summary>
      <nav class="menu-panel" aria-label="Navigazione mobile">
        <a href="/violazioni/">Violazioni</a><a href="/guide/">Guide</a><a href="/criteri/">Criteri e privacy</a><a href="/manifesto/">Manifesto</a><a href="/pro/">Per aziende</a>
      </nav>
    </details>
  </div>
</header>`
}

function footer() {
  return `<footer class="site">
  <div class="wrap">
    <div class="foot">
      <div>
        <a class="brand" href="/" style="font-size:18px">${icon(28)}<span>brecce</span></a>
        <p class="about">Registro pubblico delle violazioni di dati personali in Italia.</p>
        <a class="pro-link" href="mailto:segnala@brecce.org">Segnala una violazione →</a>
      </div>
      <div>
        <h4>Registro</h4>
        <a href="/violazioni/">Violazioni</a><a href="/violazioni/?stato=confermato">Confermate</a><a href="/violazioni/?stato=da-confermare">Da confermare</a>
      </div>
      <div>
        <h4>Per te</h4>
        <a href="/guide/">Guide</a><a href="/criteri/">Come verifichiamo</a><a href="mailto:ciao@brecce.org">Scrivici</a>
      </div>
      <div>
        <h4>Progetto</h4>
        <a href="/manifesto/">Manifesto</a><a href="/criteri/">Criteri e privacy</a><a href="/avviso-legale/">Avviso legale</a><a href="/pro/">Per aziende</a>
      </div>
    </div>
    <div class="legal">
      <span>© 2027 Brecce · Progetto indipendente · Non è un registro ufficiale e non è collegato al Garante per la protezione dei dati personali. I nomi e i loghi appartengono ai rispettivi titolari e sono usati al solo scopo di identificarli.</span>
      <span>Ispirato a <a href="https://brechas.es" target="_blank" rel="noopener">brechas.es</a> (licenza MIT)</span>
    </div>
  </div>
</footer>`
}

const page = ({ title, desc, path, active, body, jsonld, scripts = '' }) =>
  `${head({ title, desc, path, jsonld })}
<body>
${header(active)}
${body}
${footer()}
<script src="/assets/theme.js" defer></script>
${scripts}
</body>
</html>
`

// ---------- tarjetas y filas ----------
function card(f, featured = false) {
  return `<article class="card${featured ? ' featured' : ''}">
  <div class="top">${mono(f)}<div class="org">${esc(f.empresa)}<small>${fmtDate(f.fecha)}</small></div></div>
  <h3><a href="/violazione/${f.id}/">${esc(f.titulo)}</a></h3>
  <p>${esc(f.resumen)}</p>
  <div class="data">${f.expuestos.map((d) => `<span>${esc(d)}</span>`).join('')}</div>
  <div class="meta"><span class="risk r-${riskClass(f.riesgo)}">${bars(f.riesgo)}${esc(f.riesgo)}</span><span class="state ${f.confirmado ? 'ok' : 'wait'}">${f.confirmado ? '✓ Confermato' : 'Da confermare'}</span><span class="src">${f.fuentes.length} ${f.fuentes.length === 1 ? 'fonte' : 'fonti'}</span></div>
</article>`
}

const rowData = fichas.map((f) => ({
  id: f.id, e: f.empresa, t: f.titulo, r: f.resumen, riesgo: f.riesgo, fecha: f.fecha, fechaLabel: fmtDate(f.fecha),
  sector: f.sector, confirmado: f.confirmado, expuestos: f.expuestos, logo: logoDe(f),
}))

// ---------- index ----------
const latest = fichas.slice(0, 3)
const homeBody = `<main class="wrap">
  <section class="hero solo">
    <div>
      <div class="dateline"><span class="dot" aria-hidden="true"></span><b>Registro indipendente</b> · Italia · aggiornato il ${fmtDate(AGIORNATO)}</div>
      <h1>Le violazioni di dati in Italia, scheda per scheda.</h1>
      <p class="lead">Che cosa è successo, quali dati sono stati esposti e che cosa fare. Solo fatti tratti da fonti pubbliche, con il link alla fonte.</p>
      <form class="search" role="search" action="/violazioni/" method="get">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
        <input type="search" name="q" placeholder="Cerca un'azienda, un ente o un tipo di dato" aria-label="Cerca nel registro">
        <button type="submit">Cerca</button>
      </form>
      <div class="quick" aria-label="Ricerche frequenti"><span>Prova con:</span>
        <a href="/violazioni/?dato=Dati%20sanitari">dati sanitari</a><a href="/violazioni/?dato=Codice%20fiscale">codice fiscale</a><a href="/violazioni/?dato=Carta%20di%20credito">carta di credito</a><a href="/violazioni/?dato=IBAN">IBAN</a><a href="/violazioni/?dato=Password">password</a><a href="/violazioni/?dato=Recapiti">email e telefono</a>
      </div>
      <div class="trust">
        <span><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>Fonti linkate in ogni scheda</span>
        <span><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>Nessun dato delle persone coinvolte</span>
        <span><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>Correzioni sempre possibili</span>
      </div>
    </div>
  </section>

  <div class="stats-big">
    <div><b>2.415</b><span>notifiche di violazione nel 2025, il 10% in più del 2024</span></div>
    <div><b>2.800+</b><span>notifiche tra novembre e dicembre 2026, più che in tutto il 2025</span></div>
    <div><b>7,6 mln</b><span>persone coinvolte dalle violazioni del 2025</span></div>
    <div><b>37 mln €</b><span>sanzioni riscosse dal Garante nel 2025</span></div>
  </div>
  <p class="source">Fonte: relazioni e comunicazioni del Garante per la protezione dei dati personali (2025–2026). Le notifiche non sono il numero di organizzazioni coinvolte.</p>

  <section class="block" id="ultime">
    <div class="sec-head"><div class="t"><span class="eyebrow">Registro</span><h2>Ultime violazioni</h2></div><a class="more" href="/violazioni/">Vedi tutte le violazioni →</a></div>
    <div class="cards big">${latest.map((f) => card(f, false)).join('')}</div>
  </section>

  <section class="block" id="guide">
    <div class="sec-head"><div class="t"><span class="eyebrow">Guide</span><h2>Cosa fare se…</h2></div><a class="more" href="/guide/">Tutte le guide →</a></div>
    <div class="guides">${guide.map((g, i) => `<a class="guide" href="/guide/${g.key}/"><span class="n">0${i + 1}</span><span><b>${esc(g.titolo)}</b><small>${esc(g.sottotitolo)}</small></span><svg class="arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>`).join('')}</div>
  </section>

  <section class="block" aria-label="Rapporto annuale">
    <a class="report-band" href="/2026/">
      <span class="rb-cover">${improntaSVG(86)}</span>
      <span class="rb-text"><span class="eyebrow">Rapporto annuale</span><b>L'impronta del 2026</b><small>Schede, organizzazioni e fonti del primo anno del registro. Ogni linea è una scheda.</small></span>
      <svg class="arrow" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
    </a>
  </section>

  <section aria-label="Per aziende">
    <div class="b2b">
      <div>
        <span class="eyebrow">Per aziende e professionisti</span>
        <h2>Saperlo prima, senza cercare ogni giorno.</h2>
        <p>Avvisi tempestivi, feed dati e report sulle organizzazioni e sui fornitori che segui. Il registro pubblico resta gratuito per tutti.</p>
      </div>
      <div>
        <ul><li>Avvisi via email quando compare un'azienda o un fornitore</li><li>API e feed JSON per integrarli nei tuoi sistemi</li><li>Report su misura per due diligence, sinistri e cause</li></ul>
        <div class="cta-row"><a class="btn" href="/pro/">Scopri i piani · da 99 €/mese</a><a class="alt" href="/criteri/">Il registro è gratuito →</a></div>
      </div>
    </div>
  </section>
</main>`

// ---------- lista ----------
const opts = (name, values) => values.map(([v, label, extra = '']) => `<label class="opt"><input type="checkbox" name="${name}" value="${esc(v)}"><span class="box">✓</span>${extra}${esc(label)}<span class="count"></span></label>`).join('')
const riesgoOpts = [['Molto alto', 'Molto alto', '<i class="d d-molto"></i>'], ['Alto', 'Alto', '<i class="d d-alto"></i>'], ['Medio', 'Medio', '<i class="d d-medio"></i>'], ['Basso', 'Basso', '<i class="d d-basso"></i>']]
const anios = [...new Set(fichas.map((f) => f.fecha.slice(0, 4)))].sort().reverse()
const settori = [...new Set(fichas.map((f) => f.sector))].sort((a, b) => a.localeCompare(b, 'it'))
const dati = [...new Set(fichas.flatMap((f) => f.expuestos))].sort((a, b) => a.localeCompare(b, 'it'))

const listaBody = `<main class="wrap">
  <div class="pagehead">
    <div class="crumbs"><a href="/">Home</a><span aria-hidden="true">/</span><span>Violazioni</span></div>
    <span class="eyebrow">Registro</span>
    <h1>Violazioni</h1>
    <p class="sub">Tutte le schede pubblicate, dalla più recente. Filtra per rischio, anno, settore o tipo di dato.</p>
  </div>
  <div class="layout">
    <details class="fbox" open>
      <summary>Filtri</summary>
      <div class="fg"><h3>Rischio</h3><div class="opts">${opts('riesgo', riesgoOpts)}</div></div>
      <div class="fg"><h3>Anno</h3><div class="opts">${opts('anno', anios.map((a) => [a, a]))}</div></div>
      <div class="fg"><h3>Settore</h3><div class="opts">${opts('settore', settori.map((s) => [s, s]))}</div></div>
      <div class="fg"><h3>Tipo di dato</h3><div class="opts">${opts('dato', dati.map((d) => [d, d]))}</div></div>
      <div class="fg"><h3>Stato</h3><div class="opts">${opts('stato', [['confermato', 'Confermato'], ['da-confermare', 'Da confermare']])}</div></div>
    </details>
    <section aria-label="Risultati">
      <div class="toolbar">
        <span class="count" id="conteggio"><b>${fichas.length}</b> violazioni · aggiornate il ${fmtDate(AGIORNATO)}</span>
        <span class="grow"></span>
        <input type="search" id="q" placeholder="Cerca azienda, titolo o dato" aria-label="Cerca nelle violazioni">
        <label class="sort">Ordina per
          <select id="ordine" aria-label="Ordina i risultati"><option value="recenti">Più recenti</option><option value="rischio">Rischio più alto</option><option value="nome">Nome A–Z</option></select>
        </label>
      </div>
      <div class="rows" id="rows"></div>
    </section>
  </div>
</main>

<script id="registro" type="application/json">${JSON.stringify(rowData)}</script>
<script src="/assets/site.js" defer></script>`

// ---------- ficha ----------
function fichaPage(f) {
  const conf = f.confirmado
  const otros = fichas.filter((x) => x.id !== f.id).slice(0, 2)
  const pasos = String(f.consejo).split(/(?<=\.)\s+/).filter((s) => s.trim().length > 3).slice(0, 4)
  const body = `<main class="wrap">
  <nav class="crumbs" aria-label="Percorso"><a href="/">Home</a><span aria-hidden="true">/</span><a href="/violazioni/">Violazioni</a><span aria-hidden="true">/</span><span>${esc(f.empresa)}</span></nav>
  <header class="head">
    <div class="tagrow">
      <span class="risk r-${riskClass(f.riesgo)}">${bars(f.riesgo)}Rischio ${esc(f.riesgo.toLowerCase())}</span>
      <span class="state ${conf ? 'ok' : 'wait'}">${conf ? '✓ Confermato dall\'organizzazione' : 'Da confermare'}</span>
      <span>·</span><span>${f.fuentes.length} ${f.fuentes.length === 1 ? 'fonte' : 'fonti'}</span>
    </div>
    <h1>${esc(f.titulo)}</h1>
    <div class="orgline">
      <span class="mono${logoDe(f) ? ' has-logo' : ''}" aria-hidden="true">${logoDe(f) ? `<img src="${logoDe(f)}" alt="" width="36" height="36">` : esc(initials(f.empresa))}</span>
      <span><b>${esc(f.empresa)}</b><small>${esc(f.sector)} · segnalata il ${fmtDate(f.fecha)}</small></span>
    </div>
  </header>
  <div class="layout ficha">
    <article class="prose">
      <div class="callout${conf ? ' ok' : ''}">${conf ? 'Incidente confermato dall\'organizzazione o da una fonte ufficiale. La scheda cita le fonti originali.' : `Scheda da confermare: l'organizzazione non ha confermato la violazione. ${f.revisar ? 'Revisione prevista il ' + fmtDate(f.revisar) + '.' : ''}`}</div>
      <section><h2>Che cosa è successo</h2><p>${esc(f.hechos)}</p></section>
      <section><h2>Quali dati sono stati esposti</h2>
        <div class="datagroup"><h3>Dati coinvolti</h3><div class="datachips">${f.expuestos.map((d) => `<span>${esc(d)}</span>`).join('')}</div></div>
        <p>${esc(f.datos)}</p>
      </section>
      <section><h2>La risposta dell'organizzazione</h2><p>${esc(f.respuesta)}</p></section>
      <section><h2>Che cosa fare</h2><ol class="steps">${pasos.map((p) => `<li>${esc(p)}</li>`).join('')}</ol></section>
      <section><h2>Fonti</h2><ol class="sources">${f.fuentes.map((s, i) => `<li><span class="n">${i + 1}</span><div><b>${esc(s.medio)} · ${esc(s.titolo)}</b><small>Fonte originale</small><br><a href="${esc(s.url)}" target="_blank" rel="noopener nofollow">Leggi la fonte →</a></div></li>`).join('')}</ol></section>
    </article>
    <aside class="side" aria-label="In breve">
      <div class="panel"><h3>In breve</h3>
        <dl style="margin:0">
          <div class="kv"><dt>Rischio</dt><dd class="risk r-${riskClass(f.riesgo)}">${bars(f.riesgo)}${esc(f.riesgo)}</dd></div>
          <div class="kv"><dt>Stato</dt><dd>${conf ? 'Confermato' : 'Da confermare'}</dd></div>
          <div class="kv"><dt>Segnalata il</dt><dd>${fmtDate(f.fecha)}</dd></div>
          ${f.revisar ? `<div class="kv"><dt>Revisione</dt><dd>${fmtDate(f.revisar)}</dd></div>` : ''}
          <div class="kv"><dt>Settore</dt><dd>${esc(f.sector)}</dd></div>
          <div class="kv"><dt>Dati</dt><dd>${esc(f.expuestos.join(', '))}</dd></div>
        </dl>
      </div>
      <div class="panel"><h3>Sei l'organizzazione?</h3><p>Puoi chiedere una correzione o una rettifica: rispondiamo e, se la fonte non sostiene quanto pubblicato, correggiamo o rimuoviamo.</p><a class="btn" href="mailto:correzioni@brecce.org?subject=Correzione%20scheda%20${encodeURIComponent(f.id)}">Chiedi una correzione</a></div>
      <div class="panel"><h3>Altre violazioni recenti</h3><div class="related">${otros.map((o) => `<a href="/violazione/${o.id}/"><b>${esc(o.empresa)}</b><small>${esc(o.titulo)} · ${fmtDate(o.fecha)}</small></a>`).join('')}</div></div>
    </aside>
  </div>
</main>`
  const ld = { '@context': 'https://schema.org', '@type': 'Article', headline: f.titulo, description: f.resumen, datePublished: f.fecha, dateModified: f.revision || f.fecha, inLanguage: 'it-IT', mainEntityOfPage: SITE + `/violazione/${f.id}/`, author: { '@type': 'Organization', name: 'Brecce', url: SITE + '/' }, publisher: { '@id': SITE + '/#org' } }
  return { body, ld, title: `${f.titulo} · ${f.empresa} · Brecce`, desc: `${f.empresa}: ${f.resumen}. ${f.confirmado ? 'Confermato.' : 'Da confermare.'} Fonti e cosa fare.`, path: `/violazione/${f.id}/` }
}

// ---------- guides ----------
const guideIndexBody = `<main class="wrap">
  <div class="pagehead"><div class="crumbs"><a href="/">Home</a><span aria-hidden="true">/</span><span>Guide</span></div><span class="eyebrow">Guide</span><h1>Cosa fare se…</h1><p class="sub">Sei passaggi pratici per capire cosa fare quando i tuoi dati sono stati esposti. Non sono consulenza legale: sono indicazioni di buon senso, con i riferimenti utili.</p></div>
  <section class="block" style="padding-top:28px"><div class="guides">${guide.map((g, i) => `<a class="guide" href="/guide/${g.key}/"><span class="n">0${i + 1}</span><span><b>${esc(g.titolo)}</b><small>${esc(g.sottotitolo)}</small></span><svg class="arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>`).join('')}</div></section>
</main>`

function guiaPage(g) {
  const body = `<main class="wrap">
  <nav class="crumbs" aria-label="Percorso"><a href="/">Home</a><span aria-hidden="true">/</span><a href="/guide/">Guide</a><span aria-hidden="true">/</span><span>${esc(g.titolo)}</span></nav>
  <article class="doc">
    <span class="eyebrow">Guida</span>
    <h1>${esc(g.titolo)}</h1>
    <p class="muted" style="font-size:18px">${esc(g.sottotitolo)}</p>
    <p>${esc(g.intro)}</p>
    <h2>Che cosa fare, in pratica</h2>
    <ol class="steps">${g.passi.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>
    <h2>Dove segnalare</h2>
    <p>Puoi segnalare richieste sospette o violazioni dei tuoi dati al <a class="inline" href="https://www.garanteprivacy.it" target="_blank" rel="noopener">Garante per la protezione dei dati personali</a> e alla <a class="inline" href="https://www.commissariatodips.it" target="_blank" rel="noopener">polizia postale</a>. Se il reato è già avvenuto, presenta denuncia.</p>
    <p><a class="inline" href="/violazioni/?dato=${encodeURIComponent(g.titolo === 'Email e telefono' ? 'Recapiti' : g.titolo === 'Carta di credito' ? 'Carta di credito' : g.titolo)}">Vedi le violazioni che hanno coinvolto questi dati →</a></p>
    <p><a class="inline" href="/guide/">← Tutte le guide</a></p>
  </article>
</main>`
  return { body, title: `${g.titolo}: cosa fare · Brecce`, desc: `${g.titolo}: ${g.sottotitolo}. Cosa fare in pratica se i tuoi dati sono stati esposti.`, path: `/guide/${g.key}/` }
}

// ---------- docs ----------
const criteriBody = `<main class="wrap"><nav class="crumbs" aria-label="Percorso"><a href="/">Home</a><span aria-hidden="true">/</span><span>Criteri e privacy</span></nav>
<article class="doc">
  <span class="eyebrow">Progetto</span>
  <h1>Criteri, verifica e privacy</h1>
  <h2>Chi siamo</h2>
  <p>Brecce è un progetto civico indipendente, fondato da Enrique Mayor. Non è un registro ufficiale e non è collegato al Garante per la protezione dei dati personali né ad altre amministrazioni. I costi sono a carico del fondatore: nessun annuncio, nessuno sponsor.</p>
  <h2>Che cosa pubblichiamo</h2>
  <p>Schede su incidenti di sicurezza ed esposizioni di dati personali avvenuti in Italia che hanno avuto diffusione pubblica: comunicati dell'organizzazione coinvolta, provvedimenti o note di autorità e organi di informazione. Ogni scheda cita le proprie fonti.</p>
  <p>Non pubblichiamo dati personali delle persone coinvolte, né identificativi, né file diffusi illecitamente, né rivendicazioni di attaccanti privi di altre fonti.</p>
  <h2>Come verifichiamo</h2>
  <table><thead><tr><th>Stato</th><th>Significato</th></tr></thead><tbody>
    <tr><td><b>Confermato dall'organizzazione</b></td><td>L'organizzazione coinvolta o un'autorità conferma l'incidente.</td></tr>
    <tr><td><b>Da confermare</b></td><td>Esistono una o più fonti pubbliche, ma l'organizzazione non ha confermato. Indichiamo una data di revisione.</td></tr>
    <tr><td><b>Solo fonte dell'attaccante</b></td><td>Non pubblichiamo.</td></tr>
  </tbody></table>
  <p>Le schede sono generate in modo automatizzato a partire da fonti pubbliche, con l'ausilio di modelli linguistici, e riviste secondo questi criteri. Ognuna richiede almeno una citazione letterale verificata sul testo della fonte; quelle che non la superano restano fuori. Date e dati sono confrontati con la fonte linkata.</p>
  <h2>Come stimiamo il rischio</h2>
  <ul>
    <li><b>Molto alto:</b> dati sanitari o carte di pagamento che consentono pagamenti fraudolenti.</li>
    <li><b>Alto:</b> documenti d'identità (codice fiscale, carta d'identità, patente), dati bancari (IBAN), contratti, password.</li>
    <li><b>Medio:</b> dati di contatto o di profilo.</li>
    <li><b>Basso:</b> solo l'indirizzo email.</li>
  </ul>
  <p class="muted">Non è una valutazione ufficiale.</p>
  <h2>Come chiedere una correzione</h2>
  <p>Chiunque, persona o organizzazione, può chiedere la correzione o la rimozione di una scheda scrivendo a <a class="inline" href="mailto:correzioni@brecce.org">correzioni@brecce.org</a>. Rispondiamo in un tempo ragionevole; se la fonte non sostiene quanto pubblicato, correggiamo o rimuoviamo.</p>
  <h2>Privacy</h2>
  <ul>
    <li>Non usiamo cookie di tracciamento né analisi di terze parti.</li>
    <li>Le email ricevute servono solo a gestire la segnalazione o la correzione.</li>
    <li>Non ospitiamo dati diffusi illecitamente e non verifichiamo se un singolo indirizzo email è stato coinvolto.</li>
  </ul>
</article></main>`

const avvisoBody = `<main class="wrap"><nav class="crumbs" aria-label="Percorso"><a href="/">Home</a><span aria-hidden="true">/</span><span>Avviso legale</span></nav>
<article class="doc">
  <span class="eyebrow">Progetto</span>
  <h1>Avviso legale</h1>
  <h2>Chi è il titolare</h2>
  <ul>
    <li><b>Titolare:</b> Enrique Mayor</li>
    <li><b>Email:</b> <a class="inline" href="mailto:ciao@brecce.org">ciao@brecce.org</a></li>
  </ul>
  <p>Brecce è un progetto personale, gratuito e indipendente. Non ospita pubblicità né sponsor e non appartiene ad alcuna azienda o amministrazione, né al Garante per la protezione dei dati personali. Non è un registro ufficiale.</p>
  <h2>Che cosa pubblichiamo e con quale criterio</h2>
  <p>Le schede raccolgono incidenti di sicurezza ed esposizioni di dati personali che hanno avuto diffusione pubblica, con il link alle fonti. I criteri di verifica, la stima del rischio e il trattamento dei dati sono descritti nella pagina <a class="inline" href="/criteri/">Criteri e privacy</a>.</p>
  <p>Le schede possono essere generate automaticamente a partire da fonti pubbliche e vengono controllate secondo i criteri pubblicati. Se rilevi un errore, scrivi a <a class="inline" href="mailto:correzioni@brecce.org">correzioni@brecce.org</a>: correggiamo o rimuoviamo ciò che non è sostenuto dalle fonti.</p>
  <h2>Codice, testi e marchi</h2>
  <p>Il codice è aperto e distribuito con licenza MIT. I nomi e i loghi di aziende e organizzazioni appartengono ai rispettivi titolari e sono usati al solo scopo di identificarli. Citare le schede è libero; è gradito un link con l'indicazione della fonte.</p>
  <h2>Limitazione di responsabilità</h2>
  <p>Le informazioni hanno finalità informative e di interesse pubblico. Non costituiscono consulenza legale. Brecce non ospita né collega dati rubati o diffusi illecitamente.</p>
</article></main>`

const manifestoBody = `<main class="wrap"><nav class="crumbs" aria-label="Percorso"><a href="/">Home</a><span aria-hidden="true">/</span><span>Manifesto</span></nav>
<article class="doc">
  <span class="eyebrow">Progetto</span>
  <h1>Manifesto</h1>
  <p>Ogni settimana arriva un'email che dice che i miei dati sono stati esposti. A volte è una banca, a volte un negozio online, a volte un servizio che non ricordavo nemmeno di aver usato.</p>
  <p>Quando succede, la domanda è sempre la stessa: che cosa è successo davvero, quali dati erano miei, che cosa devo fare adesso? Le risposte sono sparse tra comunicati scritti in burocratese, articoli di giornale e siti che vogliono solo il mio indirizzo email.</p>
  <p><b>Brecce</b> prova a metterle insieme. Un registro pubblico, gratuito e indipendente delle violazioni di dati personali in Italia: una scheda per ogni caso, con le fonti linkate, una stima del rischio e due righe su che cosa fare.</p>
  <p>Non è un registro ufficiale. Non siamo il Garante. Non pubblichiamo dati rubati e non chiediamo i tuoi. Se sbagliamo, correggiamo: chiunque può scriverci.</p>
  <p>Il codice è aperto (MIT) e nasce da <a class="inline" href="https://brechas.es" target="_blank" rel="noopener">brechas.es</a>, il progetto di Miguel Ángel Durán (midudev) che fa lo stesso per la Spagna. Grazie, Midu.</p>
  <p><b>Enrique Mayor</b><br>fondatore di Brecce</p>
</article></main>`

const proBody = `<main class="wrap"><nav class="crumbs" aria-label="Percorso"><a href="/">Home</a><span aria-hidden="true">/</span><span>Per aziende</span></nav>
<article class="doc" style="max-width:1040px">
  <span class="eyebrow">Per aziende e professionisti</span>
  <h1>Per aziende, professionisti e assicurazioni</h1>
  <p class="muted">Il registro pubblico è e resterà gratuito. Chi ha bisogno di sapere prima — e in blocco — può sottoscrivere un piano di vigilanza, accedere ai dati via API o richiedere un report.</p>
  <div class="plans">
    <div class="plan">
      <h2>Vigilanza</h2>
      <p class="sub2">Per DPO, consulenti e aziende</p>
      <p class="price">99 €<small> / mese</small></p>
      <p class="sub2">fino a 10 aziende: 249 €/mese</p>
      <ul><li>Email entro poche ore dalla pubblicazione</li><li>Monitoraggio di aziende, enti e settori</li><li>Fino a 3 utenti</li><li>Elenco fornitori e partner</li></ul>
      <a class="btn" href="mailto:ciao@brecce.org?subject=Vigilanza">Attiva la prova gratuita</a>
    </div>
    <div class="plan">
      <h2>API e feed</h2>
      <p class="sub2">Per software, assicurazioni e piattaforme</p>
      <p class="price">da 199 €<small> / mese</small></p>
      <p class="sub2">Prezzo in base al volume</p>
      <ul><li>Feed JSON strutturato, aggiornato in continuo</li><li>Webhook sulle nuove schede</li><li>Licenza d'uso commerciale dei dati del registro</li></ul>
      <a class="btn" href="mailto:ciao@brecce.org?subject=API">Contattaci</a>
    </div>
    <div class="plan">
      <h2>Report</h2>
      <p class="sub2">Per due diligence, sinistri e cause</p>
      <p class="price">da 500 €<small> / report</small></p>
      <p class="sub2">Consegna in 48 ore</p>
      <ul><li>Dossier su una o più organizzazioni</li><li>Incidenti, date, dati coinvolti, fonti</li><li>Esposizione verso fornitori e settore</li></ul>
      <a class="btn" href="mailto:ciao@brecce.org?subject=Report">Richiedi un preventivo</a>
    </div>
  </div>
  <p style="margin-top:22px"><b>Indipendenza.</b> La pubblicazione e la modifica delle schede non si comprano: non rimuoviamo casi, non vendiamo «verifiche» né posizioni. I piani a pagamento riguardano tempestività, comodità e dati.</p>
  <h2>Domande frequenti</h2>
  <p><b>Come funziona la prova gratuita?</b> Ti mandiamo un primo avviso reale sulle aziende che indichi. Se ti è utile, si parte.</p>
  <p><b>Da dove vengono i dati?</b> Da fonti pubbliche: comunicati, autorità e stampa. Ogni scheda cita le sue fonti. Puoi consultare i <a class="inline" href="/criteri/">criteri</a>.</p>
  <p><b>Posso chiedere la correzione di una scheda?</b> Sì, sempre e gratuitamente: scrivi a <a class="inline" href="mailto:correzioni@brecce.org">correzioni@brecce.org</a>.</p>
</article></main>`

const notFoundBody = `<main class="wrap"><article class="doc"><span class="eyebrow">Errore 404</span><h1>Questa pagina non esiste.</h1><p>Forse il link è cambiato o la scheda è stata spostata.</p><p><a class="inline" href="/">Torna al registro</a> oppure <a class="inline" href="/violazioni/">cerca tra le violazioni</a>.</p></article></main>`


// ---------- rapporto annuale: L'impronta ----------
function improntaSVG(w = 280) {
  const cols = ['#00A65E', '#F4F5F0', '#D7263D']
  const rings = [[104,122,-8,140,300],[90,106,-5,140,300],[74,90,-2,140,300],[58,74,2,140,300],[44,58,5,140,300],[31,42,4,140,300],[19,26,0,150,280],[9,12,0,160,260]]
  const cx = 130, cy = 136
  const pt = (rx, ry, rot, a) => { const r = a * Math.PI / 180; const x = rx * Math.cos(r), y = ry * Math.sin(r); const cr = rot * Math.PI / 180; return [cx + x * Math.cos(cr) - y * Math.sin(cr), cy + x * Math.sin(cr) + y * Math.cos(cr)] }
  const paths = rings.map(([rx, ry, rot, a0, sw], i) => {
    const a1 = a0 + sw
    const [x0, y0] = pt(rx, ry, rot, a0), [x1, y1] = pt(rx, ry, rot, a1)
    return `<path d="M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${rx} ${ry} ${rot} ${sw > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="${cols[i % 3]}" stroke-width="5.5" stroke-linecap="round"/>`
  }).join('')
  return `<svg viewBox="0 0 260 272" width="${w}" height="${Math.round(w * 272 / 260)}" role="img" aria-label="Impronta tricolore">${paths}</svg>`
}

const anno = '2026'
const delAnno = fichas.filter((f) => f.fecha.startsWith(anno))
const confAnno = delAnno.filter((f) => f.confirmado).length
const fontiAnno = delAnno.reduce((n, f) => n + f.fuentes.length, 0)
const orgAnno = new Set(delAnno.map((f) => f.empresa)).size
const settoriAnno = new Set(delAnno.map((f) => f.sector)).size
const reportBody = `<main class="wrap">
  <nav class="crumbs" aria-label="Percorso"><a href="/">Home</a><span aria-hidden="true">/</span><span>L'impronta del ${anno}</span></nav>
  <section class="impronta">
    <div class="impronta-cover">
      ${improntaSVG(300)}
      <p>Ogni linea è una scheda publicata. Verde, bianco e rosso come il Paese.</p>
    </div>
    <div class="impronta-text">
      <span class="eyebrow">Rapporto annuale</span>
      <h1>L'impronta del ${anno}</h1>
      <p class="lead">Quello che il registro ha documentato in Italia nel ${anno}: schede, organizzazioni, fonti e settori. Un colpo d'occhio, non un bilancio ufficiale.</p>
      <div class="impronta-stats">
        <div><b>${delAnno.length}</b><span>schede nel ${anno}</span></div>
        <div><b>${confAnno}</b><span>confermate dall'organizzazione o da una fonte ufficiale</span></div>
        <div><b>${orgAnno}</b><span>organizzazioni coinvolte</span></div>
        <div><b>${fontiAnno}</b><span>fonti linkate</span></div>
        <div><b>${settoriAnno}</b><span>settori</span></div>
      </div>
      <p><a class="btn" href="/violazioni/?anno=${anno}" style="max-width:260px">Vedi tutte le violazioni del ${anno}</a></p>
    </div>
  </section>
  <section class="block">
    <div class="sec-head"><div class="t"><span class="eyebrow">Registro</span><h2>Le schede del ${anno}</h2></div></div>
    <div class="cards big">${delAnno.slice(0, 6).map((f) => card(f, false)).join('')}</div>
  </section>
</main>`

// ---------- escribir ----------
rmSync(dist, { recursive: true, force: true })
mkdirSync(dist, { recursive: true })
const write = (rel, content) => { const p = join(dist, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, content) }

write('index.html', page({ title: 'Brecce · Registro pubblico delle violazioni di dati in Italia', desc: 'Registro civico indipendente delle violazioni di dati personali in Italia: cosa è successo, quali dati sono stati esposti e cosa fare.', path: '/', active: '', body: homeBody }))
write('violazioni/index.html', page({ title: 'Violazioni · Brecce', desc: 'Tutte le schede sulle violazioni di dati personali in Italia. Filtra per rischio, anno, settore o tipo di dato.', path: '/violazioni/', active: 'violazioni', body: listaBody }))
for (const f of fichas) {
  const p = fichaPage(f)
  write(`violazione/${f.id}/index.html`, page({ title: p.title, desc: p.desc, path: p.path, active: 'violazioni', body: p.body, jsonld: p.ld }))
}
write('guide/index.html', page({ title: 'Guide: cosa fare se i tuoi dati sono stati esposti · Brecce', desc: 'Sei guide pratiche: dati sanitari, codice fiscale, carta di credito, IBAN, password, email e telefono.', path: '/guide/', active: 'guide', body: guideIndexBody }))
for (const g of guide) {
  const p = guiaPage(g)
  write(`guide/${g.key}/index.html`, page({ title: p.title, desc: p.desc, path: p.path, active: 'guide', body: p.body }))
}
write('criteri/index.html', page({ title: 'Criteri, verifica e privacy · Brecce', desc: 'Come verifichiamo le violazioni, come stimiamo il rischio e come trattiamo i dati.', path: '/criteri/', active: 'criteri', body: criteriBody }))
write('avviso-legale/index.html', page({ title: 'Avviso legale · Brecce', desc: 'Titolare, natura del progetto e limitazione di responsabilità.', path: '/avviso-legale/', active: '', body: avvisoBody }))
write('manifesto/index.html', page({ title: 'Manifesto · Brecce', desc: 'Perché esiste Brecce: un registro pubblico, gratuito e indipendente delle violazioni di dati in Italia.', path: '/manifesto/', active: 'manifesto', body: manifestoBody }))
write(`${anno}/index.html`, page({ title: `L'impronta del ${anno} · Brecce`, desc: `Il rapporto annuale di Brecce: ${delAnno.length} schede, ${orgAnno} organizzazioni e ${fontiAnno} fonti sul ${anno} in Italia.`, path: `/${anno}/`, active: '', body: reportBody }))
write('pro/index.html', page({ title: 'Per aziende e professionisti · Brecce', desc: 'Piani di vigilanza, API e report per aziende, DPO e assicurazioni. Il registro pubblico resta gratuito.', path: '/pro/', active: '', body: proBody }))
write('404.html', page({ title: 'Pagina non trovata · Brecce', desc: 'La pagina cercata non esiste.', path: '/404.html', active: '', body: notFoundBody }))

// assets e icone
mkdirSync(join(dist, 'assets'), { recursive: true })
cpSync(join(aqui, 'assets/site.css'), join(dist, 'assets/site.css'))
cpSync(join(aqui, 'assets/site.js'), join(dist, 'assets/site.js'))
cpSync(join(aqui, 'assets/theme.js'), join(dist, 'assets/theme.js'))
if (LOGOS.size) cpSync(join(aqui, 'assets/logos'), join(dist, 'logos'), { recursive: true })
const iconsSrc = join(aqui, '..', 'italia', 'coming-soon')
for (const f of ['favicon.ico', 'favicon.svg', 'favicon-16.png', 'favicon-32.png', 'favicon-48.png', 'favicon-96.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'site.webmanifest']) {
  cpSync(join(iconsSrc, f), join(dist, f))
}
write('data/registro.json', JSON.stringify(rowData, null, 1))
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`)

const urls = [
  '/', '/violazioni/', ...fichas.map((f) => `/violazione/${f.id}/`), '/guide/', ...guide.map((g) => `/guide/${g.key}/`), '/criteri/', '/avviso-legale/', '/manifesto/', '/pro/', `/${anno}/`,
]
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${AGIORNATO}</lastmod></url>`).join('\n')}\n</urlset>\n`)

console.log(`Generado dist/: ${urls.length} URLs, ${fichas.length} fichas, ${guide.length} guías`)
