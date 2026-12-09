// Highlight the current section in the magazine navigation.
(() => {
  const current = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.main-nav a').forEach(link => {
    if (link.getAttribute('href') === current) {
      link.setAttribute('aria-current', 'page');
      link.style.textDecoration = 'underline';
      link.style.textUnderlineOffset = '5px';
    }
  });
})();
