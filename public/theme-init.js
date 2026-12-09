try {
  var metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', '#0f172a');
  }
} catch (_err) {
  // Ignore DOM errors before head finishes parsing
}
