// Inicializa o tema antes da pintura da tela sem exigir 'unsafe-inline' na CSP
try {
  var t = window.localStorage.getItem('norteia:tema');
  if (t !== 'claro') {
    document.documentElement.classList.add('dark');
  }
} catch (e) {
  document.documentElement.classList.add('dark');
}
