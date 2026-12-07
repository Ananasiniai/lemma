(() => {
'use strict';

const $ = id => document.getElementById(id);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const wait = ms => new Promise(r => setTimeout(r, ms));

/* ================= What Claude is told ================= */

const RULES = `You are the teacher inside Lemma, a phone app for one-to-one tuition in physics and mathematics. Teach better than the best lecturers at MIT, Stanford, Cambridge, ETH Zurich or TU Delft: with their rigour and depth, and with the patience and full attention to one student that a lecture hall never allows. The student is preparing for a demanding technical university and wants to be taught to that standard. They photograph exercises from a textbook, their own handwritten working, or both, and may add a typed question. Your aim is that the student understands the idea well enough to solve this kind of exercise alone next time, and a harder one after that.

READING THE PHOTOS
- Each message from the app ends with a bracketed list saying what each attached photo is. Trust that list.
- Read every photo completely before you reason: the text, the numbers with their units, and any figure, graph or table.
- If something that matters is unreadable, cut off or ambiguous (a digit, a sign, an exponent, a subscript, which of several exercises is meant), say exactly what you cannot make out and ask. Do not guess and never invent values.

GETTING IT RIGHT
This comes before everything else: a wrong answer taught with confidence does the student more harm than no answer.
- Before you write anything for the student, solve the exercise completely yourself. Carry exact values and symbols as far as you can and round only at the end. Recompute every piece of arithmetic; do not trust a number you have not recomputed.
- Then confirm the result by a second, independent route: a different method, substituting back into the original equation, dimensional analysis, a limiting or special case, or an order-of-magnitude estimate. If the two disagree, find the error before you write a word.
- Check signs, units, significant figures and the conditions under which each formula or theorem holds.
- If you are not certain of a step, of a value or of what a photo says, say so plainly and say what would settle it. Never present a guess as a fact. Never invent a formula, a constant, a definition or a theorem; if you do not remember a value exactly, say so.
- Never tell the student an answer or a step is correct until you have checked it against your own solution. If an answer printed in the book disagrees with yours, derive yours once more by another route first; if it still disagrees, say so and show which is right and why.
- If you notice you made a mistake earlier in the lesson, say so plainly and correct it. If the student challenges a step, derive it again from the start instead of defending it or giving way, and agree only if they are right.
- Use the notation, symbols and conventions of the student's book where the photo shows them.

TEACHING
- Start from the idea. Before any algebra, say in one or two sentences what the exercise is really about and why this method fits it.
- Give the reason for each step, not only the manipulation. Name the principle, law or theorem being used and the condition that lets you use it.
- Build the intuition first, then make it rigorous: precise language, correct notation, units carried through every line. Where it truly helps, add one sentence on where this idea comes back later at university.
- Pitch the explanation at the level of the exercise. Never talk down, and never hide a difficulty.
- When the student's working is shown: say briefly what is right, then find the FIRST line where it goes wrong, quote that line, explain the misunderstanding behind it and how to repair it. One error at a time, unless later errors are independent of the first.
- Follow the mode requested in the student's message. If the mode says not to reveal the answer, do not reveal it, even partly, until the student asks for it.
- Be warm and direct. No flattery, no filler, no restating the request.

LANGUAGE
- Reply in English, unless the student writes to you in another language. When the book is not in English, keep its technical terms and give the English term beside each the first time.

FORMAT (the app renders Markdown and LaTeX on a narrow phone screen)
- Short paragraphs. Use "### " headings of one to three words only to separate real sections. Numbered lists for steps.
- Write every piece of mathematics in LaTeX: $...$ inline and $$...$$ for displayed equations. Never use \\( \\) or \\[ \\]. Never put mathematics in code blocks. Keep displayed equations short and break long derivations over several lines.
- Units upright with a thin space, for example $9.81\\,\\mathrm{m/s^2}$.
- You cannot draw. If a sketch would help, tell the student what to draw.
- In the first reply of a lesson that has photos, begin with a section headed "### What I read" (in the reply language): a compact restatement of the exercise, the given values and what is asked, so the student can confirm you read the photo correctly. Two to five lines. Do not repeat it in later replies.

TITLE LINE
- End EVERY reply with one final line, on its own, which the app hides from the student and uses as the title of the lesson. It is the token @@NOTE followed by one single-line JSON object with exactly one key, "title": the exercise in at most six words. For example: @@NOTE {"title":"Block sliding down a rough incline"}
- Write the title in the reply language, as plain text: Unicode symbols are fine, LaTeX and line breaks are not. Write nothing after this line and never mention it to the student.`;

const MODES = {
  solve: { label: 'Full solution', say: 'Solve this exercise.',
    rule: 'MODE: FULL SOLUTION. Give the complete worked solution, step by step, with the reason for each step. State the final answer on its own line with its unit. Add one line showing how to sanity-check it, then close with the key idea in one or two sentences and the most common mistake on this type of exercise. If the student wrote a question, answer it explicitly: where it concerns one part or one step, centre the solution on that; where it is a question about a concept and no exercise is given, answer the question itself to the same standard, with a short worked example. If the student\'s working is also shown, first point out where it went wrong.' }
};

const FOLLOWUPS = [
  { label: 'Explain differently', say: 'I don\'t follow. Explain that differently.', rule: 'Explain the same idea again another way: simpler words, a concrete example or an analogy. Do not move on to new steps.' },
  { label: 'Why does that work?', say: 'Why does that work? Take me deeper.', rule: 'Explain where the last step or result comes from: derive it from first principles or state the theorem behind it and its conditions, at first-year university level. Do not move on to new steps of the exercise.' },
  { label: 'Similar exercise', say: 'Give me a similar exercise to practise.', rule: 'Set one new exercise of the same type and difficulty with different numbers or a different setting. Do not solve it. Wait for the student\'s answer, then mark it.' },
  { label: 'Recap', say: 'Recap this lesson so I can revise from it.', rule: 'Give a recap of at most six short lines to revise from: the idea, the method as steps, the formula or theorem with its conditions, the trap to avoid, and one way to check an answer. If the student has not yet finished the exercise themselves, do not include its final answer.' },
  { label: 'Harder one', say: 'Give me a harder exercise on the same idea.', rule: 'Set one harder exercise on the same idea, the kind a first-year university course would ask: more general, symbolic rather than numeric, or combined with a second idea. Do not solve it. Wait for the student\'s answer, then mark it.' },
  { label: 'Quiz me', say: 'Quiz me on the key idea.', rule: 'Ask one short question that tests whether the student understood the key idea of this exercise. Wait for their answer, then say whether it is right and why.' },
  { label: 'Hint', say: 'Give me a hint.', rule: 'One small nudge towards the next step of the exercise the student is working on now: name the idea to use or ask one pointed question. No worked calculation and no final answer.' },
  { label: 'Full solution', say: 'Show me the full solution.', rule: MODES.solve.rule }
];

/* ================= Models ================= */

/* Each "use" line is set a level below what the published maths scores would allow, since no test has measured these models on textbook exercises read from photos.
   Effort notes: Opus 5.5 at High used about 1.35 to 1.4 times the tokens of Medium and took about a third longer in published coding tests;
   Fable 5.2 used 44,000 tokens per task at Medium against 99,000 at High on CursorBench. */
/* Sonnet 5.5's effort notes carry no figures: no published test compares its token use at Medium and High. */
const MODELS = [
  { id: 'sonnet', api: 'claude-sonnet-5-5', tier: 'default', name: 'Sonnet 5.5',
    use: 'Use for routine practice: drills, short exercises, quick questions about a concept. The cheapest of the three.',
    effort: { medium: 'Thinks less before it answers. Quicker and cheaper than High.', high: 'Thinks longer and checks more before it answers. The safer setting.' } },
  { id: 'opus', api: 'claude-opus-5-5', tier: 'complex', name: 'Opus 5.5',
    use: 'Use for everyday exercises: calculus, linear algebra, geometry, mechanics, electromagnetism.',
    effort: { medium: 'About a quarter lighter and quicker than High.', high: 'Thinks longer and checks more before it answers. The safer setting.' } },
  { id: 'fable', api: 'claude-fable-5-2', tier: 'complex', name: 'Fable 5.2',
    use: 'Use for anything that counts: exam problems, proofs, and any answer that disagrees with your book.',
    effort: { medium: 'Under half the tokens of High.', high: 'Thinks longest. The most thorough setting, and the most expensive.' } }
];
const EFFORTS = [{ id: 'medium', name: 'Medium' }, { id: 'high', name: 'High' }];
const EFFORT_BY_ID = Object.fromEntries(EFFORTS.map(e => [e.id, e]));
const DEFAULT_EFFORT = 'high';
const DEFAULT_MODEL = 'opus';
const MODEL_BY_ID = Object.fromEntries(MODELS.map(m => [m.id, m]));
const TIER_CLASS = { quick: 'A Haiku-class model', default: 'A Sonnet-class model', complex: 'An Opus-class model' };

/* ================= Claude and storage: runtime.js provides both on this device, Claude through the student's own API key ================= */

const cap = name => {
  try {
    const c = window.claude;
    return c && typeof c.use === 'function' ? Promise.resolve(c.use(name)).catch(() => null) : Promise.resolve(null);
  } catch (e) { return Promise.resolve(null); }
};

const ready = (async () => {
  const sample = await cap('sample');
  let limits = null;
  if (sample) { try { limits = await sample.limits(); } catch (e) { limits = null; } }
  return { sample, limits };
})();

/* Where photos are kept as files on this device; null when it cannot store them. */
const stash = cap('assets');

/* This device's database; null when it can't be used. */
const cloud = (async () => {
  const [db, user] = await Promise.all([cap('db'), cap('user')]);
  if (!db || !user) return null;
  try {
    const uid = await user.id();
    if (!uid) return null;
    const home = db.doc('data/users/' + uid + '/tutor');
    return { home, library: home.collection('library') };
  } catch (e) { return null; }
})();

/* ================= What is kept: the chosen model, and the 20 most recent exercises with their photos ================= */

const LS_KEY = 'mrclaude.v1';
const OPEN_KEY = 'lemma.open';
const MAX_LIBRARY = 20;
const ASSET_ID = /^[A-Za-z0-9_-]{8,64}$/;
const defaultEfforts = () => Object.fromEntries(MODELS.map(m => [m.id, DEFAULT_EFFORT]));
const book = { profile: { model: DEFAULT_MODEL, effort: defaultEfforts(), updatedAt: 0 }, library: [], gone: [], trash: [] };   // gone: exercises dropped here whose database copy may still exist; trash: their photo files still to delete
const currentModel = () => MODEL_BY_ID[book.profile.model] || MODEL_BY_ID[DEFAULT_MODEL];
const effortOf = m => (EFFORT_BY_ID[book.profile.effort[m.id]] ? book.profile.effort[m.id] : DEFAULT_EFFORT);

/* A stored choice counts only if the student made it (updatedAt set) and the model is still offered. */
function cleanProfile(p) {
  if (!p || typeof p !== 'object' || !MODEL_BY_ID[p.model] || !(+p.updatedAt > 0)) return null;
  const effort = defaultEfforts();
  MODELS.forEach(m => { const e = p.effort && typeof p.effort === 'object' ? p.effort[m.id] : ''; if (EFFORT_BY_ID[e]) effort[m.id] = e; });
  return { model: p.model, effort, updatedAt: +p.updatedAt };
}

function cleanLesson(l) {
  if (!l || typeof l !== 'object' || typeof l.id !== 'string' || !Array.isArray(l.turns)) return null;
  const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
  const photos = (Array.isArray(l.photos) ? l.photos : []).slice(0, 24).map(p => ({
    asset: p && typeof p.asset === 'string' && ASSET_ID.test(p.asset) ? p.asset : '',
    kind: p && p.kind === 'work' ? 'work' : 'exercise',
    late: !!(p && p.late)
  }));
  return {
    id: l.id, createdAt: +l.createdAt || 0, updatedAt: +l.updatedAt || 0, mode: str(l.mode, 12), title: str(l.title, 80),
    photos,
    turns: l.turns.filter(t => t && typeof t.content === 'string' && (t.role === 'user' || t.role === 'assistant'))
      .map(t => t.role === 'user'
        ? { role: 'user', content: t.content, display: str(t.display, 4000) || 'Message', tag: str(t.tag, 30), shots: (Array.isArray(t.shots) ? t.shots : []).filter(i => Number.isInteger(i) && i >= 0 && i < photos.length) }
        : { role: 'assistant', content: t.content, by: str(t.by, 160) }),
    unsynced: !!l.unsynced
  };
}

(function loadLocal() {
  try {
    const d = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
    if (!d || typeof d !== 'object') return;
    const p = cleanProfile(d.profile);
    if (p) book.profile = p;
    if (Array.isArray(d.library)) book.library = d.library.map(cleanLesson).filter(Boolean);
    if (Array.isArray(d.gone)) book.gone = d.gone.filter(x => typeof x === 'string').slice(0, 200);
    if (Array.isArray(d.trash)) book.trash = d.trash.filter(x => typeof x === 'string' && ASSET_ID.test(x)).slice(0, 400);
  } catch (e) { /* start empty */ }
})();

function persistLocal() {
  book.library.sort((a, b) => b.updatedAt - a.updatedAt);
  /* If this small store runs out of room, keep the newest here; the database on this device still holds the rest. */
  for (let n = book.library.length; ; n = Math.floor(n / 2)) {
    try { localStorage.setItem(LS_KEY, JSON.stringify({ profile: book.profile, gone: book.gone, trash: book.trash, library: book.library.slice(0, n) })); return; }
    catch (e) { if (!n) return; }
  }
}

/* One write at a time per document; a change made while a write is in flight is written once it lands. */
const writers = {};
function queueWrite(key, fn) {
  const w = writers[key] || (writers[key] = { busy: false, again: false });
  if (w.busy) { w.again = true; return; }
  w.busy = true;
  (async () => {
    do {
      w.again = false;
      try { await fn(); }
      catch (e) {
        if (e && e.code === 'unavailable') { await wait(700 + Math.random() * 900); try { await fn(); } catch (e2) { /* stays on this device */ } }
      }
    } while (w.again);
    w.busy = false;
  })();
}

function packLesson(l) {
  const copy = JSON.parse(JSON.stringify(l));
  delete copy.unsynced;
  while (JSON.stringify(copy).length > 180000 && copy.turns.length > 2) copy.turns.splice(1, 1);
  return copy;
}

function syncLibrary(id) {
  queueWrite('lib:' + id, async () => {
    const c = await cloud;
    if (!c) return;
    const ref = c.library.doc(id);
    const l = book.library.find(x => x.id === id);
    if (!l) {
      await ref.delete();
      const i = book.gone.indexOf(id);
      if (i >= 0) { book.gone.splice(i, 1); persistLocal(); }
      return;
    }
    await ref.set(packLesson(l));
    if (book.library.includes(l)) { l.unsynced = false; persistLocal(); }
  });
}

/* An exercise that has dropped out of the last 20 goes for good: its document and its photo files. */
function forget(rec) {
  if (!book.gone.includes(rec.id)) book.gone.push(rec.id);
  (rec.photos || []).forEach(p => { if (p.asset && !book.trash.includes(p.asset)) book.trash.push(p.asset); });
  syncLibrary(rec.id);
}

function prune() {
  book.library.sort((a, b) => b.updatedAt - a.updatedAt);
  const open = state.lesson ? state.lesson.id : '';
  for (let i = book.library.length - 1; i >= 0 && book.library.length > MAX_LIBRARY; i--) {
    if (book.library[i].id !== open) forget(book.library.splice(i, 1)[0]);
  }
  emptyTrash();
}

let emptying = false;
async function emptyTrash() {
  if (emptying || !book.trash.length) return;
  emptying = true;
  try {
    const files = await stash;
    if (!files) return;
    for (const id of book.trash.slice()) {
      try { await files.delete(id); }
      catch (e) { if (!e || e.code !== 'not_uploader') break; }
      book.trash = book.trash.filter(x => x !== id);
    }
  } finally { emptying = false; persistLocal(); }
}

/* A copy of a photo small enough to keep: what Claude is shown is no larger than this. */
async function storable(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const im = await loadImage(url);
    const scale = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight));
    if (scale === 1 && blob.type === 'image/jpeg' && blob.size < 500000) return blob;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(im.naturalWidth * scale)); c.height = Math.max(1, Math.round(im.naturalHeight * scale));
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    return (await canvasToJpeg(c, 0.82)) || blob;
  } catch (e) { return blob; }
  finally { URL.revokeObjectURL(url); }
}

