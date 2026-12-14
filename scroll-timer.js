/* Tim Timer - thin reading-progress bar at the top of every page.
   Personality: quiet, calm, never in the way. Our own code, open source, no libraries.
   Uses native CSS scroll-driven animation where supported; JS fallback elsewhere. */
(function () {
  if (window.__timTimer) return;
  window.__timTimer = true;
  var native = window.CSS && CSS.supports && CSS.supports('animation-timeline: scroll()');
  var style = document.createElement('style');
  style.textContent =
    '#tt-bar{position:fixed;top:0;left:0;width:100%;height:4px;background:#1a5fd0;' +
    'transform-origin:left;transform:scaleX(0);z-index:99999;pointer-events:none}' +
    (native ? '#tt-bar{animation:tt-grow linear forwards;animation-timeline:scroll()}' +
      '@keyframes tt-grow{to{transform:scaleX(1)}}' : '') +
    '@media print{#tt-bar{display:none}}';
  document.head.appendChild(style);
  var bar = document.createElement('div');
  bar.id = 'tt-bar'; bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);
  if (native) return;
  function update() {
    var h = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, window.scrollY / h) : 0) + ')';
  }
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
})();
