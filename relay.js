/* =====================================================================
   Fluid 2 Ride Studio - Cloud Relay for the website (relay.js, version 1)
   Developer: Ryan Vitek

   Lets the https website use the Ride Studio Bridge from any device and any
   network. The bridge computer runs fluid2_relay.py, which passes live data
   and ride commands through your Supabase project. index.html loads this
   file in <head>; the app itself is unchanged and still talks "to the bridge".
   This file quietly answers those bridge calls through Supabase whenever the
   bridge address is a relay code (relay-xxxx-xxxx-xxxx-xxxx).
   Nothing here runs unless you use a relay code.
   ===================================================================== */
(function () {
  'use strict';
  if (window.__f2relay) return;
  const SUFFIX = '.f2relay.invalid';            // reserved name: never a real address
  const STALE_MS = 12000;                       // snapshot older than this = bridge computer offline
  const KEEP_ROWS = 20000;                      // > 5 hours of samples kept in memory per screen
  const ofetch = window.fetch.bind(window);
  const chans = Object.create(null);
  let cfg = null;
  window.__f2relay = { version: 1, chans };

  /* ---------- relay codes ---------- */
  function idFromText(v) {
    v = String(v || '').trim().toLowerCase();
    if (!v) return '';
    let m = v.match(/[?&]relay=([a-z0-9-]{16,80})/);
    if (m) v = m[1];
    else { m = v.match(/^(?:https?:\/\/)?([a-z0-9]{16,64})\.f2relay\.invalid/); if (m) return m[1]; }
    if (!/^relay[-:\s_]?/.test(v) && !m) return '';
    const id = v.replace(/^relay[-:\s_]?/, '').replace(/[^a-z0-9]/g, '');
    return /^[a-z0-9]{16,64}$/.test(id) ? id : '';
  }
  const urlFor = id => 'https://' + id + SUFFIX;
  const pretty = id => 'relay-' + id.match(/.{1,4}/g).join('-');
  function idFromUrl(u) { try { const h = new URL(u).hostname; return h.endsWith(SUFFIX) ? h.slice(0, -SUFFIX.length) : ''; } catch (e) { return ''; } }

  /* ---------- pairing link: ?relay=...&pair=... (read before the app starts) ---------- */
  let pendingPair = null;
  try {
    const q = new URLSearchParams(location.search), r = idFromText('?relay=' + (q.get('relay') || ''));
    if (q.has('relay')) {
      if (r) pendingPair = { id: r, code: (q.get('pair') || '').trim() };
      q.delete('relay'); q.delete('pair');
      history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
    }
  } catch (e) { }

  /* ---------- Supabase ---------- */
  function sbConfig() {
    if (cfg) return cfg;
    const o = window.F2_RELAY_CONFIG;
    if (o && o.url && o.key) return (cfg = { url: String(o.url).replace(/\/+$/, ''), key: String(o.key) });
    for (const s of document.getElementsByTagName('script')) {
      const t = s.src ? '' : (s.text || '');
      const m = t.match(/CLOUD\s*=\s*\{\s*url\s*:\s*['"]([^'"]+)['"]\s*,\s*key\s*:\s*['"]([^'"]+)['"]/);
      if (m && m[1] && m[2]) return (cfg = { url: m[1].replace(/\/+$/, ''), key: m[2] });
    }
    return null;
  }
  async function rpc(fn, args, ms) {
    const c = sbConfig();
    if (!c) throw new TypeError('the cloud relay needs Supabase. Fill in the CLOUD line in index.html');
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms || 10000);
    const h = { apikey: c.key, 'Content-Type': 'application/json' };
    if (/^eyJ/.test(c.key)) h.Authorization = 'Bearer ' + c.key;
    try {
      const r = await ofetch(c.url + '/rest/v1/rpc/' + fn, { method: 'POST', headers: h, body: JSON.stringify(args), signal: ac.signal, cache: 'no-store' });
      const txt = await r.text(); let j = null; try { j = JSON.parse(txt); } catch (e) { }
      if (!r.ok) {
        const msg = (j && (j.message || j.hint)) || ('Supabase HTTP ' + r.status);
        if ((j && j.code === 'PGRST202') || /could not find the function/i.test(msg)) throw new TypeError('the cloud relay isn’t set up in Supabase yet. Run relay_setup.sql in Supabase › SQL Editor');
        throw new TypeError(msg);
      }
      return j;
    } catch (e) {
      if (e.name === 'AbortError') throw new TypeError('the cloud relay didn’t answer');
      if (e instanceof TypeError && !/fetch|network|load failed/i.test(e.message)) throw e;
      throw new TypeError('can’t reach the cloud relay. Is this device online?');
    } finally { clearTimeout(t); }
  }

  /* ---------- one channel per relay code ---------- */
  function chan(id) {
    return chans[id] || (chans[id] = {
      id, state: null, seq: -1, ageMs: null, okAt: 0, err: '', fails: 0, noChannel: false,
      rows: { ride: null, base: 0, arr: [] }, outbox: [], pending: new Map(),
      lastUse: 0, timer: null, busy: false, waiters: [], codeHash: Object.create(null)
    });
  }
  function kick(ch, delay) {
    if (ch.busy) { ch.kickAgain = true; return; }
    clearTimeout(ch.timer); ch.timer = setTimeout(() => tick(ch), delay || 0);
  }
  function mergeRows(ch, r) {
    const R = ch.rows;
    if (!r || typeof r !== 'object' || !r.id) { ch.rows = { ride: null, base: 0, arr: [] }; return; }
    const smp = Array.isArray(r.samples) ? r.samples : [], from = Number.isInteger(r.from) ? r.from : 0;
    if (R.ride !== r.id) { ch.rows = { ride: r.id, base: from, arr: smp.slice() }; return; }
    const end = R.base + R.arr.length;
    if (from >= R.base && from <= end) { R.arr.length = from - R.base; for (const x of smp) R.arr.push(x); }
    else if (from < R.base && from + smp.length >= R.base) { R.arr = smp.concat(R.arr.slice(from + smp.length - R.base)); R.base = from; }
    else if (from > end) { R.base = from; R.arr = smp.slice(); }
    if (R.arr.length > KEEP_ROWS) { const cut = R.arr.length - KEEP_ROWS; R.arr.splice(0, cut); R.base += cut; }
  }
  async function tick(ch) {
    ch.timer = null;
    const waiting = ch.pending.size > 0 || ch.outbox.length > 0;
    if (!waiting && performance.now() - ch.lastUse > 8000) return;          // nobody is using it: stop
    ch.busy = true; ch.kickAgain = false;
    const reqs = ch.outbox.splice(0, 10), R = ch.rows;
    const st = ch.state && ch.state.ride, since = R.ride && st && st.id === R.ride ? R.base + R.arr.length : null;
    try {
      const res = await rpc('relay_client_sync', { p_channel: ch.id, p_since: since, p_ride: since == null ? null : R.ride, p_requests: reqs, p_wait: [...ch.pending.keys()] }, 9000);
      ch.fails = 0; ch.err = '';
      if (res && res.error === 'no_channel') { ch.noChannel = true; ch.state = null; }
      else if (res) {
        ch.noChannel = false;
        const s = res.state || null;
        if (s && s.ride) mergeRows(ch, s.ride); else if (s && !s.bridge_error) ch.rows = { ride: null, base: 0, arr: [] };
        if (s && s.ride) { s.ride = Object.assign({}, s.ride); delete s.ride.samples; }
        ch.state = s; ch.seq = +res.seq || 0; ch.ageMs = res.age_ms == null ? null : +res.age_ms; ch.okAt = performance.now();
        for (const a of res.responses || []) { const p = ch.pending.get(a.id); if (p) { ch.pending.delete(a.id); p.done(a.body || {}); } }
      }
      ch.okAt = ch.okAt || performance.now();
      const w = ch.waiters.splice(0); w.forEach(f => f());
    } catch (e) {
      ch.outbox.unshift(...reqs); ch.fails++; ch.err = e.message;
      const w = ch.waiters.splice(0); w.forEach(f => f());
    } finally { ch.busy = false; }
    const more = ch.pending.size > 0 || ch.outbox.length > 0;
    const delay = ch.fails ? Math.min(1000 * ch.fails, 5000) : (more || ch.kickAgain) ? 200 : (document.visibilityState === 'visible' ? 1000 : 2000);
    clearTimeout(ch.timer); ch.timer = setTimeout(() => tick(ch), delay);
  }
  function use(ch) { const idle = !ch.timer && !ch.busy; ch.lastUse = performance.now(); if (idle) kick(ch, 0); }
  function nextSync(ch, ms) { return new Promise(res => { const t = setTimeout(res, ms); ch.waiters.push(() => { clearTimeout(t); res(); }); }); }
  function abortErr() { return new DOMException('The operation was aborted.', 'AbortError'); }
  function withAbort(p, signal) {
    if (!signal) return p;
    if (signal.aborted) return Promise.reject(abortErr());
    return new Promise((res, rej) => { const on = () => rej(abortErr()); signal.addEventListener('abort', on, { once: true }); p.then(v => { signal.removeEventListener('abort', on); res(v); }, e => { signal.removeEventListener('abort', on); rej(e); }); });
  }
  const json = (obj, status) => new Response(JSON.stringify(obj), { status: status || 200, headers: { 'Content-Type': 'application/json' } });
  async function sha(t) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
  async function codeOk(ch, code) {
    const need = ch.state && ch.state.relay && ch.state.relay.code_check;
    if (!need || !(crypto && crypto.subtle)) return true;
    const k = String(code || '');
    if (!(k in ch.codeHash)) ch.codeHash[k] = await sha(ch.id + ':' + k);
    return ch.codeHash[k] === need;
  }
  function health(ch) {
    if (ch.noChannel) return 'the bridge computer hasn’t connected to the cloud relay yet. Run fluid2_relay.py on it';
    if (ch.err && performance.now() - ch.okAt > 4000) return ch.err;
    if (!ch.state) return 'waiting for the bridge computer';
    if (ch.state.relay && ch.state.relay.bridge_error) return ch.state.relay.bridge_error.replace(/\.$/, '');
    if (ch.ageMs != null && ch.ageMs + (performance.now() - ch.okAt) > STALE_MS) return 'the bridge computer stopped sending. Is fluid2_relay.py still running and online';
    return '';
  }
  // Send one bridge call through Supabase and wait for the bridge's answer.
  function tunnel(ch, method, path, code, body) {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { ch.pending.delete(id); reject(new TypeError('the bridge didn’t answer through the cloud relay')); }, 30000);
      ch.pending.set(id, { done: b => { clearTimeout(timer); resolve(b); } });
      ch.outbox.push({ id, body: { m: method, p: path, c: code || '', b: body == null ? null : String(body) } });
      use(ch); kick(ch, 0);
    });
  }
  async function liveFromCache(ch, u, code) {
    const t0 = performance.now();
    while (!ch.state && !ch.noChannel && performance.now() - t0 < 6000) await nextSync(ch, 1500);
    const bad = health(ch); if (bad) throw new TypeError(bad);
    if (!await codeOk(ch, code)) return json({ error: 'bad code', message: 'Wrong or missing bridge code' }, 401);
    const s = JSON.parse(JSON.stringify(ch.state)); delete s.relay;
    if (s.ride) {
      const R = ch.rows, since = u.searchParams.has('since') ? parseInt(u.searchParams.get('since'), 10) : null, ride = u.searchParams.get('ride');
      if (since != null && ride === s.ride.id) {
        if (R.ride !== ride || since < R.base) return null;                  // older samples: ask the bridge
        s.ride.samples = R.arr.slice(since - R.base); s.ride.from = since;
      } else if (R.ride === s.ride.id) { s.ride.samples = R.arr.slice(); s.ride.from = R.base; }
      else { s.ride.samples = []; s.ride.from = 0; }
    }
    return json(s);
  }
  async function relayFetch(url, init) {
    init = init || {};
    const u = new URL(url), ch = chan(idFromUrl(url)), method = String(init.method || 'GET').toUpperCase();
    const hd = new Headers(init.headers || {}), code = hd.get('X-Bridge-Code') || '';
    const path = u.pathname + u.search;
    use(ch);
    const run = async () => {
      if (method === 'GET' && u.pathname === '/api/live') {
        const r = await liveFromCache(ch, u, code); if (r) return r;
      } else if (ch.noChannel || (ch.state && ch.state.relay && ch.state.relay.bridge_error)) {
        await nextSync(ch, 3000); const bad = health(ch); if (bad) throw new TypeError(bad);
      }
      const ans = await tunnel(ch, method, path, code, typeof init.body === 'string' ? init.body : null);
      if (method === 'GET' && u.pathname === '/api/live') { try { const j = JSON.parse(ans.b); if (j && j.ride) mergeRows(ch, j.ride); } catch (e) { } }
      if (ans.q != null) { const t0 = performance.now(); while (ch.seq < ans.q && performance.now() - t0 < 3000) await nextSync(ch, 1000); }
      const status = Number(ans.s) || 502;
      return new Response(status === 204 || status === 304 ? null : (ans.b == null ? '' : String(ans.b)), { status, headers: { 'Content-Type': 'application/json' } });
    };
    return withAbort(run(), init.signal);
  }
  window.fetch = function (input, init) {
    try {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input && input.url;
      if (url && idFromUrl(url)) return relayFetch(url, init || (input instanceof Request ? { method: input.method, headers: input.headers } : undefined));
    } catch (e) { }
    return ofetch(input, init);
  };

  /* ---------- small touches to the Settings › Sensors card ---------- */
  function onConnectClick(e) {
    const b = e.target && e.target.closest && e.target.closest('#brConnect'); if (!b) return;
    const inp = document.getElementById('brUrl'); if (!inp) return;
    const id = idFromText(inp.value); if (id) inp.value = urlFor(id);
  }
  document.addEventListener('click', onConnectClick, true);
  function prettify(root) {
    if (!root) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) if (n.nodeValue.includes(SUFFIX)) n.nodeValue = n.nodeValue.replace(/https:\/\/([a-z0-9]{16,64})\.f2relay\.invalid/g, 'cloud relay');
  }
  function tidy() {
    const inp = document.getElementById('brUrl');
    if (inp && document.activeElement !== inp) { const id = idFromUrl(inp.value); if (id) inp.value = pretty(id); }
    ['brStatus', 'sensorHint', 'obSensorState', 'sgStatus', 'envInfo'].forEach(i => prettify(document.getElementById(i)));
  }
  function addHint() {
    const form = document.getElementById('brForm');
    if (!form || document.getElementById('relayHint')) return;
    const p = document.createElement('p');
    p.id = 'relayHint'; p.className = 'small muted'; p.style.margin = '8px 0 0';
    p.innerHTML = 'On the website, use the <b>relay code</b> from the bridge window as the Bridge address (for example <b>relay-abcd-efgh-jkmn-pqrs</b>), or just open the link it shows. Works on any network. Opening Ride Studio from the bridge’s own address (http://&lt;bridge IP&gt;:8080) still works on your Wi-Fi too.';
    form.insertAdjacentElement('afterend', p);
  }
  function pair() {
    if (!pendingPair) return;
    const P = pendingPair; pendingPair = null;
    const mode = document.querySelector('#sensorCard [data-mode="bridge"]'), inp = document.getElementById('brUrl'), cd = document.getElementById('brCode'), go = document.getElementById('brConnect');
    if (!mode || !inp || !go) return;
    if (mode.getAttribute('aria-pressed') !== 'true') mode.click();
    inp.value = pretty(P.id); if (cd && P.code) cd.value = P.code;
    go.click();
  }
  function boot() {
    addHint(); tidy();
    setInterval(tidy, 700);
    const obs = new MutationObserver(() => ['brStatus', 'sensorHint'].forEach(i => prettify(document.getElementById(i))));
    ['brStatus', 'sensorHint'].forEach(i => { const el = document.getElementById(i); if (el) obs.observe(el, { childList: true, subtree: true, characterData: true }); });
    if (pendingPair) setTimeout(pair, 600);
  }
  if (document.readyState === 'complete') boot(); else window.addEventListener('load', boot);
})();