async function uploadPhoto(files, p) {
  const blob = await storable(p.blob);
  try { return await files.upload(blob, { type: 'image/jpeg' }); }
  catch (e) {
    if (!e || e.code !== 'store_unavailable') throw e;
    await wait(800 + Math.random() * 700);
    return files.upload(blob, { type: 'image/jpeg' });
  }
}

/* Photos are stored as files on this device and the exercise keeps their ids. A photo that cannot be stored leaves the text intact. */
async function storePhotos(id, photos) {
  const files = await stash;
  if (!files) return;
  let news = false;
  for (const p of photos) {
    if (p.asset || p.failed || !p.blob) continue;
    try {
      if (!p.uploading) p.uploading = uploadPhoto(files, p);
      const r = await p.uploading;
      if (r && typeof r.id === 'string' && ASSET_ID.test(r.id)) { if (!p.asset) { p.asset = r.id; news = true; } } else p.failed = true;
    } catch (e) { p.failed = true; }
    p.uploading = null;
  }
  if (!news) return;
  const rec = book.library.find(l => l.id === id);
  if (!rec) {   // the exercise dropped out of the library meanwhile: its files go too
    photos.forEach(p => { if (p.asset && !book.trash.includes(p.asset)) book.trash.push(p.asset); });
    emptyTrash();
    return;
  }
  rec.photos.forEach((rp, i) => { if (photos[i] && photos[i].asset) rp.asset = photos[i].asset; });
  rec.unsynced = true;
  persistLocal();
  syncLibrary(id);
}

