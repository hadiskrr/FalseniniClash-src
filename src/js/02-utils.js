const SVG_NS = 'http://www.w3.org/2000/svg';
const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
const range = (n) => Array.from({ length: n }, (_, i) => i);
const zeros = () => Array(Config.matchCount).fill(0);
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function h(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  kids.flat().forEach((kid) => kid != null && node.append(kid));
  return node;
}

function icon(name, size = '') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', ('i ' + size).trim());
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', '#i-' + name);
  svg.append(use);
  return svg;
}

function randomInt(n) {
  if (window.crypto && crypto.getRandomValues) {
    const buffer = new Uint32Array(1);
    const limit = Math.floor(4294967296 / n) * n;
    do { crypto.getRandomValues(buffer); } while (buffer[0] >= limit);
    return buffer[0] % n;
  }
  return Math.floor(Math.random() * n);
}

function shuffle(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const cleanName = (text) => String(text).replace(/[|\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, Config.nameMax);
const nameKey = (text) => cleanName(text).toLocaleLowerCase('fr');
const newId = () => 'p' + Date.now().toString(36) + randomInt(1296).toString(36);

function flagField(fieldId, on, message) {
  const field = $(fieldId);
  const input = $('input', field);
  const error = $('.field-error', field);
  field.classList.toggle('has-error', on);
  if (on) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
  if (message) error.textContent = message;
  if (on) error.setAttribute('role', 'alert'); else error.removeAttribute('role');
}
