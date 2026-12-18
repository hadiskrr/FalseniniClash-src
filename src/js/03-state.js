const State = {
  profiles: [],
  slots: Array(Config.playerCount).fill(''),
  validated: false,
  order: null,
  contexts: null,
  semi: null,
  phase: null,
  pmap: null,
  results: zeros(),
  reset() {
    this.profiles = [];
    this.slots = Array(Config.playerCount).fill('');
    this.validated = false;
    this.order = null;
    this.contexts = null;
    this.semi = null;
    this.pmap = null;
    this.phase = null;
    this.results = zeros();
  },
  clearResults() {
    this.results = zeros();
    this.semi = null;
    this.pmap = null;
  },
  clearTournament() {
    this.order = null;
    this.phase = null;
    this.contexts = null;
    this.clearResults();
  },
  clearSlots() {
    this.slots = Array(Config.playerCount).fill('');
    this.validated = false;
    this.clearTournament();
  }
};

const download = (filename, text, type) => {
  const link = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: filename });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

const Prof = {
  byId: (id) => State.profiles.find((profile) => profile.id === id) || null,
  of: (slot) => Prof.byId(State.slots[slot]),
  name: (slot) => {
    const profile = Prof.of(slot);
    return profile ? profile.name : '';
  }
};

const TONES = ['#3a3f47', '#47403a', '#39463f', '#46393f', '#3f3947', '#43443a', '#374446', '#47393a'];

function svgNode(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}

function initials(name) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = Array.from(words[0] || '?')[0];
  const second = words.length > 1 ? Array.from(words[1])[0] : '';
  return (first + second).toUpperCase();
}

function defaultFace(name) {
  let seed = 7;
  for (const char of name.toLowerCase()) seed = (seed * 31 + char.codePointAt(0)) >>> 0;
  const letters = initials(name);
  const svg = svgNode('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' });
  svg.append(svgNode('rect', { width: 100, height: 100, fill: TONES[seed % TONES.length] }));
  [['34,0 52,0 26,100 8,100', 0.1], ['62,0 70,0 44,100 36,100', 0.07], ['84,0 90,0 64,100 58,100', 0.05]].forEach(([points, opacity]) => {
    svg.append(svgNode('polygon', { points, fill: '#ffffff', 'fill-opacity': opacity }));
  });
  svg.append(svgNode('polygon', { points: '0,88 100,88 100,100 0,100', fill: '#ffffff', 'fill-opacity': 0.18 }));
  const text = svgNode('text', {
    x: letters.length > 1 ? 60 : 58.8,
    y: 46,
    'text-anchor': 'middle',
    'dominant-baseline': 'central',
    'font-size': letters.length > 1 ? 38 : 48,
    'font-weight': 900,
    fill: '#f4f4f4',
    transform: 'skewX(-10)'
  });
  text.textContent = letters;
  svg.append(text);
  return svg;
}

function avatar(profile, size = '') {
  const node = h('span', { class: ('avatar ' + size + (profile ? '' : ' is-blank')).trim(), 'aria-hidden': 'true' });
  if (profile && profile.photo) node.append(h('img', { src: profile.photo, alt: '', draggable: 'false' }));
  else if (profile) node.append(defaultFace(profile.name));
  return node;
}

function validProfile(profile) {
  return Boolean(profile) && typeof profile.id === 'string' && /^p[a-z0-9]{2,24}$/.test(profile.id)
    && typeof profile.name === 'string' && cleanName(profile.name) !== ''
    && (profile.photo == null || (typeof profile.photo === 'string' && profile.photo.startsWith('data:image/jpeg;base64,')));
}