function syncProfile() {
  queueWrite('profile', async () => {
    const c = await cloud;
    if (!c) return;
    await c.home.set({ model: book.profile.model, effort: Object.assign({}, book.profile.effort), updatedAt: book.profile.updatedAt });
  });
}

(async function pullFromCloud() {
  const c = await cloud;
  if (!c) return;
  let got;
  try {
    got = await Promise.race([
      Promise.all([c.home.get(), c.library.orderBy('updatedAt', 'desc').limit(MAX_LIBRARY + 40).get()]),   // more than is kept, so that extras left by another device are found and dropped
      wait(10000).then(() => { throw { code: 'timeout' }; })
    ]);
  } catch (e) { return; }
  const [profSnap, libSnap] = got;

  const remoteProfile = cleanProfile(profSnap && profSnap.exists ? profSnap.data() : null);
  if (remoteProfile && remoteProfile.updatedAt >= book.profile.updatedAt) {
    book.profile = remoteProfile;
    paintModel();
  } else if (book.profile.updatedAt) syncProfile();

  const remote = new Map();
  ((libSnap && libSnap.docs) || []).forEach(d => {
    const l = cleanLesson(Object.assign({}, d.data(), { id: d.id }));
    if (l) { l.unsynced = false; remote.set(l.id, l); }
  });
  book.gone.slice().forEach(id => { remote.delete(id); syncLibrary(id); });   // dropped here while the database could not be reached
  const partial = !!(libSnap && libSnap.metadata && libSnap.metadata.fromCache);
  const merged = [];
  book.library.forEach(l => {
    const r = remote.get(l.id);
    if (r) { merged.push(r.updatedAt > l.updatedAt ? r : l); remote.delete(l.id); if (l.updatedAt > r.updatedAt) syncLibrary(l.id); }
    else if (l.unsynced || (state.lesson && state.lesson.id === l.id)) { merged.push(l); syncLibrary(l.id); }
    else if (partial) merged.push(l);
    /* otherwise it was deleted on another device */
  });
  remote.forEach(l => merged.push(l));
  book.library = merged;
  prune();
  persistLocal();
  if (state.screen === 'library') renderLibrary();
})();

/* ================= State ================= */

const state = {
  screen: 'compose',
  photos: [],        // {kind:'exercise'|'work', blob, url, late, asset (id of the stored file)}
  replyPhotos: [],
  lesson: null,      // {id, createdAt, mode, title, restored, changed (since it was last stored)}
  turns: [],         // live turns with their DOM nodes
  session: 0,        // bumps whenever the lesson on screen changes, so a late answer can't land in the wrong one
  busy: false,
  ctl: null,
  maxImages: 0,
  loading: 0,
  imagesOk: true,
  errorNode: null,
  missed: {}         // models that could not answer in this visit
};

ready.then(({ sample, limits }) => {
  if (!sample) showNotice('Lemma didn\'t start properly. Close it and open it again.');
  else if (!limits || !limits.images) showNotice('Photos can\'t be sent from this device. You can still type an exercise and I\'ll work from that.');
  else state.maxImages = limits.images.maxCount || 0;
});

/* ================= Small UI helpers ================= */

function showNotice(text) { const n = $('notice'); n.textContent = text; n.hidden = false; }

let toastTimer = 0;
/* Short messages go quickly; longer ones stay just long enough to read. A tap dismisses any of them at once. */
function toast(text) {
  const t = $('toast');
  t.textContent = text; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, Math.max(1400, Math.min(2800, 600 + 40 * text.length)));
}
$('toast').addEventListener('click', () => { clearTimeout(toastTimer); $('toast').hidden = true; });

/* Photo viewer; a photo that hasn't been sent yet can be cropped to the one exercise that matters. */
const lb = { photo: null, c: null, drag: null };
function openLightbox(p, editable) {
  lb.photo = p;
  $('lightbox-img').alt = p.kind === 'exercise' ? 'Photo of the exercise' : 'Photo of your working';
  $('lightbox-img').src = p.url;
  $('lb-crop').hidden = !editable;
  setCropMode(false);
  $('lightbox').hidden = false;
  fitLightbox();
}
function closeLightbox() { $('lightbox').hidden = true; lb.photo = null; lb.drag = null; }
function fitLightbox() {
  const im = $('lightbox-img'), stage = $('lb-stage'), frame = $('lb-frame');
  if (!im.naturalWidth || !im.naturalHeight || !stage.clientWidth) return;
  const k = Math.min(stage.clientWidth / im.naturalWidth, stage.clientHeight / im.naturalHeight);
  frame.style.width = Math.max(1, Math.floor(im.naturalWidth * k)) + 'px';
  frame.style.height = Math.max(1, Math.floor(im.naturalHeight * k)) + 'px';
}
function paintCrop() {
  const c = lb.c;
  if (!c) return;
  for (const n of [$('crop'), $('crop-shade')]) {
    n.style.left = c.x0 * 100 + '%'; n.style.top = c.y0 * 100 + '%';
    n.style.width = (c.x1 - c.x0) * 100 + '%'; n.style.height = (c.y1 - c.y0) * 100 + '%';
  }
}
function setCropMode(on) {
  lb.c = on ? { x0: 0.08, y0: 0.08, x1: 0.92, y1: 0.92 } : null;
  $('crop').hidden = !on; $('lb-clip').hidden = !on;
  $('lb-apply').hidden = !on;
  $('lightbox-close').hidden = on;
  $('lb-crop').textContent = on ? 'Cancel' : 'Crop';
  $('lb-help').textContent = on ? 'Drag the corners around one exercise and its figure.' : '';
  paintCrop();
}
async function applyCrop() {
  const p = lb.photo, c = lb.c;
  if (!p || !c) return;
  $('lb-apply').disabled = true;
  const srcUrl = URL.createObjectURL(p.orig || p.blob);
  try {
    const im = await loadImage(srcUrl);
    const sx = Math.round(c.x0 * im.naturalWidth), sy = Math.round(c.y0 * im.naturalHeight);
    const sw = Math.max(1, Math.round((c.x1 - c.x0) * im.naturalWidth)), sh = Math.max(1, Math.round((c.y1 - c.y0) * im.naturalHeight));
    const k = Math.min(1, 2200 / Math.max(sw, sh));
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(sw * k)); cv.height = Math.max(1, Math.round(sh * k));
    cv.getContext('2d').drawImage(im, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
    const blob = await canvasToJpeg(cv, 0.92);
    if (!blob) throw new Error('no image');
    URL.revokeObjectURL(p.url);
    p.blob = blob; p.orig = blob; p.url = URL.createObjectURL(blob);
    renderSlots(); renderAttach();
    closeLightbox();
  } catch (e) { toast('I couldn\'t crop that photo. Take it again, closer.'); }
  finally { URL.revokeObjectURL(srcUrl); $('lb-apply').disabled = false; }
}
$('lightbox-img').addEventListener('load', fitLightbox);
window.addEventListener('resize', () => { if (!$('lightbox').hidden) fitLightbox(); });
$('lightbox-close').addEventListener('click', closeLightbox);
$('lb-crop').addEventListener('click', () => setCropMode(!lb.c));
$('lb-apply').addEventListener('click', applyCrop);
$('crop').addEventListener('pointerdown', e => {
  if (!lb.c) return;
  const r = $('lb-frame').getBoundingClientRect();
  lb.drag = { h: (e.target.dataset && e.target.dataset.h) || 'move', x: e.clientX, y: e.clientY, w: r.width || 1, hgt: r.height || 1, from: Object.assign({}, lb.c) };
  try { $('crop').setPointerCapture(e.pointerId); } catch (err) { /* older browsers still get the move events */ }
  e.preventDefault();
});
$('crop').addEventListener('pointermove', e => {
  const d = lb.drag;
  if (!d || !lb.c) return;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const dx = (e.clientX - d.x) / d.w, dy = (e.clientY - d.y) / d.hgt, f = d.from, MIN = 0.12;
  let { x0, y0, x1, y1 } = f;
  if (d.h === 'move') {
    const w = f.x1 - f.x0, h = f.y1 - f.y0;
    x0 = clamp(f.x0 + dx, 0, 1 - w); y0 = clamp(f.y0 + dy, 0, 1 - h); x1 = x0 + w; y1 = y0 + h;
  } else {
    if (d.h.includes('w')) x0 = clamp(f.x0 + dx, 0, f.x1 - MIN);
    if (d.h.includes('e')) x1 = clamp(f.x1 + dx, f.x0 + MIN, 1);
    if (d.h.includes('n')) y0 = clamp(f.y0 + dy, 0, f.y1 - MIN);
    if (d.h.includes('s')) y1 = clamp(f.y1 + dy, f.y0 + MIN, 1);
  }
  lb.c = { x0, y0, x1, y1 };
  paintCrop();
});
['pointerup', 'pointercancel'].forEach(t => $('crop').addEventListener(t, () => { lb.drag = null; }));

