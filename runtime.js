/* Lemma on its own.
   Inside the Claude app, Claude's artifact system gave the page three things: a way to ask Claude, a database, and a place for photo files.
   Here the same three are provided on this device, behind the same window.claude.use(name) the page already speaks:
     sample  asks Claude straight through Anthropic's API, with the student's own API key
     db      documents kept in this device's IndexedDB
     assets  photo files kept in the same database
   The key is kept in this device's storage and is sent to api.anthropic.com and nowhere else. */
(() => {
'use strict';

const API = 'https://api.anthropic.com/v1/messages';
const API_VERSION = '2023-06-01';
const KEY_NAME = 'lemma.key';
const MAX_TOKENS = 32000;                 // thinking and answer together; the API treats it as a hard ceiling
const MAX_IMAGES = 5;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_IMAGE_BYTES = 3600000;          // stays under 5 MB once base64-encoded

const fail = (code, more) => Object.assign({ code, message: code }, more || {});

/* ================= The API key ================= */

let memKey = '';
const key = {
  get() {
    try { return (localStorage.getItem(KEY_NAME) || '').trim(); } catch (e) { return memKey; }
  },
  set(value) {
    const v = String(value == null ? '' : value).replace(/\s+/g, '');
    memKey = v;
    try { if (v) localStorage.setItem(KEY_NAME, v); else localStorage.removeItem(KEY_NAME); } catch (e) { /* kept for this visit only */ }
    return v;
  },
  looksRight(v) { return /^sk-ant-[A-Za-z0-9_-]{16,}$/.test(String(v || '')); }
};

/* ================= Asking Claude ================= */

function toBase64(blob) {
  return new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => { const s = String(r.result || ''); ok(s.slice(s.indexOf(',') + 1)); };
    r.onerror = () => no(fail('image_rejected'));
    r.readAsDataURL(blob);
  });
}

/* A photo too heavy to send, or in a format the API does not take, is redrawn as a smaller JPEG. */
function reencode(blob) {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(blob);
    const done = (b) => { URL.revokeObjectURL(url); if (b && b.size) ok(b); else no(fail('image_rejected')); };
    const im = new Image();
    im.onload = () => {
      try {
        const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight, 1));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.naturalWidth * k));
        c.height = Math.max(1, Math.round(im.naturalHeight * k));
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        c.toBlob(done, 'image/jpeg', 0.85);
      } catch (e) { done(null); }
    };
    im.onerror = () => done(null);
    im.src = url;
  });
}

/* The page sends its standing instructions for the teacher as the first message. Claude's API has a place of its own for those (system),
   wants the conversation to open and close with the student, and takes each side's consecutive messages as one. */
function buildMessages(input, system) {
  let list = (Array.isArray(input) ? input : [{ role: 'user', content: input }])
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .map(m => ({ role: m.role, content: m.content }));
  let sys = typeof system === 'string' ? system : '';
  if (!sys && list.length > 1 && list[0].role === 'user') { sys = list[0].content; list = list.slice(1); }
  while (list.length && list[0].role !== 'user') list.shift();
  while (list.length && list[list.length - 1].role !== 'user') list.pop();
  const messages = [];
  for (const m of list) {
    const prev = messages[messages.length - 1];
    if (prev && prev.role === m.role) prev.content += '\n\n' + m.content; else messages.push(m);
  }
  return { system: sys, messages };
}

/* What went wrong, in the page's own terms. The API's wording can change, so its type and status decide first and its message only as a last resort. */
function classify(status, er, text) {
  er = er && typeof er === 'object' ? er : {};
  const type = typeof er.type === 'string' ? er.type : '';
  const message = typeof er.message === 'string' ? er.message.slice(0, 300) : '';
  const errorCode = er.details && typeof er.details.error_code === 'string' ? er.details.error_code : '';
  const more = { message, status, text: text || '' };
  if (status === 401 || type === 'authentication_error') return fail(/^CORS requests/i.test(message) ? 'browser_blocked' : 'bad_key', more);
  if (status === 402 || type === 'billing_error') return fail('no_credit', more);
  if (status === 403 || type === 'permission_error') return fail('forbidden', more);
  if (status === 404 || type === 'not_found_error') return fail('model_unavailable', more);
  if (status === 413 || type === 'request_too_large') return fail('prompt_too_large', more);
  if (status === 429 || type === 'rate_limit_error') return fail('rate_limited', Object.assign(more, { reason: errorCode === 'enforced_spend_limit_reached' ? 'usage_limit' : '' }));
  if (status === 529 || type === 'overloaded_error') return fail('overloaded', more);
  if (status >= 500 || type === 'api_error' || type === 'timeout_error') return fail('server', more);
  if (status === 400 || type === 'invalid_request_error') {
    if (/credit balance|spend limit|spending limit|usage limit|billing/i.test(message)) return fail('no_credit', more);
    if (/image/i.test(message)) return fail('image_rejected', more);
    if (/prompt is too long|too many tokens|context window|maximum context/i.test(message)) return fail('prompt_too_large', more);
    return fail('bad_request', more);
  }
  return fail('upstream_error', more);
}

