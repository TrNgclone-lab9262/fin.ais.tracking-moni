try {
  var themeMode = null;
  try {
    themeMode = window.localStorage.getItem('HOME_MONI_THEME_MODE');
    if (themeMode !== 'dark' && themeMode !== 'light') {
      for (var i = 0; i < window.localStorage.length; i++) {
        var key = window.localStorage.key(i);
        if (key && key.indexOf('HOME_MONI_DATA_V4') === 0) {
          var raw = window.localStorage.getItem(key);
          if (raw && raw.indexOf('"themeMode":"dark"') !== -1) {
            themeMode = 'dark';
            break;
          }
        }
      }
    }
  } catch (_storageErr) {
    themeMode = null;
  }

  var isDark = themeMode === 'dark';
  var rootEl = document.documentElement;
  if (rootEl) {
    rootEl.classList.toggle('dark', isDark);
    rootEl.style.colorScheme = isDark ? 'dark' : 'light';
  }

  var metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', isDark ? '#0B1220' : '#F6F8FB');
  }
} catch (_err) {
  // Ignore DOM errors before head finishes parsing
}
