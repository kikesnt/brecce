// Filtro, ricerca e ordinamento lato client per la pagina /violazioni/
(function () {
  const rowsEl = document.getElementById('rows')
  if (!rowsEl) return
  const data = JSON.parse(document.getElementById('registro').textContent || '[]')
  const qInput = document.getElementById('q')
  const sortSel = document.getElementById('ordine')
  const countEl = document.getElementById('conteggio')
  const RISK = { 'Molto alto': 4, Alto: 3, Medio: 2, Basso: 1 }
  const CLASS = { 'Molto alto': 'molto', Alto: 'alto', Medio: 'medio', Basso: 'basso' }
  const BARS = { 'Basso': 1, 'Medio': 2, 'Alto': 3, 'Molto alto': 4 }
  const bars = (risk) => {
    const n = BARS[risk] || 2, hs = [4, 7, 10, 13]
    return `<svg class="rb" width="16" height="14" viewBox="0 0 16 14" aria-hidden="true">${hs.map((h, i) => `<rect x="${i * 4}" y="${14 - h}" width="3" height="${h}" rx=".8" fill="currentColor" opacity="${i < n ? 1 : 0.22}"/>`).join('')}</svg>`
  }
  const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
  const norm = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const params = new URLSearchParams(location.search)

  // inizializza dai parametri URL
  const qp = (k) => params.getAll(k).flatMap((v) => v.split(',')).filter(Boolean)
  if (qInput && params.get('q')) qInput.value = params.get('q')
  const setChecked = (name, values) => {
    document.querySelectorAll(`input[name="${name}"]`).forEach((c) => { c.checked = values.includes(c.value) })
  }
  setChecked('riesgo', qp('rischio'))
  setChecked('anno', qp('anno'))
  setChecked('settore', qp('settore'))
  setChecked('dato', qp('dato'))
  setChecked('stato', qp('stato'))

  const getChecked = (name) => [...document.querySelectorAll(`input[name="${name}"]:checked`)].map((c) => c.value)

  function filtered() {
    const q = norm(qInput ? qInput.value.trim() : '')
    const riesgo = getChecked('riesgo'), anno = getChecked('anno'), settore = getChecked('settore'), dato = getChecked('dato'), stato = getChecked('stato')
    const list = data.filter((f) => {
      if (riesgo.length && !riesgo.includes(f.riesgo)) return false
      if (anno.length && !anno.includes(f.fecha.slice(0, 4))) return false
      if (settore.length && !settore.includes(f.sector)) return false
      if (dato.length && !f.expuestos.some((d) => dato.includes(d))) return false
      if (stato.length) {
        const st = f.confirmado ? 'confermato' : 'da-confermare'
        if (!stato.includes(st)) return false
      }
      if (q) {
        const hay = norm([f.e, f.t, f.r, f.sector, f.expuestos.join(' ')].join(' '))
        if (!q.split(/\s+/).every((w) => hay.includes(w))) return false
      }
      return true
    })
    const ord = sortSel ? sortSel.value : 'recenti'
    list.sort((a, b) => {
      if (ord === 'rischio') return (RISK[b.riesgo] - RISK[a.riesgo]) || b.fecha.localeCompare(a.fecha)
      if (ord === 'nome') return a.e.localeCompare(b.e, 'it')
      return b.fecha.localeCompare(a.fecha)
    })
    return list
  }

  function rowHtml(f) {
    const mono = f.e.replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('')
    const logo = f.logo
      ? `<span class="mono has-logo" aria-hidden="true"><img src="${esc(f.logo)}" alt="" width="26" height="26" loading="lazy"></span>`
      : `<span class="mono" aria-hidden="true">${esc(mono)}</span>`
    return `<article class="row">
      <div>
        <div class="who">${logo}<b>${esc(f.e)}</b><span>· ${esc(f.fechaLabel)}</span></div>
        <h2><a href="/violazione/${esc(f.id)}/">${esc(f.t)}</a></h2>
        <div class="chips">${f.expuestos.map((d) => `<span>${esc(d)}</span>`).join('')}</div>
      </div>
      <div class="side">
        <span class="risk r-${CLASS[f.riesgo] || 'medio'}">${bars(f.riesgo)}${esc(f.riesgo)}</span>
        <span class="state ${f.confirmado ? 'ok' : 'wait'}">${f.confirmado ? '✓ Confermato dall\'azienda' : 'Da confermare'}</span>
      </div>
    </article>`
  }

  function syncUrl() {
    const p = new URLSearchParams()
    const q = qInput ? qInput.value.trim() : ''
    if (q) p.set('q', q)
    const add = (k, v) => { if (v.length) p.set(k, v.join(',')) }
    add('rischio', getChecked('riesgo')); add('anno', getChecked('anno')); add('settore', getChecked('settore')); add('dato', getChecked('dato')); add('stato', getChecked('stato'))
    const s = p.toString()
    history.replaceState(null, '', location.pathname + (s ? '?' + s : ''))
  }

  function render() {
    const list = filtered()
    rowsEl.innerHTML = list.length
      ? list.map(rowHtml).join('')
      : `<div class="empty">Nessuna violazione corrisponde ai filtri.<br><a class="more" href="/violazioni/">Azzera i filtri</a></div>`
    if (countEl) countEl.innerHTML = `<b>${list.length}</b> ${list.length === 1 ? 'violazione' : 'violazioni'}`
    syncUrl()
  }

  let t
  if (qInput) qInput.addEventListener('input', () => { clearTimeout(t); t = setTimeout(render, 120) })
  document.querySelectorAll('.fbox input[type=checkbox]').forEach((c) => c.addEventListener('change', render))
  if (sortSel) sortSel.addEventListener('change', render)
  render()
})()