async function sample(input, opts) {
  opts = opts || {};
  const signal = opts.signal || null;
  const aborted = () => !!(signal && signal.aborted);
  const dropped = () => (navigator.onLine === false ? 'offline' : 'network');

  const k = key.get();
  if (!k) throw fail('no_key');
  if (/[^\x21-\x7E]/.test(k)) throw fail('bad_key');   // a header cannot carry it, so the API would never see it

  const built = buildMessages(input, opts.system);
  if (!built.messages.length) throw fail('bad_request', { message: 'Nothing to send.' });

  const images = Array.isArray(opts.images) ? opts.images.slice(0, MAX_IMAGES) : [];
  if (images.length) {
    const blocks = [];
    for (let blob of images) {
      if (!(blob instanceof Blob) || !blob.size) throw fail('image_rejected');
      if (blob.size > MAX_IMAGE_BYTES || IMAGE_TYPES.indexOf(blob.type) < 0) blob = await reencode(blob);
      if (blob.size > MAX_IMAGE_BYTES) throw fail('image_rejected');
      blocks.push({ type: 'image', source: { type: 'base64', media_type: blob.type, data: await toBase64(blob) } });
    }
    const last = built.messages[built.messages.length - 1];
    last.content = blocks.concat([{ type: 'text', text: last.content }]);
  }
  if (aborted()) throw fail('cancelled', { text: '' });

  const body = { model: opts.model || 'claude-opus-5-5', max_tokens: MAX_TOKENS, stream: true, messages: built.messages };
  if (built.system) body.system = built.system;
  if (opts.effort) body.output_config = { effort: opts.effort };

  let res;
  try {
    res = await fetch(API, {
      method: 'POST',
      signal: signal || undefined,
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      headers: {
        'content-type': 'application/json',
        'x-api-key': k,
        'anthropic-version': API_VERSION,
        'anthropic-dangerous-direct-browser-access': 'true'   // the header Anthropic asks for when a key is used from a browser; here the key is the student's own
      },
      body: JSON.stringify(body)
    });
  } catch (e) {
    throw aborted() ? fail('cancelled', { text: '' }) : fail(dropped());
  }
  if (!res.ok) {
    let er = null;
    try { const j = await res.json(); er = j && j.error; } catch (e) { er = null; }
    throw classify(res.status, er, '');
  }

  /* The answer arrives as server-sent events. Only the text of the answer is kept; the model's thinking is not shown. */
  let text = '', stop = '', model = '', finished = false;
  const take = raw => {
    let data = '';
    for (const line of raw.split('\n')) if (line.slice(0, 5) === 'data:') data += line.slice(5).replace(/^ /, '');
    if (!data) return;
    let ev;
    try { ev = JSON.parse(data); } catch (e) { return; }
    if (!ev || typeof ev !== 'object') return;
    if (ev.type === 'message_start') { if (ev.message && typeof ev.message.model === 'string') model = ev.message.model; }
    else if (ev.type === 'content_block_delta') {
      const d = ev.delta;
      if (d && d.type === 'text_delta' && typeof d.text === 'string' && d.text) {
        text += d.text;
        if (typeof opts.onText === 'function') { try { opts.onText({ text, delta: d.text }); } catch (e) { /* the page's own trouble */ } }
      }
    }
    else if (ev.type === 'message_delta') { if (ev.delta && typeof ev.delta.stop_reason === 'string') stop = ev.delta.stop_reason; }
    else if (ev.type === 'message_stop') finished = true;
    else if (ev.type === 'error') throw classify(0, ev.error, text);
    /* pings, thinking and any event added later are passed over */
  };

  const reader = res.body && typeof res.body.getReader === 'function' ? res.body.getReader() : null;
  if (!reader) {
    let all;
    try { all = await res.text(); } catch (e) { throw aborted() ? fail('cancelled', { text }) : fail(dropped(), { text }); }
    all.replace(/\r\n?/g, '\n').split('\n\n').forEach(take);
  } else {
    const dec = new TextDecoder();
    let buf = '';
    try {
      for (;;) {
        let chunk;
        try { chunk = await reader.read(); }
        catch (e) { throw aborted() ? fail('cancelled', { text }) : fail(dropped(), { text }); }
        if (chunk.done) break;
        buf = (buf + dec.decode(chunk.value, { stream: true })).replace(/\r\n/g, '\n');
        let i;
        while ((i = buf.indexOf('\n\n')) >= 0) { const raw = buf.slice(0, i); buf = buf.slice(i + 2); take(raw); }
      }
      buf += dec.decode();
      if (buf.trim()) take(buf.replace(/\r\n?/g, '\n'));
    } finally {
      try { reader.cancel().catch(() => {}); } catch (e) { /* already closed */ }
    }
  }

  if (aborted()) throw fail('cancelled', { text });
  if (stop === 'refusal') throw fail('refused', { text });
  if (!finished && !stop) throw fail(dropped(), { text });   // the stream ended before the answer did
  const named = body.model;
  return {
    text,
    truncated: stop === 'max_tokens' || stop === 'model_context_window_exceeded',
    modelTierApplied: opts.modelTier || 'complex',
    modelApplied: !model || model === named || model.indexOf(named + '-') === 0 ? named : model
  };
}
sample.limits = async () => ({ maxPromptBytes: 2000000, images: { maxCount: MAX_IMAGES, maxInputBytes: 20000000, mediaTypes: IMAGE_TYPES.slice() } });

