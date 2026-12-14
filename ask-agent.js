/* Quinn Questions - a small "Ask me" helper in the corner of every page.
   Personality: curious, friendly, short questions, never pushy.
   Our own code, open source, no libraries, no paid AI service, no data sent anywhere.
   It asks 3 questions, then opens the plan builder with the answers filled in. */
(function () {
  if (window.__quinn || /plan\.html/.test(location.pathname)) return;
  window.__quinn = true;

  var Q = [
    { key: 'persona', ask: 'Where are you now?', opts: [
      ['tenant', 'I rent'], ['firstbuyer', 'I want my first home'], ['moveup', 'I own, want bigger'],
      ['downsize', 'I own, want smaller'], ['sell', 'I want to sell'], ['invest', 'I want to invest']] },
    { key: 'p1', ask: 'What matters most in a neighbourhood?', opts: [
      ['transit', 'Transit'], ['schools', 'Schools'], ['parks', 'Parks'], ['walk', 'Walkable shops'],
      ['quiet', 'Quiet streets'], ['nightlife', 'Restaurants'], ['family', 'Family friendly'], ['safety', 'Safety']] },
    { key: 'p2', ask: 'And second?', opts: null },
    { key: 'when', ask: 'When do you hope to move?', opts: [
      ['0-3', 'In 3 months or less'], ['3-12', 'In 3 to 12 months'], ['12+', 'In over a year'], ['unsure', 'Not sure yet']] },
    { key: 'ready', ask: 'Is your money side ready?', opts: [
      ['yes', 'Yes, pre-approved or funds ready'], ['started', 'I have started'], ['no', 'Not yet']] }
  ];
  Q[2].opts = Q[1].opts;

  var css = '#qq-btn{position:fixed;right:20px;bottom:20px;z-index:99998;border:0;border-radius:999px;' +
    'background:#1a5fd0;color:#fff;font:600 15px/1 system-ui,sans-serif;padding:14px 20px;cursor:pointer;' +
    'box-shadow:0 4px 16px rgba(0,0,0,.15)}#qq-btn:focus-visible{outline:3px solid #111;outline-offset:2px}' +
    '#qq{position:fixed;right:20px;bottom:76px;z-index:99998;width:320px;max-width:calc(100vw - 40px);' +
    'background:#fff;color:#111;border-radius:16px;box-shadow:0 8px 32px rgba(0,0,0,.18);' +
    'font:15px/1.45 system-ui,sans-serif;padding:20px}#qq[hidden]{display:none}' +
    '#qq p{margin:0 0 12px;font-weight:600}#qq .qq-o{display:flex;flex-wrap:wrap;gap:8px}' +
    '#qq .qq-o button{border:1px solid #1a5fd0;background:#fff;color:#1a5fd0;border-radius:999px;' +
    'padding:8px 12px;font:inherit;cursor:pointer}#qq .qq-o button:hover,#qq .qq-o button:focus-visible{background:#1a5fd0;color:#fff}' +
    '#qq .qq-x{position:absolute;top:8px;right:10px;border:0;background:none;font-size:20px;cursor:pointer;color:#555}' +
    '#qq small{display:block;margin-top:12px;color:#555}@media print{#qq,#qq-btn{display:none}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var btn = document.createElement('button');
  btn.id = 'qq-btn'; btn.type = 'button'; btn.textContent = 'Ask Quinn';
  btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'qq');
  var box = document.createElement('div');
  box.id = 'qq'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Quinn Questions');
  document.body.appendChild(box); document.body.appendChild(btn);

  // FAQ: plain keyword match. Neutral wording, no area rankings, no advice.
  var FAQ = [
    [/down ?pay|deposit/i, 'In Canada the minimum down payment is 5% of the first $500,000 and 10% of the part above that. Homes of $1.5 million or more need 20%. The plan builder works out your number.'],
    [/first.?time|fhsa|rebate|land transfer/i, 'First-time buyers can use an FHSA, the RRSP Home Buyers’ Plan, and Ontario and Toronto land transfer tax rebates. The plan builder lists the steps.'],
    [/afford|how much|mortgage|qualif/i, 'It depends on your income, debts and down payment. Use the calculators page, or let me build your plan.'],
    [/neighbou?rhood|area|where.*live/i, 'Every neighbourhood has a different mix. Use the map to compare transit, parks, schools and more, side by side.'],
    [/rent|lease|landlord|tenant/i, 'For renting, the plan builder shows your budget and steps. Jason helps tenants and landlords with leases.'],
    [/sell|worth|value|list/i, 'To learn what a home could sell for, ask Jason for a free market analysis. The sell page also explains selling as-is.'],
    [/fee|cost|commission|pay you/i, 'Fees depend on the service. Jason explains every fee in writing before you sign anything.'],
    [/contact|call|email|talk|agent|jason/i, 'You can reach Jason Pittelli, Realtor®, Bosley Real Estate Ltd., Brokerage, at 647 270 2157.']
  ];
  var FALLBACK = 'Good question. I do not have that answer yet. Build your plan and leave your email, and Jason will reply.';

  var step = 0, ans = {}, mode = 'menu';
  function el(tag, txt) { var e = document.createElement(tag); if (txt) e.textContent = txt; return e; }
  function render() {
    box.innerHTML = '';
    var x = el('button', '×'); x.className = 'qq-x'; x.type = 'button'; x.setAttribute('aria-label', 'Close');
    x.onclick = toggle; box.appendChild(x);
    if (mode === 'menu') return menu();
    if (mode === 'faq') return faq();
    var q = Q[step];
    box.appendChild(el('p', q.ask));
    var wrap = el('div'); wrap.className = 'qq-o';
    q.opts.forEach(function (o) {
      if (step === 2 && o[0] === ans.p1) return;
      var b = el('button', o[1]); b.type = 'button';
      b.onclick = function () { ans[q.key] = o[0]; step++; step < Q.length ? render() : done(); };
      wrap.appendChild(b);
    });
    box.appendChild(wrap);
    box.appendChild(el('small', 'Step ' + (step + 1) + ' of ' + Q.length + '. Nothing is saved or sent.'));
    var first = wrap.querySelector('button'); if (first) first.focus();
  }
  function choice(wrap, label, fn) { var b = el('button', label); b.type = 'button'; b.onclick = fn; wrap.appendChild(b); return b; }
  function menu() {
    box.appendChild(el('p', 'Hi, I am Quinn. How can I help?'));
    var w = el('div'); w.className = 'qq-o'; box.appendChild(w);
    choice(w, 'Build my plan', function () { mode = 'quiz'; render(); }).focus();
    choice(w, 'Ask a question', function () { mode = 'faq'; render(); });
  }
  function faq() {
    box.appendChild(el('p', 'Ask me about buying, renting or selling.'));
    var f = el('form'), i = el('input'), out = el('div');
    i.type = 'text'; i.setAttribute('aria-label', 'Your question'); i.maxLength = 200;
    i.style.cssText = 'width:100%;box-sizing:border-box;padding:10px;border:1px solid #bbb;border-radius:10px;font:inherit';
    out.setAttribute('aria-live', 'polite'); out.style.margin = '12px 0';
    f.appendChild(i); box.appendChild(f); box.appendChild(out);
    f.onsubmit = function (e) {
      e.preventDefault(); var t = i.value.trim(); if (!t) return;
      var hit = FAQ.filter(function (r) { return r[0].test(t); })[0];
      out.textContent = hit ? hit[1] : FALLBACK;
    };
    var w = el('div'); w.className = 'qq-o'; box.appendChild(w);
    choice(w, 'Build my plan', function () { mode = 'quiz'; render(); });
    box.appendChild(el('small', 'General information only, not advice. Nothing is saved or sent.'));
    i.focus();
  }
  // Lead score for Jason only (never shown to the visitor): hot / warm / cool.
  function tier() {
    var s = { '0-3': 2, '3-12': 1 }[ans.when] || 0;
    s += { yes: 2, started: 1 }[ans.ready] || 0;
    return s >= 3 ? 'hot' : s >= 2 ? 'warm' : 'cool';
  }
  function done() {
    var u = 'plan.html?persona=' + encodeURIComponent(ans.persona) +
      '&priorities=' + encodeURIComponent(ans.p1 + ',' + ans.p2) +
      '&when=' + ans.when + '&ready=' + ans.ready + '&tier=' + tier();
    location.href = u;
  }
  function toggle() {
    var open = box.hidden;
    box.hidden = !open; btn.setAttribute('aria-expanded', String(open));
    if (open) { step = 0; ans = {}; mode = 'menu'; render(); } else btn.focus();
  }
  btn.onclick = toggle;
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !box.hidden) toggle(); });
})();