const STORAGE_REGISTRY = [
  {
    key: 'fc_profils',
    get: () => (State.profiles.length ? JSON.stringify(State.profiles) : null),
    set: (value) => {
      try {
        const list = JSON.parse(value);
        if (!Array.isArray(list)) return;
        const seen = new Set();
        State.profiles = list.filter(validProfile).map((profile) => ({ id: profile.id, name: cleanName(profile.name), photo: profile.photo || null }))
          .filter((profile) => !seen.has(profile.id) && seen.add(profile.id));
      } catch (error) {
        State.profiles = [];
      }
    }
  },
  {
    key: 'fc_participants',
    get: () => (State.slots.some(Boolean) ? (State.validated ? '1' : '0') + State.slots.join(',') : null),
    set: (value) => {
      const ids = value.slice(1).split(',');
      while (ids.length < Config.playerCount) ids.push('');
      State.slots = ids.slice(0, Config.playerCount);
      State.validated = value[0] === '1';
    }
  },
  {
    key: 'fc_tirage',
    get: () => (State.order ? State.order.join(',') : null),
    set: (value) => {
      const order = value.split(',').map(Number);
      const valid = order.length === Config.playerCount && order.slice().sort((a, b) => a - b).every((n, i) => n === i);
      if (valid) State.order = order;
    }
  },
  {
    key: 'fc_contextes',
    get: () => (State.order && State.contexts ? State.contexts.join(',') : null),
    set: (value) => {
      const list = value.split(',').map(Number);
      const valid = list.length === Config.contexts.length && list.slice().sort((x, y) => x - y).every((n, i) => n === i);
      if (valid) State.contexts = list;
    }
  },
  {
    key: 'fc_demies',
    get: () => (State.semi ? State.semi.join(',') : null),
    set: (value) => {
      const semi = value.split(',').map(Number);
      if (semi.length === 4 && semi.every((n) => Number.isInteger(n) && n >= 0 && n < Config.playerCount)) State.semi = semi;
    }
  },
  {
    key: 'fc_phase',
    get: () => (State.order ? State.phase : null),
    set: (value) => { if (Config.phases.includes(value)) State.phase = value; }
  },
  {
    key: 'fc_portraits',
    get: () => (State.semi && State.pmap ? Object.entries(State.pmap).map(([slot, id]) => slot + ':' + id).join(',') : null),
    set: (value) => {
      const pairs = value.split(',').map((pair) => pair.split(':')).filter(([slot, id]) => /^[0-7]$/.test(slot) && /^[a-z0-9]{2,30}$/.test(id || ''));
      if (pairs.length) State.pmap = Object.fromEntries(pairs);
    }
  },
  {
    key: 'fc_resultats',
    get: () => (State.order ? State.results.join('') : null),
    set: (value) => { if (new RegExp('^[012]{' + Config.matchCount + '}$').test(value)) State.results = Array.from(value, Number); }
  }
];

const Store = {
  apply() {
    State.reset();
    STORAGE_REGISTRY.forEach((entry) => {
      const value = Live.get('s/' + entry.key);
      if (typeof value === 'string' && value) entry.set(value);
    });
    Store.normalize();
  },
  normalize() {
    const known = new Set(State.profiles.map((profile) => profile.id));
    const used = new Set();
    State.slots = State.slots.map((id) => {
      if (!id || !known.has(id) || used.has(id)) return '';
      used.add(id);
      return id;
    });
    if (!State.validated || State.slots.some((id) => !id)) {
      State.validated = false;
      State.clearTournament();
      return;
    }
    if (!State.order || !State.contexts) State.phase = null;
    if (!State.order) {
      State.contexts = null;
      State.clearResults();
      return;
    }
    const sameSet = (a, b) => a.slice().sort().join() === b.slice().sort().join();
    if (State.semi && !(Tournament.quartersDone() && sameSet(State.semi, Tournament.winners(0)))) State.semi = null;
    if (State.pmap) {
      const ids = State.semi ? State.semi.map((slot) => State.pmap[slot]) : [];
      const known = new Set(Portraits.all().map(([id]) => id));
      if (!ids.length || !ids.every((id) => known.has(id)) || new Set(ids).size !== ids.length) State.pmap = null;
    }
    if (!State.semi && State.results.slice(Config.offsets[1]).some(Boolean)) {
      State.clearResults();
      return;
    }
    const coherent = range(Config.rounds.length).every((r) => range(Config.rounds[r].size).every((m) => !State.results[Tournament.id(r, m)] || Tournament.match(r, m).ready));
    if (!coherent) State.clearResults();
  },
  save(extra = {}) {
    if (!Live.admin()) return;
    Panel.remember();
    const s = {};
    STORAGE_REGISTRY.forEach((entry) => {
      const value = entry.get();
      if (value != null && value !== '') s[entry.key] = value;
    });
    Live.write('PATCH', '', Object.assign({ s }, extra));
  }
};