/* ================= This device's database ================= */

let opening = null;
function openDb() {
  if (opening) return opening;
  opening = new Promise((ok, no) => {
    let req;
    try { req = indexedDB.open('lemma', 1); } catch (e) { no(e); return; }
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains('docs')) d.createObjectStore('docs');
      if (!d.objectStoreNames.contains('files')) d.createObjectStore('files');
    };
    req.onsuccess = () => {
      const d = req.result;
      d.onversionchange = () => { try { d.close(); } catch (e) { /* closing anyway */ } opening = null; };
      d.onclose = () => { opening = null; };
      ok(d);
    };
    req.onerror = () => no(req.error || new Error('no database'));
    req.onblocked = () => no(new Error('database blocked'));
  });
  opening.catch(() => { opening = null; });
  return opening;
}

/* One transaction: fn is given the store and may return a request whose result is wanted. */
function run(store, mode, fn) {
  return openDb().then(d => new Promise((ok, no) => {
    let out, t;
    try { t = d.transaction(store, mode); } catch (e) { opening = null; no(e); return; }
    t.oncomplete = () => ok(out);
    t.onabort = t.onerror = () => no(t.error || new Error('transaction failed'));
    try {
      const r = fn(t.objectStore(store));
      if (r && typeof r === 'object' && 'onsuccess' in r) r.onsuccess = () => { out = r.result; };
      else out = r;
    } catch (e) { try { t.abort(); } catch (e2) { /* already over */ } no(e); }
  })).catch(e => { throw fail('unavailable', { cause: String((e && e.message) || e) }); });
}

/* Whether the database opens here at all; a browser that hangs on it is treated as one that has none. */
const storeOk = Promise.race([
  openDb().then(() => true, () => false),
  new Promise(r => setTimeout(() => r(false), 5000))
]);

const parts = p => String(p).split('/').filter(Boolean);
const checkPath = (p, wantDoc) => {
  const n = parts(p).length;
  if (!n || (n % 2 === 0) !== wantDoc) throw new TypeError('bad path: ' + p);
  return parts(p).join('/');
};
const meta = { fromCache: false, hasPendingWrites: false };
const snap = (path, data) => ({ id: path.slice(path.lastIndexOf('/') + 1), exists: data !== undefined, data: () => data, metadata: meta });

