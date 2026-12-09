/* Quantex WhatsApp widget.
 *
 * A round button at the bottom right opens a small panel with quick questions. Every choice is a plain
 * link to https://wa.me/<number>?text=<prefilled message> (new tab, rel noopener). No Meta script and
 * no request is made by the widget itself, so it needs no consent. Clicking it records one PostHog
 * event, contact_click (channel=whatsapp, topic, ref), through window.qxTrack, so it follows the
 * consent choice: no consent, no event, and the link still works.
 *
 * To change the number (for example to a WhatsApp Business number) edit WA_PHONE below, nothing else.
 */
(function () {
  'use strict';

  var WA_PHONE = '381692410747'; // the only place the number is written: country code and digits, no plus

  var T = {
    open: 'Piši nam na WhatsApp',
    close: 'Zatvori',
    panel: 'WhatsApp poruka za Quantex',
    name: 'Quantex',
    sub: 'WhatsApp',
    greeting: 'Zdravo! Šta ti treba? Izaberi temu i WhatsApp se otvara sa već napisanom porukom.'
  };
  // topic: the id sent to PostHog. label: what the visitor sees. message: first person, starts by naming Quantex.
  var TOPICS = [
    { topic: 'new_website', label: 'Želim novi veb sajt', message: 'Zdravo, Quantex! Želim novi veb sajt.' },
    { topic: 'seo_aeo', label: 'Želim SEO i AEO optimizaciju', message: 'Zdravo, Quantex! Želim SEO i AEO optimizaciju za svoj sajt.' },
    { topic: 'ads', label: 'Želim reklame (Meta, Google)', message: 'Zdravo, Quantex! Želim da pokrenem reklame na Meta ili Google platformi.' },
    { topic: 'social_media', label: 'Želim vođenje društvenih mreža', message: 'Zdravo, Quantex! Želim da mi vodite društvene mreže i sadržaj.' },
    { topic: 'ai_assistant', label: 'Želim AI asistenta za poruke', message: 'Zdravo, Quantex! Zanima me AI asistent za Instagram poruke.' },
    { topic: 'idea', label: 'Imam ideju za biznis', message: 'Zdravo, Quantex! Imam ideju za biznis i zanima me kako možete da pomognete.' },
    { topic: 'other', label: 'Drugo pitanje', message: 'Zdravo, Quantex! Imam drugo pitanje.' }
  ];
  // The panel opens by itself once per visit, after this delay, unless the visitor closed it already.
  var AUTO_OPEN_MS = 5000;
  var DISMISS_KEY = 'qx_wa_dismissed';

  var REF_KEY = 'qx_wa_ref';
  var ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0, O, 1, I

  // One short random code per visit (browser tab session). No personal data. It is created when the
  // panel is first opened or a link is clicked, not on page load.
  function refCode() {
    var code = '';
    try { code = sessionStorage.getItem(REF_KEY) || ''; } catch (e) { /* storage blocked: new code per page */ }
    if (!code) {
      var bytes = new Uint8Array(5);
      (window.crypto || window.msCrypto).getRandomValues(bytes);
      for (var i = 0; i < bytes.length; i++) code += ALPHABET.charAt(bytes[i] % ALPHABET.length);
      try { sessionStorage.setItem(REF_KEY, code); } catch (e) { /* ignore */ }
    }
    return code;
  }

  function href(message, ref) {
    return 'https://wa.me/' + WA_PHONE + '?text=' + encodeURIComponent(message + '\n\nRef: ' + ref);
  }

  function utmSource() {
    var v = '';
    try { v = new URLSearchParams(location.search).get('utm_source') || ''; } catch (e) { /* ignore */ }
    if (!v && typeof window.qxSource === 'function') v = String(window.qxSource() || '').split(' / ')[0];
    return v.replace(/[^a-z0-9_.-]/gi, '').slice(0, 40);
  }

  var CSS = ''
    + '.wa{position:fixed;right:max(1rem,env(safe-area-inset-right));bottom:calc(max(1rem,env(safe-area-inset-bottom)) + var(--wa-lift,0px));z-index:1100;font-family:var(--font-body,system-ui,sans-serif);transition:opacity .2s ease,transform .2s ease,bottom .2s ease}'
    + '.wa[data-away]{opacity:0;transform:translateY(12px);pointer-events:none}'
    + '.wa__fab{position:relative;display:flex;align-items:center;justify-content:center;width:56px;height:56px;padding:0;border:0;border-radius:50%;background:#25D366;color:#04170c;cursor:pointer;box-shadow:0 8px 24px rgba(37,211,102,.35),0 2px 8px rgba(24,34,53,.2);transition:transform .2s ease}'
    + '.wa__fab:hover{transform:scale(1.06)}'
    + '.wa__fab:focus-visible,.wa__x:focus-visible,.wa__opt:focus-visible{outline:3px solid var(--accent,#2859d7);outline-offset:3px}'
    + '.wa__fab::before{content:"";position:absolute;inset:0;border-radius:50%;background:#25D366;z-index:-1;opacity:.5;animation:wa-pulse 2.4s ease-out 3}'
    + '@keyframes wa-pulse{0%{transform:scale(1);opacity:.5}100%{transform:scale(1.6);opacity:0}}'
    + '.wa__icon{width:30px;height:30px;display:block}'
    + '.wa__panel{position:absolute;right:0;bottom:70px;width:min(320px,calc(100vw - 2rem));box-sizing:border-box;padding:1rem;border-radius:16px;background:var(--bg-card,#fff);border:1px solid var(--border-hover,#b7c8ee);box-shadow:var(--shadow-lg,0 24px 70px rgba(24,34,53,.18));color:var(--text-primary,#182235);transform-origin:bottom right;animation:wa-in .22s ease-out}'
    + '.wa__panel[hidden]{display:none}'
    + '@keyframes wa-in{from{opacity:0;transform:translateY(10px) scale(.96)}to{opacity:1;transform:none}}'
    + '.wa__head{display:flex;align-items:center;gap:.7rem;margin:0 1.8rem .8rem 0}'
    + '.wa__avatar{width:36px;height:36px;border-radius:50%;background:#25D366;color:#04170c;display:flex;align-items:center;justify-content:center;flex:0 0 auto}'
    + '.wa__avatar svg{width:20px;height:20px}'
    + '.wa__name{margin:0;font-size:.95rem;font-weight:700;line-height:1.2}'
    + '.wa__sub{margin:.1rem 0 0;font-size:.75rem;color:var(--text-secondary,#526073)}'
    + '.wa__x{position:absolute;top:.55rem;right:.6rem;width:32px;height:32px;border:0;border-radius:50%;background:transparent;color:var(--text-secondary,#526073);font-size:1.4rem;line-height:1;cursor:pointer}'
    + '.wa__x:hover{color:var(--text-primary,#182235);background:var(--bg-elevated,#f1f4f6)}'
    + '.wa__msg{margin:0 0 .8rem;padding:.7rem .85rem;border-radius:4px 12px 12px 12px;background:var(--bg-elevated,#f1f4f6);font-size:.875rem;line-height:1.5;color:var(--text-secondary,#526073)}'
    + '.wa__list{display:flex;flex-direction:column;gap:.5rem}'
    + '.wa__opt{display:flex;align-items:center;justify-content:space-between;gap:.5rem;min-height:44px;box-sizing:border-box;padding:.55rem .85rem;border-radius:10px;border:1px solid var(--border-hover,#b7c8ee);background:var(--bg-card,#fff);color:var(--text-primary,#182235);font-size:.875rem;font-weight:500;line-height:1.3;text-decoration:none;transition:border-color .15s,background .15s}'
    + '.wa__opt::after{content:"\\2192";color:#25D366;font-weight:700;flex:0 0 auto}'
    + '.wa__opt:hover{border-color:#25D366;background:rgba(37,211,102,.12)}'
    + '@media (max-width:640px){.wa[data-banner]{opacity:0;pointer-events:none}}'
    + '@media (prefers-reduced-motion:reduce){.wa,.wa__fab,.wa__opt{transition:none}.wa__fab::before{animation:none;display:none}.wa__panel{animation:none}}';

  var NS = 'http://www.w3.org/2000/svg';
  function icon(cls) {
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', cls);
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    var p = document.createElementNS(NS, 'path');
    p.setAttribute('d', 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z');
    svg.appendChild(p);
    return svg;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  function init() {
    if (document.querySelector('.wa')) return;
    var style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    var wrap = el('div', 'wa');
    var fab = el('button', 'wa__fab');
    fab.type = 'button';
    fab.setAttribute('aria-label', T.open);
    fab.setAttribute('aria-expanded', 'false');
    fab.setAttribute('aria-controls', 'wa-panel');
    fab.appendChild(icon('wa__icon'));

    var panel = el('div', 'wa__panel');
    panel.id = 'wa-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', T.panel);
    panel.hidden = true;

    var x = el('button', 'wa__x', '×');
    x.type = 'button';
    x.setAttribute('aria-label', T.close);
    var head = el('div', 'wa__head');
    var avatar = el('div', 'wa__avatar');
    avatar.appendChild(icon(''));
    var who = el('div');
    who.appendChild(el('p', 'wa__name', T.name));
    who.appendChild(el('p', 'wa__sub', T.sub));
    head.appendChild(avatar);
    head.appendChild(who);
    var list = el('div', 'wa__list');
    var links = TOPICS.map(function (t) {
      var a = el('a', 'wa__opt', t.label);
      a.href = href(t.message, '____'); // replaced with the real code before the visitor can use it
      a.target = '_blank';
      a.rel = 'noopener';
      a.setAttribute('data-topic', t.topic);
      a.setAttribute('data-message', t.message);
      list.appendChild(a);
      return a;
    });
    panel.appendChild(x);
    panel.appendChild(head);
    panel.appendChild(el('p', 'wa__msg', T.greeting));
    panel.appendChild(list);
    wrap.appendChild(panel);
    wrap.appendChild(fab);
    document.body.appendChild(wrap);

    function stamp() {
      var ref = refCode();
      links.forEach(function (a) { a.href = href(a.getAttribute('data-message'), ref); });
      return ref;
    }
    function open(auto) {
      stamp();
      panel.hidden = false;
      fab.setAttribute('aria-expanded', 'true');
      if (!auto) links[0].focus({ preventScroll: true }); // never steal focus when it opens by itself
      if (typeof window.qxTrack === 'function') window.qxTrack('whatsapp_panel_open', { trigger: auto ? 'auto' : 'click' });
    }
    function close(returnFocus) {
      if (panel.hidden) return;
      try { sessionStorage.setItem(DISMISS_KEY, '1'); } catch (e) { /* ignore */ }
      panel.hidden = true;
      fab.setAttribute('aria-expanded', 'false');
      if (returnFocus) fab.focus({ preventScroll: true });
    }
    fab.addEventListener('click', function () { if (panel.hidden) open(false); else close(true); });
    var dismissed = false;
    try { dismissed = sessionStorage.getItem(DISMISS_KEY) === '1'; } catch (e) { /* ignore */ }
    if (!dismissed) setTimeout(function () {
      var b = document.getElementById('consent');
      if (panel.hidden && !(b && !b.hidden)) open(true); // wait out the cookie banner: no popup on top of it
    }, AUTO_OPEN_MS);
    x.addEventListener('click', function () { close(true); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) close(true); });
    document.addEventListener('click', function (e) { if (!panel.hidden && !wrap.contains(e.target)) close(false); });
    wrap.addEventListener('focusout', function (e) { if (!panel.hidden && e.relatedTarget && !wrap.contains(e.relatedTarget)) close(false); });

    // The click: stamp the link with the code, record the event, let the browser follow the link.
    links.forEach(function (a) {
      a.addEventListener('click', function () {
        var ref = stamp();
        var props = { channel: 'whatsapp', topic: a.getAttribute('data-topic'), place: 'widget', ref: ref };
        var utm = utmSource();
        if (utm) props.utm_source = utm;
        // send_instantly: the visitor is about to switch to the WhatsApp app, so do not wait for the batch.
        if (typeof window.qxTrack === 'function') window.qxTrack('contact_click', props, { send_instantly: true });
        close(false);
      });
    });

    // Stay clear of the cookie banner, and of buttons that sit under the corner (calls to action, form submit), on every screen size.
    var lift = function () {
      var b = document.getElementById('consent');
      var visible = !!b && !b.hidden;
      wrap.style.setProperty('--wa-lift', visible ? Math.ceil(b.getBoundingClientRect().height) + 'px' : '0px');
      if (visible) wrap.setAttribute('data-banner', ''); else wrap.removeAttribute('data-banner');
    };
    lift();
    var watchBanner = function () {
      var b = document.getElementById('consent');
      if (!b || b.__waWatched) return;
      b.__waWatched = true;
      new MutationObserver(lift).observe(b, { attributes: true, attributeFilter: ['hidden'] });
      if (window.ResizeObserver) new ResizeObserver(lift).observe(b);
      lift();
    };
    watchBanner();
    new MutationObserver(watchBanner).observe(document.body, { childList: true });
    window.addEventListener('resize', lift);

    if ('IntersectionObserver' in window) {
      var inBand = new Set();
      var io = null;
      var targets = document.querySelectorAll('.btn, .form-submit-btn, button[type="submit"]');
      var apply = function () {
        if (inBand.size) wrap.setAttribute('data-away', ''); else wrap.removeAttribute('data-away');
      };
      var watch = function () {
        if (io) io.disconnect();
        inBand.clear();
        // The root is shrunk to the widget's own corner (about 80 x 80 px), so only a button that really sits under it counts.
        var top = Math.max(0, window.innerHeight - 80);
        var left = Math.max(0, window.innerWidth - 80);
        io = new IntersectionObserver(function (entries) {
          entries.forEach(function (en) {
            if (wrap.contains(en.target) || en.target.closest('#consent')) return; // the banner is handled by lift()
            if (en.isIntersecting) inBand.add(en.target); else inBand.delete(en.target);
          });
          apply();
        }, { rootMargin: '-' + top + 'px 0px 0px -' + left + 'px' });
        targets.forEach(function (t) { if (!wrap.contains(t) && !t.closest('#consent')) io.observe(t); });
        apply();
      };
      watch();
      var timer;
      window.addEventListener('resize', function () { clearTimeout(timer); timer = setTimeout(watch, 200); });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
