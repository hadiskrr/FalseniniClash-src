const Live = {
  user: null,
  ready: false,
  token: '',
  db: {},
  sig: '',
  source: null,
  renewTimer: 0,
  applyTimer: 0,
  lastWrite: 0,
  offline: false,
  identity: () => 'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + Config.firebase.apiKey,
  refresh: () => 'https://securetoken.googleapis.com/v1/token?key=' + Config.firebase.apiKey,
  url: (path) => Config.firebase.databaseURL + '/' + path + '.json?auth=' + Live.token,
  signature() {
    const sizes = (node) => Object.entries(node || {}).map(([key, value]) => key + ':' + String(value).length).sort().join();
    return JSON.stringify([Live.db.s || {}, Live.db.show || null, sizes(Live.db.p), sizes(Live.db.u)]);
  },
  controller: () => Boolean(Live.user) && Live.user.name === Config.controller,
  admin: () => Boolean(Live.user) && Config.admins.includes(Live.user.name),
  parts: (path) => path.split('/').filter(Boolean),
  get: (path) => Live.parts(path).reduce((node, key) => (node && typeof node === 'object' ? node[key] : undefined), Live.db),
  set(path, data) {
    const keys = Live.parts(path);
    if (!keys.length) {
      Live.db = data || {};
      return;
    }
    let node = Live.db;
    keys.slice(0, -1).forEach((key) => {
      if (node[key] === null || typeof node[key] !== 'object') node[key] = {};
      node = node[key];
    });
    const last = keys[keys.length - 1];
    if (data === null) delete node[last]; else node[last] = data;
  },
  merge(path, data) {
    Object.entries(data).forEach(([key, value]) => Live.set(path.replace(/\/$/, '') + '/' + key, value));
  },
  async login(name, password) {
    const email = name.trim().toLowerCase() + Config.domain;
    const response = await fetch(Live.identity(), { method: 'POST', body: JSON.stringify({ email, password, returnSecureToken: true }) });
    const data = await response.json();
    if (!response.ok) throw new Error((data.error && data.error.message) || 'ERREUR');
    ui.welcome = true;
    Live.open(email.slice(0, -Config.domain.length), data.idToken, data.refreshToken, Number(data.expiresIn));
  },
  async resume() {
    let saved = null;
    try { saved = JSON.parse(window.sessionStorage.getItem('fc_session')); } catch (error) { saved = null; }
    if (!saved || !saved.name || !saved.refresh) return;
    Live.user = { name: saved.name, refresh: saved.refresh };
    await Live.renew(true);
  },
  async renew(first) {
    clearTimeout(Live.renewTimer);
    try {
      const response = await fetch(Live.refresh(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(Live.user.refresh)
      });
      const data = await response.json();
      if (!response.ok) throw new Error('REFRESH');
      Live.open(Live.user.name, data.id_token, data.refresh_token, Number(data.expires_in));
    } catch (error) {
      Live.logout(first ? '' : 'Session expirée, reconnectez-vous.');
    }
  },
  open(name, token, refresh, seconds) {
    if (!Config.jury.includes(name)) {
      Live.logout('Ce compte n’a pas accès au tournoi.');
      return;
    }
    Live.user = { name, refresh };
    Live.token = token;
    try { window.sessionStorage.setItem('fc_session', JSON.stringify({ name, refresh })); } catch (error) { return; }
    clearTimeout(Live.renewTimer);
    Live.renewTimer = setTimeout(() => Live.renew(false), Math.max(60, seconds - 300) * 1000);
    Live.connect();
    App.render();
  },
  connect() {
    if (Live.source) Live.source.close();
    const source = new EventSource(Live.url(''));
    Live.source = source;
    source.addEventListener('open', () => {
      if (Live.offline) Toast.show('Connexion rétablie.');
      Live.offline = false;
    });
    source.addEventListener('error', () => {
      if (!Live.offline) Toast.show('Connexion perdue, reconnexion…', 'error');
      Live.offline = true;
    });
    source.addEventListener('put', (event) => Live.receive('set', event));
    source.addEventListener('patch', (event) => Live.receive('merge', event));
    source.addEventListener('auth_revoked', () => Live.renew(false));
    source.addEventListener('cancel', () => Live.logout('Accès refusé.'));
  },
  receive(kind, event) {
    let message;
    try { message = JSON.parse(event.data); } catch (error) { return; }
    Live[kind](message.path, message.data);
    Live.changed();
  },
  changed() {
    clearTimeout(Live.applyTimer);
    const wait = Live.lastWrite + 600 - Date.now();
    if (wait > 0) Live.applyTimer = setTimeout(Live.changed, wait);
    else Live.sync();
  },
  sync() {
    const first = !Live.ready;
    const sig = Live.signature();
    Live.ready = true;
    if (first && Live.admin()) ui.autoDraw = true;
    if (first && ui.welcome) {
      ui.welcome = false;
      Welcome.show();
    }
    if (first || sig !== Live.sig) {
      Live.sig = sig;
      Store.apply();
      App.render();
    }
    Clash.sync();
  },
  async write(method, path, value) {
    Live.lastWrite = Date.now();
    if (method === 'PUT') Live.set(path, value); else Live.merge(path, value);
    Live.sig = Live.signature();
    const send = () => fetch(Live.url(path), { method, body: JSON.stringify(value) });
    try {
      let response = await send();
      if (response.status === 401) {
        await Live.renew(false);
        response = await send();
      }
      if (!response.ok) throw new Error(String(response.status));
    } catch (error) {
      Toast.show('Modification refusée ou perdue, rechargement.', 'error');
      Live.connect();
    }
  },
  logout(message) {
    clearTimeout(Live.renewTimer);
    clearTimeout(Live.applyTimer);
    if (Live.source) Live.source.close();
    Live.source = null;
    Live.user = null;
    Live.ready = false;
    Live.db = {};
    Live.sig = '';
    Live.token = '';
    try { window.sessionStorage.removeItem('fc_session'); } catch (error) { return; }
    State.reset();
    Panel.stack = [];
    $('#welcome').hidden = true;
    Clash.hide();
    ui.review = false;
    ui.autoDraw = false;
    Draw.seen = null;
    App.render();
    if (message) Toast.show(message, 'error');
  }
};