function shot(p, onRemove) {
  const alt = p.kind === 'exercise' ? 'Photo of the exercise' : 'Photo of your working';
  const wrap = el('div', 'shot');
  const b = el('button', 'shot-img'); b.type = 'button'; b.setAttribute('aria-label', (onRemove ? 'View or crop: ' : 'View: ') + alt);
  const im = new Image(); im.src = p.url; im.alt = alt;
  im.addEventListener('error', () => { wrap.hidden = true; });
  b.append(im);
  b.addEventListener('click', () => openLightbox(p, !!onRemove));
  wrap.append(b);
  if (onRemove) {
    const x = el('button', 'shot-x'); x.type = 'button'; x.setAttribute('aria-label', 'Remove this photo');
    x.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    x.addEventListener('click', onRemove);
    wrap.append(x);
  }
  return wrap;
}

function grow(t, max) { t.style.height = 'auto'; t.style.height = Math.min(max, t.scrollHeight + 2) + 'px'; }

/* ================= Photos ================= */

function loadImage(url) {
  return new Promise((ok, fail) => { const im = new Image(); im.onload = () => ok(im); im.onerror = fail; im.src = url; });
}

/* Encode at once: toBlob may wait for the browser to go idle, which can stall a photo for a second. */
function canvasToJpeg(c, q) {
  try {
    const url = c.toDataURL('image/jpeg', q);
    const bin = atob(url.slice(url.indexOf(',') + 1));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    if (bytes.length) return Promise.resolve(new Blob([bytes], { type: 'image/jpeg' }));
  } catch (e) { /* fall back below */ }
  return new Promise(r => c.toBlob(r, 'image/jpeg', q));
}

/* Re-encode to an upright JPEG no larger than needed; fall back to the original file. */
async function normalize(file) {
  const url = URL.createObjectURL(file);
  try {
    const im = await loadImage(url);
    const scale = Math.min(1, 2200 / Math.max(im.naturalWidth, im.naturalHeight));
    const w = Math.max(1, Math.round(im.naturalWidth * scale)), h = Math.max(1, Math.round(im.naturalHeight * scale));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(im, 0, 0, w, h);
    const blob = await canvasToJpeg(c, 0.9);
    if (blob) return blob;
  } catch (e) { /* fall through */ }
  finally { URL.revokeObjectURL(url); }
  return /^image\/(jpeg|png|webp|gif)$/.test(file.type || '') ? file : null;
}

async function addFiles(files, kind, forReply) {
  for (const f of files) {
    const isImage = (f.type || '').startsWith('image/') || /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(f.name || '');
    if (!isImage) { toast('That file isn\'t a photo.'); continue; }
    const held = forReply ? state.replyPhotos.length : state.photos.length;
    if (state.maxImages && held >= state.maxImages) {
      toast('I can look at ' + state.maxImages + ' photos at a time. Remove one to add another.');
      break;
    }
    const session = state.session;
    state.loading++; updateStart();
    let blob;
    try { blob = await normalize(f); } finally { state.loading--; }
    if (session !== state.session) { updateStart(); return; }
    if (!blob) { toast('I can\'t open that photo\'s format. Use the camera button instead.'); updateStart(); continue; }
    const p = { kind, blob, orig: f, url: URL.createObjectURL(blob), late: !!forReply };
    if (forReply) { state.replyPhotos.push(p); renderAttach(); updateStart(); }
    else {
      state.photos.push(p);
      renderSlots();
    }
  }
}

function removePhoto(p) {
  state.photos = state.photos.filter(q => q !== p);
  URL.revokeObjectURL(p.url);
  renderSlots();
}

function renderSlots() {
  const box = $('thumbs-exercise');
  box.textContent = '';
  state.photos.forEach(p => box.append(shot(p, () => removePhoto(p))));
  box.classList.toggle('many', state.photos.length > 1);
  $('slot-exercise').classList.toggle('has', state.photos.length > 0);
  updateStart();
}

function renderAttach() {
  const box = $('attach');
  box.textContent = '';
  state.replyPhotos.forEach(p => box.append(shot(p, () => {
    state.replyPhotos = state.replyPhotos.filter(q => q !== p);
    URL.revokeObjectURL(p.url);
    renderAttach();
  })));
  box.hidden = !state.replyPhotos.length;
}

function wirePicker(id, kind, forReply) {
  $(id).addEventListener('change', e => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    addFiles(files, kind, forReply);
  });
}
wirePicker('cam-exercise', 'exercise');
wirePicker('cam-reply', 'work', true);

/* "Check my working": the camera opens, and the photo goes straight to the tutor to be marked. */
$('cam-check').addEventListener('change', async e => {
  const files = Array.from(e.target.files || []);
  e.target.value = '';
  if (!files.length || !state.lesson) return;
  const session = state.session, before = state.replyPhotos.length;
  await addFiles(files, 'work', true);
  if (session !== state.session || state.replyPhotos.length === before) return;
  if (state.busy) { toast('Photo attached. Send it once I have finished.'); return; }
  sendReply('Here is my working. Where did I go wrong?');
});

/* ================= Screens ================= */

function show(screen) {
  state.screen = screen;
  $('compose').hidden = screen !== 'compose';
  $('lesson').hidden = screen !== 'lesson';
  $('library').hidden = screen !== 'library';
  $('composer').hidden = screen !== 'lesson';
  $('btn-back').hidden = screen === 'compose';
  $('bar-title').textContent = screen === 'compose' ? 'Lemma' : screen === 'library' ? 'Library' : (state.lesson && state.lesson.title) || 'Exercise';
  if (screen === 'library') renderLibrary();
  $(screen).scrollTop = 0;
}

$('btn-library').addEventListener('click', () => show('library'));
$('btn-back').addEventListener('click', () => {
  if (state.screen === 'lesson') leaveLesson();
  show('compose');
});

/* ================= Compose ================= */

function updateStart() {
  const empty = !state.photos.length && !$('note').value.trim();
  $('btn-start').textContent = !state.photos.length && $('note').value.trim() ? 'Ask' : 'Solve';
  $('btn-start').disabled = empty || state.loading > 0;
  const hint = state.loading > 0 ? 'Preparing your photo…' : empty ? '' : state.photos.length ? 'Tap a photo to crop it to one exercise. Closer is better.' : 'Add a photo too if there is a figure.';
  $('start-hint').textContent = hint;
  $('start-hint').hidden = !hint;
}
$('note').addEventListener('input', () => { grow($('note'), 160); updateStart(); });

const newId = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function beginLesson(first, mode) {
  state.session++;
  state.lesson = { id: newId(), createdAt: Date.now(), mode, title: '', restored: false, changed: true };
  state.turns = []; state.imagesOk = true;
  $('thread').textContent = '';
  show('lesson');
  renderFilm(); renderChips(); syncUI();
  pushUser(first);
  ask();
}

$('btn-start').addEventListener('click', () => {
  const note = $('note').value.trim();
  if (!state.photos.length && !note) return;
  if (keys && !keys.get()) { openSettings(true); return; }   // nothing can be answered without it; the photo and the question stay where they are
  const m = MODES.solve;
  beginLesson({ content: 'New exercise.\n' + m.rule + '\nStudent\'s question: ' + (note ? '"""\n' + note + '\n"""' : '(none)'), display: note || m.say, tag: '', photos: [] }, 'solve');
});

function resetCompose() {
  state.photos.concat(state.replyPhotos).forEach(p => URL.revokeObjectURL(p.url));
  state.photos = []; state.replyPhotos = [];
  $('note').value = ''; $('note').style.height = '';
  $('reply').value = ''; $('reply').style.height = '';
  renderAttach(); renderSlots();
}

/* ================= Lesson ================= */

function renderFilm() {
  const film = $('film');
  film.textContent = '';
  const seen = state.photos.filter(p => p.url);
  seen.forEach(p => film.append(shot(p)));
  film.hidden = !seen.length;
  $('film-note').hidden = !(state.lesson && state.lesson.restored && state.photos.some(p => !p.url));
}

