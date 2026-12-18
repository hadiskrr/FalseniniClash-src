const Images = {
  valid: (src) => typeof src === 'string' && src.startsWith('data:image/jpeg;base64,') && src.length < 400000,
  at(path) {
    const src = Live.get(path);
    return Images.valid(src) ? src : null;
  },
  async upload(path, file, width, height, whole) {
    try {
      await Live.write('PUT', path, await Photo.read(file, width, height, whole));
      return true;
    } catch (error) {
      Toast.show('Image illisible. Essayez un fichier JPG ou PNG.', 'error');
      return false;
    }
  }
};

const Portraits = {
  builtIn: {{PORTRAITS}},
  all: () => Object.entries(Portraits.builtIn).concat(Object.entries(Live.get('p') || {}).filter(([id, src]) => /^[a-z0-9]{2,30}$/.test(id) && !Portraits.builtIn[id] && Images.valid(src))),
  of: (slot) => (State.pmap && slot != null && State.pmap[slot] ? Portraits.builtIn[State.pmap[slot]] || Images.at('p/' + State.pmap[slot]) : null),
  random() {
    const list = Portraits.all();
    return list.length ? list[randomInt(list.length)][1] : null;
  },
  node: (src, size = '') => (src ? h('span', { class: ('portrait ' + size).trim(), 'aria-hidden': 'true' }, h('img', { src, alt: '', draggable: 'false' })) : null),
  assign() {
    const ids = shuffle(Portraits.all().map(([id]) => id));
    State.pmap = State.semi && ids.length >= State.semi.length ? Object.fromEntries(State.semi.map((slot, i) => [slot, ids[i]])) : null;
  },
  redraw() {
    if (!State.semi || Portraits.all().length < State.semi.length) {
      Toast.show('Il faut au moins 4 portraits robots : ajoutez-en dans l’étape Portraits.', 'error');
      return;
    }
    Portraits.assign();
    Store.save({ show: { id: newId(), round: 1, step: 'extra', by: Live.user.name } });
    App.render();
  },
  init() {
    $('#btn-portraits-back').addEventListener('click', () => Steps.go(null));
    $('#btn-portraits-done').addEventListener('click', () => Steps.go('pause'));
    $('#btn-portraits-add').addEventListener('click', () => $('#portrait-file').click());
    $('#portrait-file').addEventListener('change', async (event) => {
      const files = Array.from(event.target.files || []);
      event.target.value = '';
      for (const file of files) await Images.upload('p/q' + newId().slice(1), file, Config.portraitSize[0], Config.portraitSize[1], true);
      Portraits.render();
    });
  },
  render() {
    const list = Portraits.all();
    $('#portrait-grid').replaceChildren(...list.map(([id, src], i) => h('li', { class: 'pthumb' },
      h('img', { src, alt: 'Portrait robot ' + (i + 1) }),
      Portraits.builtIn[id] ? null : h('button', {
        type: 'button',
        class: 'pcard-remove',
        'aria-label': 'Supprimer le portrait ' + (i + 1),
        onclick: async () => {
          await Live.write('PUT', 'p/' + id, null);
          Portraits.render();
        }
      }, icon('x', 'i-sm')))));
    $('#portrait-count').replaceChildren(h('strong', { text: String(list.length) }), list.length < 4 ? ' portraits, 4 minimum' : ' portraits');
  }
};

const Accounts = {
  src: (name) => Images.at('u/' + name),
  name: (name) => name.charAt(0).toUpperCase() + name.slice(1),
  avatar: (name, size = '') => avatar({ name: Accounts.name(name), photo: Accounts.src(name) }, size),
  label: (name) => Config.voterLabels[name] || Accounts.name(name),
  async set(name, file) {
    if (await Images.upload('u/' + name, file, Config.photoSize, Config.photoSize)) App.render();
  }
};

const Favicon = {
  src: null,
  base: null,
  set(src) {
    if (src === Favicon.src) return;
    Favicon.src = src;
    const link = $('link[rel="icon"]');
    Favicon.base = Favicon.base || link.href;
    if (!src) {
      link.href = Favicon.base;
      return;
    }
    const image = new Image();
    image.onload = () => {
      if (src !== Favicon.src) return;
      const canvas = h('canvas', { width: 64, height: 64 });
      const ctx = canvas.getContext('2d');
      ctx.beginPath();
      ctx.arc(32, 32, 32, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(image, 0, 0, 64, 64);
      link.href = canvas.toDataURL('image/png');
    };
    image.src = src;
  }
};

const Welcome = {
  timer: 0,
  show() {
    const name = Live.user.name;
    const node = $('#welcome');
    node.replaceChildren(
      h('div', { class: 'welcome-card' },
        Accounts.avatar(name, 'av-xl'),
        h('p', { class: 'welcome-hello', text: 'Bienvenue' }),
        h('p', { class: 'welcome-name', text: Accounts.name(name) })));
    node.hidden = false;
    node.classList.remove('is-out');
    clearTimeout(Welcome.timer);
    Welcome.timer = setTimeout(() => {
      node.classList.add('is-out');
      Welcome.timer = setTimeout(() => { node.hidden = true; }, 500);
    }, reducedMotion() ? 600 : Config.welcomeMs);
  }
};
