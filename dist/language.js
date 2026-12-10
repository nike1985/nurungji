(() => {
  'use strict';
  const html = document.documentElement;
  const locales = ['ko','en','ja'];
  const names = {ko:'한국어', en:'English', ja:'日本語'};
  const page = html?.dataset?.page;
  if (!page) return;
  const current = html.lang;
  const url = new URL(location.href);
  const root = new URL(document.currentScript.src);
  root.pathname = root.pathname.replace(/[^/]*$/, '');
  root.search = root.hash = '';
  function route(lang, keepChoice) {
    const live = new URL(location.href);
    const next = new URL((lang === 'ko' ? '' : lang + '/') + page + '.html', root);
    next.search = live.search;
    next.hash = live.hash;
    if (keepChoice) next.searchParams.set('lang', lang);
    else if (next.searchParams.has('lang')) next.searchParams.delete('lang');
    return next;
  }
  const prefKey = 'nurungji-language';
  let saved = null;
  try { saved = localStorage.getItem(prefKey); } catch {}
  const wanted = url.searchParams.get('lang');
  const browserLanguages = navigator.languages?.length ? navigator.languages : [navigator.language];
  const detected = browserLanguages.map(s => String(s).toLowerCase().split('-')[0]).find(s => locales.includes(s)) || 'en';
  const explicit = locales.includes(wanted);
  // A linked language-specific edition is authoritative. The neutral route follows
  // the visitor's chosen language, even when the duel hash was created overseas.
  const preferred = explicit ? wanted : current !== 'ko' ? current : locales.includes(saved) ? saved : detected;
  if (explicit) { try { localStorage.setItem(prefKey, wanted); } catch {} }
  if (preferred !== current) { location.replace(route(preferred, explicit).href); return; }
  for (const select of document.querySelectorAll('[data-languages]')) {
    select.replaceChildren();
    for (const lang of locales) {
      const option = document.createElement('option'); option.value = lang;
      option.textContent = names[lang]; option.lang = lang; select.append(option);
    }
    select.value = current;
    select.addEventListener('change', () => {
      if (!locales.includes(select.value)) return;
      try { localStorage.setItem(prefKey,select.value); } catch {}
      // The explicit parameter also supports private/file browsing without storage.
      location.assign(route(select.value, true).href);
    });
  }
  // Keep the explicit choice when moving between local pages with storage disabled.
  if (explicit) for (const a of document.querySelectorAll('a[href]')) {
    const link = new URL(a.href);
    const path = link.pathname.slice(root.pathname.length);
    const pageLink = /^(?:(?:en|ja)\/)?(?:(?:index|jam|guest|duel|desktop)(?:\.html)?\/?)?$/.test(path);
    if (link.href.startsWith(root.href) && pageLink && !a.hasAttribute('download')) {
      link.searchParams.set('lang', current);
      a.href = link.href;
    }
  }
})();
