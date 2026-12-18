(function () {
  var root = document.documentElement;
  var themeBtn = document.querySelector('.theme-btn');
  if (themeBtn) themeBtn.addEventListener('click', function () {
    var order = ['light', 'dark', 'mix'];
    var cur = root.getAttribute('data-theme') || 'light';
    var next = order[(order.indexOf(cur) + 1) % order.length];
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('rs-theme', next); } catch (e) {}
  });

  var side = document.getElementById('sidebar');
  var btn = document.querySelector('.menu-btn');
  var backdrop = document.querySelector('.sidebar-backdrop');
  if (!backdrop && side && side.parentNode) {
    backdrop = document.createElement('button');
    backdrop.type = 'button';
    backdrop.className = 'sidebar-backdrop';
    backdrop.setAttribute('aria-label', 'Close navigation');
    side.parentNode.insertBefore(backdrop, side);
  }
  function setNav(open) {
    if (!side || !btn) return;
    side.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', String(open));
    if (backdrop) backdrop.classList.toggle('show', open);
  }
  function closeNav() { setNav(false); }
  if (btn && side) {
    btn.addEventListener('click', function () {
      setNav(!side.classList.contains('open'));
    });
    side.addEventListener('click', function (e) { if (e.target.closest('a')) closeNav(); });
  }
  if (backdrop) backdrop.addEventListener('click', closeNav);

  document.querySelectorAll('pre.code').forEach(function (pre) {
    var b = document.createElement('button');
    b.className = 'copy'; b.type = 'button'; b.textContent = 'Copy'; b.setAttribute('aria-label', 'Copy code');
    b.addEventListener('click', function () {
      var t = pre.querySelector('code').textContent;
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy'; }, 1500); }, function () { b.textContent = 'Press Ctrl+C'; });
    });
    pre.appendChild(b);
  });

  // search
  var q = document.getElementById('q'), res = document.getElementById('results'), idx = window.__DOCS_INDEX__ || [];
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  if (q) q.addEventListener('input', function () {
    var term = q.value.trim().toLowerCase();
    if (term.length < 2) { res.hidden = true; res.innerHTML = ''; return; }
    var hits = [];
    idx.forEach(function (d) {
      var tl = d.t.toLowerCase(), xl = d.x.toLowerCase(), p = xl.indexOf(term);
      if (tl.indexOf(term) > -1 || p > -1) hits.push({ d: d, s: tl.indexOf(term) > -1 ? 0 : 1, p: p });
    });
    hits.sort(function (a, b) { return a.s - b.s; });
    res.innerHTML = hits.length ? hits.slice(0, 8).map(function (h) {
      var snip = h.p > -1 ? '...' + esc(h.d.x.substr(Math.max(0, h.p - 40), 110)) + '...' : '';
      return '<li role="option"><a href="' + h.d.u + '">' + esc(h.d.t) + '<small>' + snip + '</small></a></li>';
    }).join('') : '<li role="option"><a href="#" onclick="return false">No results</a></li>';
    res.hidden = false;
  });

  // lightbox for figures: opens the image at a readable size; wide diagrams scroll sideways on phones
  var lb = document.getElementById('lightbox');
  if (lb) {
    var body = lb.querySelector('.lb-body');
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a.zoom');
      if (!a) return;
      e.preventDefault();
      var imgs = [].slice.call(a.querySelectorAll('img'));
      var visible = imgs.filter(function (i) { return i.offsetParent !== null; })[0] || imgs[0];
      if (!visible) return;
      var big = document.createElement('img');
      big.src = visible.currentSrc || visible.src; big.alt = visible.alt;
      if (!/\.svg(\?|$)/.test(big.src)) big.className = 'raster';
      body.textContent = ''; body.appendChild(big);
      if (lb.showModal) lb.showModal(); else lb.setAttribute('open', '');
      body.scrollTop = 0; body.scrollLeft = 0;
    });
    lb.querySelector('.lb-close').addEventListener('click', function () { lb.close(); });
    lb.addEventListener('click', function (e) { if (e.target === lb) lb.close(); });
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && q && document.activeElement !== q && !/input|textarea/i.test(document.activeElement.tagName)) { e.preventDefault(); q.focus(); }
    if (e.key === 'Escape') { if (res) res.hidden = true; closeNav(); }
  });
  document.addEventListener('click', function (e) { if (res && !e.target.closest('.search')) res.hidden = true; });

  var links = [].slice.call(document.querySelectorAll('.toc a'));
  if ('IntersectionObserver' in window && links.length) {
    var map = {}; links.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { links.forEach(function (a) { a.classList.remove('on'); }); var a = map[en.target.id]; if (a) a.classList.add('on'); } });
    }, { rootMargin: '-10% 0px -80% 0px' });
    document.querySelectorAll('article h2[id], article h3[id]').forEach(function (h) { io.observe(h); });
  }

  // Docs-site analytics only. The CLI still sends nothing.
  // GTM-5B9T9DKQ and GA4 G-NCE7N2K8JZ load after Accept. Decline keeps them off.
  var GTM_ID = 'GTM-5B9T9DKQ';
  var GA_ID = 'G-NCE7N2K8JZ';
  var CONSENT_KEY = 'rs-analytics';
  var banner = document.getElementById('consent');
  var acceptBtn = document.getElementById('consent-accept');
  var declineBtn = document.getElementById('consent-decline');
  var reopen = document.getElementById('consent-reopen');

  function analyticsChoice() {
    try { return localStorage.getItem(CONSENT_KEY); } catch (e) { return null; }
  }

  function setAnalyticsChoice(value) {
    try { localStorage.setItem(CONSENT_KEY, value); } catch (e) {}
  }

  function hideBanner() {
    if (banner) banner.hidden = true;
  }

  function showBanner() {
    if (banner) banner.hidden = false;
  }

  function loadAnalytics() {
    if (window.__rsAnalyticsLoaded) return;
    window.__rsAnalyticsLoaded = true;
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    window.gtag = gtag;
    gtag('consent', 'update', {
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      analytics_storage: 'granted'
    });
    gtag('js', new Date());
    gtag('config', GA_ID, { anonymize_ip: true });
    var ga = document.createElement('script');
    ga.async = true;
    ga.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(ga);
    var gtm = document.createElement('script');
    gtm.async = true;
    gtm.src = 'https://www.googletagmanager.com/gtm.js?id=' + GTM_ID;
    document.head.appendChild(gtm);
  }

  window.dataLayer = window.dataLayer || [];
  function gtagDefault() { window.dataLayer.push(arguments); }
  window.gtag = window.gtag || gtagDefault;
  window.gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
    wait_for_update: 500
  });

  var choice = analyticsChoice();
  if (choice === 'yes') {
    hideBanner();
    loadAnalytics();
  } else if (choice === 'no') {
    hideBanner();
  } else {
    showBanner();
  }

  if (acceptBtn) acceptBtn.addEventListener('click', function () {
    setAnalyticsChoice('yes');
    hideBanner();
    loadAnalytics();
  });
  if (declineBtn) declineBtn.addEventListener('click', function () {
    setAnalyticsChoice('no');
    hideBanner();
  });
  if (reopen) reopen.addEventListener('click', function (e) {
    e.preventDefault();
    showBanner();
  });
})();
