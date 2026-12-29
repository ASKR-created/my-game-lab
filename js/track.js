(() => {
  'use strict';
  const endpoint = 'https://script.google.com/macros/s/AKfycbxjI6rTAAZmaXwQgkxzuvAg4XKr4TgdMTzUy91ntaHw4SxtssAZZ9gxFjZ0ymnDSeup/exec';
  const skip = document.getElementById('skip-visits');
  if (skip) {
    try { skip.checked=localStorage.getItem('mintenbo-notrack')==='on'; } catch {skip.disabled=true;}
    skip.onchange=()=>{try {localStorage.setItem('mintenbo-notrack',skip.checked?'on':'off');} catch {skip.disabled=true;}};
  }
  const ua=navigator.userAgent;
  if (/bot|crawl|spider|slurp|preview|headless/i.test(ua)) return;
  const d=/iPad|Tablet/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)?'タブレット':/Mobi|iPhone|Android/i.test(ua)?'スマホ':'パソコン';
  const b=/Edg/.test(ua)?'Edge':/Firefox|FxiOS/.test(ua)?'Firefox':/Chrome|CriOS/.test(ua)?'Chrome':/Safari/.test(ua)?'Safari':'その他';
  if (location.origin !== 'https://askr-created.github.io' ||
      navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
  const path = location.pathname.replace(/^\/my-game-lab\//, '').replace(/index\.html$/, '');
  const game = path.match(/^games\/([a-z0-9-]+)\/(manual\.html)?$/);
  const article = path.match(/^blog\/(\d{8}-\d+)\.html$/);
  const fixed = article ? 'post-' + article[1] : game ?
    (game[2] ? 'manual:' : 'game:') + game[1] : '';
  if (path && !fixed) return;
  let previous, visitor;
  function record() {
    if (document.visibilityState !== 'visible') return;
    const id = location.hash.slice(1);
    const page = fixed || (document.getElementById(id)?.classList.contains('page') ? id : 'latest');
    if (page === previous || !/^[a-z0-9:_-]{1,64}$/.test(page)) return;
    try {
      if (localStorage.getItem('mintenbo-notrack') === 'on') return;
      const key = 'mintenbo-visitor-v1';
      visitor = localStorage.getItem(key);
      const first = !visitor || !/^[a-f0-9]{32}$/.test(visitor);
      if (first) {
        visitor = crypto.randomUUID().replaceAll('-', '');
        localStorage.setItem(key, visitor);
      }
      let r = '';
      if (!previous && document.referrer) {
        const ref = new URL(document.referrer);
        if (ref.protocol === 'https:' && ref.hostname !== location.hostname) r = ref.hostname;
      }
      previous = page;
      fetch(endpoint, { method:'POST', credentials:'omit', cache:'no-store', keepalive:true,
        referrerPolicy:'no-referrer', mode:'no-cors', redirect:'follow',
        body:JSON.stringify({v:visitor, new:first, p:page, r,d,b}) }).catch(() => {});
    } catch { /* Storage blocked: skip analytics without affecting the page. */ }
  }
  addEventListener('hashchange', record);
  addEventListener('pageshow', e => { if (e.persisted) previous = undefined; record(); });
  document.addEventListener('visibilitychange', record);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', record);
  else record();
})();