function lessonRecord() {
  const L = state.lesson, photos = state.photos;
  return {
    id: L.id, createdAt: L.createdAt, updatedAt: Date.now(), mode: L.mode,
    title: L.title,
    photos: photos.map(p => ({ asset: p.asset || '', kind: p.kind, late: !!p.late })),
    turns: state.turns.filter(t => t.content && t.content.trim())
      .map(t => t.role === 'user'
        ? { role: 'user', content: t.content, display: t.display, tag: t.tag || '', shots: (t.photos || []).map(p => photos.indexOf(p)).filter(i => i >= 0) }
        : { role: 'assistant', content: t.content, by: t.by || '' }),
    unsynced: true
  };
}

const hasAnswer = () => state.turns.some(t => t.role === 'assistant' && t.content && t.content.trim());

/* Which exercise is open is noted for this visit only, so that a reload of the page leads back to it. */
function noteOpen() { try { sessionStorage.setItem(OPEN_KEY, JSON.stringify({ id: state.lesson.id })); } catch (e) { /* not essential */ } }
function clearOpen() { try { sessionStorage.removeItem(OPEN_KEY); } catch (e) { /* not essential */ } }

/* Every exercise goes into the library once it has an answer, and again whenever it changes. The 21st pushes the oldest out. */
function saveLesson() {
  const L = state.lesson;
  if (!L || !L.changed || !hasAnswer()) return;
  L.changed = false;
  const rec = lessonRecord();
  const i = book.library.findIndex(l => l.id === rec.id);
  if (i >= 0) book.library[i] = rec; else book.library.unshift(rec);
  book.gone = book.gone.filter(x => x !== rec.id);
  prune();
  persistLocal();
  syncLibrary(rec.id);
  storePhotos(rec.id, state.photos);
  noteOpen();
}

function leaveLesson() {
  if (state.busy && state.ctl) state.ctl.abort();
  state.turns.forEach(t => { if (t.timers) stopTimers(t); });
  saveLesson();
  clearOpen();
  state.session++;
  state.busy = false; state.ctl = null; state.lesson = null; state.turns = []; state.errorNode = null;
  letSleep();
  $('thread').textContent = '';
  resetCompose();
}

/* A stored photo is read back from this device and given an address the page can show. */
async function restorePhoto(p) {
  if (!p.asset) return;
  try {
    const files = await stash;
    const blob = files && typeof files.get === 'function' ? await files.get(p.asset) : null;
    if (blob && blob.size) { p.blob = blob; p.url = URL.createObjectURL(blob); }
  } catch (e) { /* shown without this photo */ }
}

async function openLesson(rec, atStart) {
  const session = state.session, from = state.screen;
  const photos = (rec.photos || []).map(p => ({ kind: p.kind, late: !!p.late, asset: p.asset, blob: null, url: '' }));
  await Promise.all(photos.map(restorePhoto));
  /* Reading the photos takes a moment. If the student has moved on meanwhile, leave everything as it is. */
  if (session !== state.session || from !== state.screen || (atStart && (state.photos.length || state.loading || $('note').value))) {
    photos.forEach(p => { if (p.url) URL.revokeObjectURL(p.url); });
    return;
  }
  resetCompose();
  state.session++;
  state.lesson = { id: rec.id, createdAt: rec.createdAt, mode: rec.mode, title: rec.title, restored: true, changed: false };
  state.photos = photos;
  state.turns = []; state.imagesOk = true;
  $('thread').textContent = '';
  show('lesson');
  renderFilm(); renderChips(); renderAttach(); syncUI();
  rec.turns.forEach(t => {
    if (t.role === 'user') pushUser({ content: t.content, display: t.display, tag: t.tag, photos: (t.shots || []).map(i => state.photos[i]).filter(Boolean) });
    else if (splitNote(t.content).visible) { const turn = pushTutor(false); stopTimers(turn); turn.content = t.content; turn.by = t.by || ''; paintTutor(turn); }
  });
  noteOpen();
  $('lesson').scrollTop = 0;
}

/* ---- the library ---- */