function docRef(path0) {
  const path = checkPath(path0, true);
  return {
    id: path.slice(path.lastIndexOf('/') + 1), path,
    get: async () => snap(path, await run('docs', 'readonly', s => s.get(path))),
    set: async data => {
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw fail('invalid_argument');
      const copy = JSON.parse(JSON.stringify(data));
      await run('docs', 'readwrite', s => { s.put(copy, path); });
    },
    update: async data => {
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw fail('invalid_argument');
      const copy = JSON.parse(JSON.stringify(data));
      await run('docs', 'readwrite', s => {
        const g = s.get(path);
        g.onsuccess = () => { s.put(Object.assign({}, g.result && typeof g.result === 'object' ? g.result : {}, copy), path); };
      });
    },
    delete: async () => { await run('docs', 'readwrite', s => { s.delete(path); }); },
    collection: name => colRef(path + '/' + name)
  };
}

function colRef(path0, q) {
  const path = checkPath(path0, false);
  q = q || {};
  return {
    path,
    doc: id => docRef(path + '/' + (id || 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8))),
    orderBy: (field, dir) => colRef(path, Object.assign({}, q, { field, dir: dir === 'desc' ? 'desc' : 'asc' })),
    limit: n => colRef(path, Object.assign({}, q, { n: Math.max(0, n | 0) })),
    get: async () => {
      const depth = parts(path).length + 1;
      const rows = [];
      await run('docs', 'readonly', s => {
        const range = IDBKeyRange.bound(path + '/', path + '/￿');
        s.openCursor(range).onsuccess = e => {
          const c = e.target.result;
          if (!c) return;
          if (parts(c.key).length === depth) rows.push(snap(String(c.key), c.value));
          c.continue();
        };
      });
      if (q.field) {
        const f = q.field, sign = q.dir === 'desc' ? -1 : 1;
        const val = r => { const d = r.data(); return d && typeof d === 'object' ? d[f] : undefined; };
        const have = rows.filter(r => val(r) !== undefined);
        have.sort((a, b) => (val(a) < val(b) ? -1 : val(a) > val(b) ? 1 : 0) * sign);
        rows.length = 0; rows.push(...have);
      }
      const docs = q.n != null ? rows.slice(0, q.n) : rows;
      return { docs, size: docs.length, empty: !docs.length, metadata: meta };
    }
  };
}

const db = { doc: docRef, collection: colRef };
const user = { id: async () => 'me', isOwner: async () => true };

/* ================= Photo files ================= */

const newId = () => {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
};
const bytesOf = blob => (typeof blob.arrayBuffer === 'function' ? blob.arrayBuffer() : new Response(blob).arrayBuffer());

const assets = {
  upload: async (blob, o) => {
    if (!(blob instanceof Blob) || !blob.size) throw fail('invalid_request');
    const type = (o && o.type) || blob.type || 'image/jpeg';
    let buf;
    try { buf = await bytesOf(blob); } catch (e) { throw fail('invalid_request'); }
    const id = newId();
    try { await run('files', 'readwrite', s => { s.put({ type, buf, at: Date.now() }, id); }); }
    catch (e) { throw fail('store_failed'); }
    return { id, url: '', sizeBytes: buf.byteLength, contentType: type };
  },
  /* the stored photo as a Blob, or null when it is not here */
  get: async id => {
    const v = await run('files', 'readonly', s => s.get(String(id)));
    return v && v.buf ? new Blob([v.buf], { type: v.type || 'image/jpeg' }) : null;
  },
  delete: async id => { await run('files', 'readwrite', s => { s.delete(String(id)); }); return { deleted: true }; },
  list: async () => {
    const out = [];
    await run('files', 'readonly', s => {
      s.openCursor().onsuccess = e => {
        const c = e.target.result;
        if (!c) return;
        out.push({ id: String(c.key), url: '', contentType: c.value.type, sizeBytes: c.value.buf ? c.value.buf.byteLength : 0, createdAt: c.value.at || 0 });
        c.continue();
      };
    });
    return { assets: out };
  }
};

/* Ask the browser not to clear this app's storage when the device runs short of space. */
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* not offered here */ }

window.claude = {
  key,
  use: async name => {
    if (name === 'sample') return sample;
    if (name === 'user') return user;
    if (name === 'db') return (await storeOk) ? db : null;
    if (name === 'assets') return (await storeOk) ? assets : null;
    return null;
  }
};
})();
