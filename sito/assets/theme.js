// Tema chiaro/scuro: pulsante in testata, preferenza salvata in localStorage
(function () {
  var root = document.documentElement
  var btn = document.querySelector('.theme-btn')
  if (!btn) return
  function current() {
    var t = root.getAttribute('data-theme')
    if (t === 'dark' || t === 'light') return t
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  function apply(t) {
    root.setAttribute('data-theme', t)
    btn.setAttribute('aria-label', t === 'dark' ? 'Passa al tema chiaro' : 'Passa al tema scuro')
    btn.setAttribute('aria-pressed', t === 'dark' ? 'true' : 'false')
  }
  apply(current())
  btn.addEventListener('click', function () {
    var next = current() === 'dark' ? 'light' : 'dark'
    apply(next)
    try { localStorage.setItem('brecce-theme', next) } catch (e) {}
  })
})()
