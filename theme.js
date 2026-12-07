/* Lemma's appearance: follow the phone, or stay light or dark whatever the phone does.
   This file is loaded in the head, before anything is drawn, so the stored choice is there from the first frame.
   A copy of the app added to the Home Screen from light.html (the one with the light icon) starts out light. */
(() => {
'use strict';

const KEY = 'lemma.theme';
const PAPER = { light: '#FFFFFF', dark: '#0B0B0C' };
const valid = t => t === 'light' || t === 'dark' || t === 'auto';

const stored = () => {
  try { const t = localStorage.getItem(KEY); return valid(t) ? t : ''; } catch (e) { return ''; }
};
const keep = t => {
  try { localStorage.setItem(KEY, t); } catch (e) { /* holds for this visit only */ }
};

function apply(t) {
  const root = document.documentElement;
  if (t === 'light' || t === 'dark') root.setAttribute('data-theme', t); else root.removeAttribute('data-theme');
  /* The strip the phone draws above the app takes its colour from these tags: one answers for a light phone, one for a dark phone. */
  const tags = document.querySelectorAll('meta[name="theme-color"][data-scheme]');
  for (let i = 0; i < tags.length; i++) {
    const own = tags[i].getAttribute('data-scheme') === 'dark' ? 'dark' : 'light';
    tags[i].setAttribute('content', PAPER[t === 'light' || t === 'dark' ? t : own]);
  }
}

let current = stored();
if (!current) {
  const lightCopy = /(^|\/)light\.html$/.test(location.pathname) || /[?&]theme=light(&|$)/.test(location.search);
  current = lightCopy ? 'light' : 'auto';
  if (lightCopy) keep(current);
}
apply(current);

window.lemmaTheme = {
  get: () => current,
  set: t => {
    current = valid(t) ? t : 'auto';
    keep(current);
    apply(current);
    return current;
  }
};
})();