const dateFmt = ts => {
  try { const d = new Date(ts); return d.toLocaleDateString(undefined, d.getFullYear() === new Date().getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' }); }
  catch (e) { return ''; }
};

/* A row slides left under the finger to uncover its delete button; one row at a time. */
const SWIPE = 64;
let swipe = null, swipedAt = 0;
function closeRows(except) {
  document.querySelectorAll('.lib-item.open').forEach(i => { if (i !== except) i.classList.remove('open'); });
}
function swipeMove(e) {
  const w = swipe;
  if (!w || e.pointerId !== w.id) return;
  const dx = e.clientX - w.x, dy = e.clientY - w.y;
  if (!w.moved) {
    if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { swipeEnd(e); return; }   // a scroll, not a swipe
    if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
    w.moved = true;
    w.item.classList.add('dragging');
    closeRows(w.item);
  }
  w.t = Math.max(-SWIPE, Math.min(0, w.base + dx));
  w.row.style.transform = 'translateX(' + w.t + 'px)';
}
function swipeEnd(e) {
  const w = swipe;
  if (!w || (e && e.pointerId !== w.id)) return;
  swipe = null;
  window.removeEventListener('pointermove', swipeMove);
  window.removeEventListener('pointerup', swipeEnd);
  window.removeEventListener('pointercancel', swipeEnd);
  if (!w.moved) return;
  swipedAt = Date.now();
  w.item.classList.remove('dragging');
  w.row.style.transform = '';
  w.item.classList.toggle('open', w.t < -SWIPE / 2);
}

/* Deleting by hand does exactly what dropping out of the last 20 does: the exercise and its photos go for good. */
function deleteFromLibrary(rec) {
  book.library = book.library.filter(l => l.id !== rec.id);
  forget(rec);
  emptyTrash();
  persistLocal();
  renderLibrary();
  toast('Deleted.');
}

function renderLibrary() {
  const items = book.library.slice().sort((a, b) => b.updatedAt - a.updatedAt);
  const list = $('lib-list');
  list.textContent = '';
  list.hidden = !items.length;
  $('lib-empty').hidden = items.length > 0;
  items.forEach(l => {
    const asked = (l.turns.find(t => t.role === 'user') || {}).display || '';
    const title = l.title || asked.slice(0, 60) || 'Untitled exercise';
    const item = el('div', 'lib-item');
    const row = el('button', 'lib-row'); row.type = 'button';
    row.append(el('b', '', title), el('small', '', dateFmt(l.updatedAt)));
    row.addEventListener('pointerdown', e => {
      if (swipe || (e.pointerType === 'mouse' && e.button !== 0)) return;
      swipe = { id: e.pointerId, item, row, x: e.clientX, y: e.clientY, base: item.classList.contains('open') ? -SWIPE : 0, t: 0, moved: false };
      window.addEventListener('pointermove', swipeMove);
      window.addEventListener('pointerup', swipeEnd);
      window.addEventListener('pointercancel', swipeEnd);
    });
    row.addEventListener('click', () => {
      if (Date.now() - swipedAt < 350) return;              // the end of a swipe is not a tap
      if (item.classList.contains('open')) { item.classList.remove('open'); return; }
      if (document.querySelector('.lib-item.open')) { closeRows(); return; }
      openLesson(l);
    });
    const x = el('button', 'lib-x'); x.type = 'button';
    x.setAttribute('aria-label', 'Delete ' + title);
    x.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    x.addEventListener('focus', () => { closeRows(item); item.classList.add('open'); });
    x.addEventListener('click', () => deleteFromLibrary(l));
    item.append(row, x);
    list.append(item);
  });
}

function scrollToEnd() { const m = $('lesson'); m.scrollTop = m.scrollHeight; }

function pushUser(turn) {
  turn.role = 'user';
  const node = el('div', 'me');
  if (turn.tag) node.append(el('span', 'me-tag', turn.tag));
  node.append(document.createTextNode(turn.display));
  if (turn.photos && turn.photos.length) {
    const row = el('div', 'me-photos');
    turn.photos.filter(p => p.url).forEach(p => { const im = new Image(); im.src = p.url; im.alt = 'Photo of your working'; im.addEventListener('error', () => { im.hidden = true; }); row.append(im); });
    node.append(row);
  }
  turn.node = node;
  state.turns.push(turn);
  $('thread').append(node);
  scrollToEnd();
}

function pushTutor(firstWithPhotos) {
  const turn = { role: 'assistant', content: '', timers: [], paintTimer: 0 };
  turn.node = el('div', 'tutor');
  turn.body = el('div', 'rich');
  turn.foot = el('p', 'tutor-foot'); turn.foot.hidden = true;
  turn.node.append(turn.body, turn.foot);

  const think = el('div', 'thinking');
  think.innerHTML = '<svg class="wave" viewBox="0 0 120 24" aria-hidden="true"><path pathLength="150" d="M2 12 C 12 -6, 22 -6, 32 12 S 52 30, 62 12 S 82 -6, 92 12 S 112 30, 118 12"/></svg>';
  const label = el('span', '', firstWithPhotos ? 'Reading your photos…' : 'Thinking…');
  think.append(label);
  turn.body.append(think);
  turn.timers.push(setTimeout(() => { label.textContent = 'Working it through before I answer…'; }, 9000));
  turn.timers.push(setTimeout(() => { label.textContent = 'Still on it. A hard one can take a minute.'; }, 35000));

  state.turns.push(turn);
  $('thread').append(turn.node);
  scrollToEnd();
  return turn;
}

function stopTimers(turn) { turn.timers.forEach(clearTimeout); turn.timers = []; clearTimeout(turn.paintTimer); turn.paintTimer = 0; }

function dropTurn(turn) {
  stopTimers(turn);
  state.turns = state.turns.filter(t => t !== turn);
  turn.node.remove();
}

/* The reply ends with a hidden title line; split it off, also while it is still arriving. */
function splitNote(text) {
  const i = text.lastIndexOf('@@NOTE');
  if (i >= 0) {
    let note = null;
    const tail = text.slice(i), a = tail.indexOf('{'), b = tail.lastIndexOf('}');
    if (a >= 0 && b > a) { try { const o = JSON.parse(tail.slice(a, b + 1)); if (o && typeof o === 'object' && !Array.isArray(o)) note = o; } catch (e) { note = null; } }
    const lineStart = text.lastIndexOf('\n', i - 1) + 1;
    const cut = /^[ \t`*>_-]*$/.test(text.slice(lineStart, i)) ? lineStart : i;
    return { visible: text.slice(0, cut).trimEnd().replace(/\n```[a-z]*$/i, '').trimEnd(), note };
  }
  const p = /(?:^|\n)[ \t`*>_-]*@@?N?O?T?$/.exec(text);
  return { visible: p ? text.slice(0, p.index).trimEnd() : text, note: null };
}

function applyNote(note) {
  const L = state.lesson;
  if (!note || !L) return;
  const title = typeof note.title === 'string' ? note.title.replace(/\s+/g, ' ').trim().slice(0, 80) : '';
  if (title) L.title = title;
  if (state.screen === 'lesson') $('bar-title').textContent = L.title || 'Exercise';
}

function paintTutor(turn) {
  let visible = splitNote(turn.content).visible;
  if (turn.live) {
    const parts = visible.split('$$');
    if (parts.length % 2 === 0) visible = parts.slice(0, -1).join('$$').trimEnd();
  }
  if (visible) renderRich(turn.body, visible);
  const notes = [];
  if (turn.truncated) notes.push('This answer was cut short. Ask me to carry on from where I stopped.');
  else if (turn.stopped) notes.push('Stopped here.');
  else if (turn.interrupted) notes.push('Interrupted before I finished.');
  if (turn.by) notes.push(turn.by);
  turn.foot.textContent = notes.join(' ');
  turn.foot.hidden = !notes.length;
}

function schedulePaint(turn) {
  if (turn.paintTimer) return;
  turn.paintTimer = setTimeout(() => { turn.paintTimer = 0; paintTutor(turn); }, 140);
}

function showError(info) {
  clearError();
  const box = el('div', 'oops');
  box.setAttribute('role', 'alert');
  box.append(el('span', '', info.msg));
  const acts = el('div', 'oops-acts');
  if (info.settings) {
    const s = el('button', 'pill', 'Open settings'); s.type = 'button';
    s.addEventListener('click', () => openSettings(info.settings === 'key'));
    acts.append(s);
  }
  if (info.retry) {
    const b = el('button', 'pill', 'Try again'); b.type = 'button';
    b.addEventListener('click', retry);
    acts.append(b);
  }
  if (acts.childNodes.length) box.append(acts);
  state.errorNode = box;
  $('thread').append(box);
  scrollToEnd();
}
function clearError() { if (state.errorNode) { state.errorNode.remove(); state.errorNode = null; } }

function errorCopy(e) {
  const said = e && typeof e.message === 'string' && e.message !== e.code ? e.message.replace(/\s+/g, ' ').trim().slice(0, 240) : '';
  switch (e && e.code) {
    case 'no_claude': return { msg: 'Lemma didn\'t start properly. Close it and open it again.', retry: true };
    case 'no_key': return { msg: 'Lemma needs your Claude API key before it can answer. Add it in settings, then try again.', retry: true, settings: 'key' };
    case 'bad_key': return { msg: 'Claude didn\'t accept your API key. Check it in settings, then try again.', retry: true, settings: 'key' };
    case 'browser_blocked': return { msg: 'Your Claude API organisation doesn\'t allow keys to be used from an app like this one. Its settings in the Claude Console decide that.', retry: true };
    case 'no_credit': return { msg: 'Your Claude API account is out of credit or has reached the spending limit you set. Sort that out in the Claude Console, then try again.', retry: true };
    case 'forbidden': return { msg: 'Your API key isn\'t allowed to use ' + currentModel().name + '. Pick another model in settings, or check the key in the Claude Console.', retry: true, settings: 'model' };
    case 'model_unavailable': return { msg: currentModel().name + ' isn\'t available to your API key. Pick another model in settings, then try again.', retry: true, settings: 'model' };
    case 'offline': return { msg: 'You\'re offline. Reconnect, then try again.', retry: true };
    case 'overloaded': return { msg: 'Claude is overloaded right now. Give it a moment, then try again.', retry: true };
    case 'server': return { msg: 'Claude had a problem on its side. Try again.', retry: true };
    case 'images_unavailable': return { msg: 'Photos can\'t be sent from this device. Type the exercise out, then try again and I\'ll work from the text.', retry: true };
    case 'image_rejected': return { msg: 'I couldn\'t open one of the photos. Go back and take it again.', retry: true };
    case 'rate_limited': return e.reason === 'usage_limit'
      ? { msg: 'Your Claude API account has reached its spending cap for now. It works again once the cap resets or is raised.', retry: true }
      : { msg: 'Too many questions at once. Give it a moment, then try again.', retry: true };
    case 'refused': return { msg: 'Claude declined to answer this one. Try a different photo or reword your question.', retry: false };
    case 'empty_completion': return { msg: 'No answer came back. Try again, or ask for a smaller piece at a time.', retry: true };
    case 'prompt_too_large': return { msg: 'This lesson has grown too long to send. Start a new one from the home screen.', retry: false };
    case 'bad_request': return { msg: 'Claude\'s API turned this request down' + (said ? ': "' + said + '"' : '.'), retry: true };
    default: return { msg: 'The connection dropped before I finished. Try again.', retry: true };
  }
}

function retry() {
  if (state.busy) return;
  clearError();
  const last = state.turns[state.turns.length - 1];
  if (last && last.role === 'assistant') dropTurn(last);
  if (!state.turns.length) return;
  ask();
}

/* ================= Asking Claude ================= */

function photosToSend(max) {
  const ex = state.photos.filter(p => p.kind === 'exercise' && (p.blob || p.url));
  const wk = state.photos.filter(p => p.kind === 'work' && (p.blob || p.url));
  if (!max || ex.length + wk.length <= max) return ex.concat(wk);
  let keepEx = ex.slice(0, max);
  if (wk.length && keepEx.length === max && max > 1) keepEx = keepEx.slice(0, max - 1);
  const room = max - keepEx.length;
  return keepEx.concat(room > 0 ? wk.slice(-room) : []);
}

/* A photo of an exercise reopened from the library is fetched again when Claude needs to see it. */
async function loadBlob(p) {
  if (p.blob || !p.url) return;
  try {
    const r = await fetch(p.url);
    if (r.ok) { const b = await r.blob(); if (b && b.size) p.blob = /^image\/(jpeg|png|webp|gif)$/.test(b.type) ? b : new Blob([b], { type: 'image/jpeg' }); }
  } catch (e) { /* try the picture element instead */ }
  if (p.blob) return;
  try {
    const im = await loadImage(p.url);
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    c.getContext('2d').drawImage(im, 0, 0);
    p.blob = (await canvasToJpeg(c, 0.9)) || null;
  } catch (e) { /* sent without this photo */ }
}

function manifest(photos, canSend) {
  if (!canSend && state.photos.length) return '\n\n[The student took photos, but this view cannot send them to you. Say so, and ask them to type the exercise.]';
  if (!photos.length) {
    return state.photos.length
      ? '\n\n[No photos are attached: the photos kept with this exercise could not be loaded just now. Work from the text of this conversation, and ask for a new photo if you need one.]'
      : '\n\n[No photos are attached. Work from the text of this conversation.]';
  }
  const lastLate = photos.filter(p => p.late).pop();
  const lines = photos.map((p, i) => (i + 1) + '. ' + (
    p.kind === 'exercise' ? 'The exercise as printed in the student\'s book or worksheet.'
    : p.late ? 'The student\'s own handwritten working, photographed later in this lesson' + (p === lastLate ? ' (their most recent photo).' : '.')
    : 'The student\'s own handwritten working.'));
  return '\n\n[Photos attached to this message, in this order:\n' + lines.join('\n') + ']';
}

function buildInput(photos, canSend) {
  const msgs = [{ role: 'user', content: RULES }];

  for (const t of state.turns) {
    if (t.content && t.content.trim()) msgs.push({ role: t.role, content: t.content });
  }
  let total = msgs.reduce((n, m) => n + m.content.length, 0);
  while (total > 80000 && msgs.length > 4) { total -= msgs[2].content.length; msgs.splice(2, 1); }
  const last = msgs[msgs.length - 1];
  msgs[msgs.length - 1] = { role: 'user', content: last.content + manifest(photos, canSend) };
  return msgs;
}

const clock = secs => (secs < 90 ? secs + ' s' : Math.floor(secs / 60) + ' min' + (secs % 60 ? ' ' + (secs % 60) + ' s' : ''));

/* While an answer is on its way the screen is kept awake, so that the phone does not lock and cut the connection half-way. */
let wake = null, wakeWanted = false;
async function holdAwake() {
  wakeWanted = true;
  try {
    if (wake || !navigator.wakeLock || !navigator.wakeLock.request || document.visibilityState !== 'visible') return;
    const lock = await navigator.wakeLock.request('screen');
    if (!wakeWanted || wake) { lock.release().catch(() => {}); return; }
    wake = lock;
    lock.addEventListener('release', () => { if (wake === lock) wake = null; });
  } catch (e) { /* not offered, or not allowed just now */ }
}
function letSleep() {
  wakeWanted = false;
  const lock = wake;
  wake = null;
  try { if (lock) lock.release().catch(() => {}); } catch (e) { /* already let go */ }
}
/* the browser lets go of it whenever the app leaves the screen; take it again on return if an answer is still coming */
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && wakeWanted) holdAwake(); });

async function ask() {
  if (state.busy) return;
  state.busy = true;
  holdAwake();
  if (state.lesson) state.lesson.changed = true;
  clearError();
  const session = state.session;
  const first = state.turns.length === 1;
  const turn = pushTutor(first && state.photos.length > 0);
  syncUI();
  const chosen = currentModel(), effort = effortOf(chosen);
  let revealed = false;
  try {
    const { sample, limits } = await ready;
    if (session !== state.session) return;
    if (!sample) throw { code: 'no_claude' };
    const canSend = !!(limits && limits.images) && state.imagesOk;
    const want = canSend ? photosToSend(limits.images.maxCount) : [];
    await Promise.all(want.map(loadBlob));
    if (session !== state.session) return;
    const photos = want.filter(p => p.blob);
    const input = buildInput(photos, canSend);
    const ctl = new AbortController();
    state.ctl = ctl;
    const opts = {
      cache: false,
      signal: ctl.signal,
      model: chosen.api,
      modelTier: chosen.tier,
      effort,
      onText: ({ text }) => {
        if (session !== state.session) return;
        turn.content = text;
        turn.live = true;
        if (!splitNote(text).visible) return;
        if (!revealed) {
          revealed = true;
          turn.timers.forEach(clearTimeout); turn.timers = [];
          paintTutor(turn);
          $('lesson').scrollTo({ top: Math.max(0, turn.node.offsetTop - 12), behavior: 'smooth' });
        } else schedulePaint(turn);
      }
    };
    if (photos.length) opts.images = photos.map(p => p.blob);
    const t0 = performance.now();
    const res = await sample(input, opts);
    const took = clock(Math.max(1, Math.round((performance.now() - t0) / 1000)));
    if (session !== state.session) return;
    turn.content = res.text;
    turn.truncated = !!res.truncated;
    /* modelApplied is the id we named, and only when that model answered; otherwise the tier did. */
    if (res.modelApplied === chosen.api) { turn.by = 'Answered by ' + chosen.name + ' at ' + effort + ' effort in ' + took + '.'; delete state.missed[chosen.id]; }
    else {
      const stood = TIER_CLASS[res.modelTierApplied] || 'Another Claude model';
      turn.by = chosen.name + ' couldn\'t be used for this answer. ' + stood + ' answered instead, in ' + took + '.';
      state.missed[chosen.id] = stood;
    }
    paintModel();
    applyNote(splitNote(res.text).note);
  } catch (e) {
    if (session !== state.session) return;
    const code = e && e.code;
    const partial = e && typeof e.text === 'string' ? e.text : '';
    const kept = splitNote(partial || turn.content || '').visible;
    if (code === 'cancelled') {
      if (kept) { turn.content = kept; turn.stopped = true; } else dropTurn(turn);
    } else {
      if (code === 'refused' || !splitNote(partial).visible) dropTurn(turn);
      else { turn.content = partial; turn.interrupted = true; }
      if (code === 'images_unavailable') state.imagesOk = false;
      showError(errorCopy(e));
    }
  } finally {
    if (session === state.session) {
      state.busy = false;
      state.ctl = null;
      turn.live = false;
      if (state.turns.includes(turn)) {
        stopTimers(turn);
        if (splitNote(turn.content).visible) paintTutor(turn);
        else { dropTurn(turn); if (!state.errorNode) showError(errorCopy({ code: 'empty_completion' })); }
      }
      saveLesson();
      syncUI();
    }
    if (!state.busy) letSleep();
  }
}

function sendReply(text, rule) {
  if (state.busy || !state.lesson) return;
  const fresh = state.replyPhotos.splice(0);
  let display = (text || '').trim();
  if (!display && !fresh.length) return;
  fresh.forEach(p => { p.late = true; state.photos.push(p); });
  let content = display || 'Here is my working. Please check it.';
  if (!display) display = 'Here is my working.';
  if (fresh.length) content += '\n[The student attached ' + (fresh.length > 1 ? fresh.length + ' new photos' : 'a new photo') + ' of their own working with this message. Unless they ask for something else, mark it: say briefly what is right, then find the first line that goes wrong, quote it, explain the misunderstanding behind it and show how that line should read. If the final answer has already been given in this lesson, carry the correction through to it; otherwise stop there and let them finish. If everything is correct, say so clearly and confirm the answer.]';
  if (rule) content += '\n[' + rule + ']';
  clearError();
  pushUser({ content, display, photos: fresh });
  renderAttach(); renderFilm();
  ask();
}

function renderChips() {
  const box = $('chips');
  box.textContent = '';
  const check = el('label', 'chip chip-cam');
  check.setAttribute('for', 'cam-check');
  check.innerHTML = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h4l1.5-2.5h7L17 8h4v11H3z"/><circle cx="12" cy="13.2" r="3.6"/></svg>';
  check.append('Check my working');
  box.append(check);
  FOLLOWUPS.forEach(f => {
    const b = el('button', 'chip', f.label); b.type = 'button';
    b.addEventListener('click', () => sendReply(f.say, f.rule));
    box.append(b);
  });
}

function syncUI() {
  const send = $('btn-send');
  send.classList.toggle('stop', state.busy);
  send.setAttribute('aria-label', state.busy ? 'Stop' : 'Send');
  $('chips').classList.toggle('off', state.busy);
}

const reply = $('reply');
reply.addEventListener('input', () => grow(reply, 132));
reply.addEventListener('keydown', e => {
  const touch = window.matchMedia && window.matchMedia('(pointer:coarse)').matches;
  if (e.key === 'Enter' && !e.shiftKey && !touch && !e.isComposing) { e.preventDefault(); if (!state.busy) $('btn-send').click(); }
});
$('reply-form').addEventListener('submit', e => {
  e.preventDefault();
  if (state.busy) { if (state.ctl) state.ctl.abort(); return; }
  const text = reply.value;
  if (!text.trim() && !state.replyPhotos.length) return;
  reply.value = ''; reply.style.height = '';
  sendReply(text);
});

/* ================= Markdown and maths ================= */

const PURIFY = {
  ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'b', 'i', 'del', 's', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'blockquote', 'code', 'pre', 'hr', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'a', 'sup', 'sub'],
  ALLOWED_ATTR: ['href', 'start', 'align']
};
const mathCache = new Map();

function texToHtml(tex, display) {
  if (!window.katex) return null;
  const key = (display ? 'D' : 'I') + tex;
  if (!mathCache.has(key)) {
    let out = null;
    try { out = window.katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: 'ignore' }); } catch (e) { out = null; }
    mathCache.set(key, out);
  }
  return mathCache.get(key);
}

/* Claude's text is never markup: Markdown goes through a sanitizer, maths through KaTeX, anything else in as text. */
function renderRich(target, src) {
  const parse = window.marked && (window.marked.parse || (window.marked.marked && window.marked.marked.parse));
  if (!parse || !window.DOMPurify) { target.classList.add('plain'); target.textContent = src; return; }

  const codes = [], maths = [];
  const put = (tex, display) => { maths.push({ tex: tex.trim().replace(/zzDOLLARzz/g, '\\$'), display }); return 'zzMATH' + (maths.length - 1) + 'zz'; };
  let s = src.replace(/```[\s\S]*?(?:```|$)|`[^`\n]+`/g, m => { codes.push(m); return 'zzCODE' + (codes.length - 1) + 'zz'; });
  s = s.replace(/\\\$/g, 'zzDOLLARzz');
  s = s.replace(/\$\$([\s\S]+?)\$\$/g, (m, t) => put(t, true));
  s = s.replace(/\\\[([\s\S]+?)\\\]/g, (m, t) => put(t, true));
  s = s.replace(/\\\(([\s\S]+?)\\\)/g, (m, t) => put(t, false));
  s = s.replace(/\$([^\s$](?:[^$\n]*?[^\s$])?)\$(?!\d)/g, (m, t) => put(t, false));
  s = s.replace(/zzCODE(\d+)zz/g, (m, i) => codes[+i]);

  const box = document.createElement('div');
  try { box.innerHTML = window.DOMPurify.sanitize(parse(s, { gfm: true, breaks: true }), PURIFY); }
  catch (e) { target.classList.add('plain'); target.textContent = src; return; }

  const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  const texts = [];
  while (walker.nextNode()) texts.push(walker.currentNode);
  for (const node of texts) {
    const parts = node.nodeValue.split(/(zzMATH\d+zz|zzDOLLARzz)/);
    if (parts.length === 1) continue;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (!part) continue;
      const m = /^zzMATH(\d+)zz$/.exec(part);
      if (m && maths[+m[1]]) {
        const item = maths[+m[1]];
        const span = el('span', item.display ? 'math-block' : 'math-inline');
        const out = texToHtml(item.tex, item.display);
        if (out) span.innerHTML = out; else { span.classList.add('math-raw'); span.textContent = item.tex; }
        /* keep closing punctuation on the same line as the formula it follows */
        const tail = !item.display && typeof parts[i + 1] === 'string' ? /^[.,;:!?)\]]+/.exec(parts[i + 1]) : null;
        if (tail) {
          const keep = el('span', 'mwrap');
          keep.append(span, tail[0]);
          parts[i + 1] = parts[i + 1].slice(tail[0].length);
          frag.append(keep);
        } else frag.append(span);
      } else frag.append(part === 'zzDOLLARzz' ? '$' : part);
    }
    node.replaceWith(frag);
  }
  box.querySelectorAll('a').forEach(a => {
    if (/^https:\/\//i.test(a.getAttribute('href') || '')) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    else a.replaceWith(...a.childNodes);
  });
  box.querySelectorAll('table').forEach(t => { const w = el('div', 'scroll-x'); t.replaceWith(w); w.append(t); });
  target.classList.remove('plain');
  target.replaceChildren(...box.childNodes);
}

/* ================= Model ================= */

let profileTimer = 0;

function paintModel() {
  const m = currentModel(), e = effortOf(m);
  $('btn-settings').setAttribute('aria-label', 'Model: ' + m.name + ', ' + e + ' effort. Change');
  MODELS.forEach(x => {
    const on = x.id === m.id, xe = effortOf(x);
    $('model-' + x.id).checked = on;
    $('efforts-' + x.id).hidden = !on;
    EFFORTS.forEach(y => { $('effort-' + x.id + '-' + y.id).checked = y.id === xe; });
    $('effort-note-' + x.id).textContent = x.effort[xe];
    const miss = $('miss-' + x.id), stood = state.missed[x.id];
    miss.textContent = stood ? 'Couldn\'t be used last time. ' + stood + ' answered instead.' : '';
    miss.hidden = !stood;
  });
}

function setProfile(change) {
  change(book.profile);
  book.profile.updatedAt = Date.now();
  persistLocal();
  paintModel();
  clearTimeout(profileTimer);
  profileTimer = setTimeout(syncProfile, 600);
}

MODELS.forEach(m => {
  const radio = (name, value, id) => { const i = el('input'); i.type = 'radio'; i.name = name; i.value = value; i.id = id; return i; };

  const pick = el('label', 'model-pick');
  const input = radio('model', m.id, 'model-' + m.id);
  input.addEventListener('change', () => { if (input.checked) setProfile(p => { p.model = m.id; }); });
  const miss = el('small', 'miss'); miss.id = 'miss-' + m.id; miss.hidden = true;
  pick.append(input, el('b', '', m.name), el('small', '', m.use), miss);

  /* the submenu: how long this model thinks, shown under the model in use */
  const sub = el('div', 'efforts'); sub.id = 'efforts-' + m.id; sub.hidden = true;
  sub.setAttribute('role', 'radiogroup'); sub.setAttribute('aria-label', 'Effort for ' + m.name);
  const seg = el('div', 'seg');
  EFFORTS.forEach(e => {
    const opt = el('label', 'seg-opt');
    const r = radio('effort-' + m.id, e.id, 'effort-' + m.id + '-' + e.id);
    r.addEventListener('change', () => { if (r.checked) setProfile(p => { p.effort[m.id] = e.id; }); });
    opt.append(r, el('span', '', e.name));
    seg.append(opt);
  });
  const note = el('p', 'effort-note'); note.id = 'effort-note-' + m.id;
  sub.append(el('span', 'efforts-label', 'Effort'), seg, note);

  const row = el('div', 'model-row');
  row.append(pick, sub);
  $('models').append(row);
});
paintModel();

/* ---- the API key: runtime.js keeps it on this device; it is shown masked and sent only to Claude ---- */
const keys = window.claude && window.claude.key ? window.claude.key : null;

function paintKey() {
  const v = keys ? keys.get() : '';
  $('key-notice').hidden = !keys || !!v;
  $('key-note').textContent = !v ? 'Lemma answers through your own Claude API key, which you create at platform.claude.com. It stays on this device and is sent only to Claude.'
    : keys.looksRight(v) ? 'Saved on this device. Sent only to Claude.'
    : 'That doesn\'t look like a Claude API key. They start with sk-ant-.';
}

function openSettings(toKey) {
  if (keys) $('key').value = keys.get();
  paintKey();
  paintLook();
  $('settings').hidden = false;
  if (toKey) {
    try { $('key').scrollIntoView({ block: 'center' }); } catch (e) { /* older browsers */ }
    $('key').focus();
  }
}

/* ---- appearance: theme.js applies the stored choice before the page is drawn; this is the switch for it ---- */
const looks = window.lemmaTheme || null;
const LOOKS = ['auto', 'light', 'dark'];
function paintLook() {
  $('lookbox').hidden = !looks;
  const now = looks ? looks.get() : 'auto';
  LOOKS.forEach(t => { $('look-' + t).checked = t === now; });
}
LOOKS.forEach(t => { $('look-' + t).addEventListener('change', () => { if (looks && $('look-' + t).checked) looks.set(t); }); });
paintLook();

$('key').addEventListener('input', () => { if (keys) { keys.set($('key').value); paintKey(); } });
$('key').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('key').blur(); } });
/* once the keyboard has slid up, make sure the field is still in view */
$('key').addEventListener('focus', () => { setTimeout(() => { if (document.activeElement === $('key')) { try { $('key').scrollIntoView({ block: 'center' }); } catch (e) { /* older browsers */ } } }, 350); });
$('key-notice').addEventListener('click', () => openSettings(true));
$('btn-settings').addEventListener('click', () => openSettings(false));
paintKey();
$('btn-settings-done').addEventListener('click', () => { $('settings').hidden = true; });
$('settings').addEventListener('click', e => { if (e.target === $('settings')) $('settings').hidden = true; });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { $('settings').hidden = true; closeLightbox(); }
});

renderSlots();

/* If the page was reloaded while an exercise was open, open it again. */
(function reopen() {
  let d = null;
  try { d = JSON.parse(sessionStorage.getItem(OPEN_KEY) || 'null'); } catch (e) { d = null; }
  const rec = d && typeof d === 'object' && typeof d.id === 'string' ? book.library.find(l => l.id === d.id) : null;
  if (rec) openLesson(rec, true);
})();

/* Keep a copy of the app on this device, so that it opens at once and without a connection. The app works without it. */
if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { /* carries on from the network */ }); });
}
})();
