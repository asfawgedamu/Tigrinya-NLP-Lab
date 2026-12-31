// Runs synchronously before first paint (CSP-safe external script under script-src 'self')
// so ThemeContext and CSS never flash light-to-dark or dark-to-light.
(function () {
  try {
    var saved = localStorage.getItem('preferred-theme');
    var theme = saved === 'light' || saved === 'dark' ? saved : 'dark';
    var root = document.documentElement;
    root.dataset.theme = theme;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  } catch (e) {
    // Ignore storage access errors in restricted contexts
  }
})();
