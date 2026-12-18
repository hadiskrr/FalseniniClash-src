const ProfileForm = {
  id: null,
  photo: null,
  done: null,
  init() {
    $('#pf-photo').addEventListener('click', () => $('#pf-file').click());
    $('#pf-file').addEventListener('change', ProfileForm.chosen);
    $('#form-profile').addEventListener('submit', ProfileForm.submit);
    $('#pf-cancel').addEventListener('click', () => $('#dlg-profile').close());
    $('#pf-delete').addEventListener('click', ProfileForm.remove);
    $('#pf-name').addEventListener('input', () => {
      flagField('#field-pf-name', false);
      if (!ProfileForm.photo) ProfileForm.preview();
    });
  },
  open(id, done) {
    const profile = id ? Prof.byId(id) : null;
    ProfileForm.id = profile ? profile.id : null;
    ProfileForm.photo = profile ? profile.photo : null;
    ProfileForm.done = done || null;
    $('#profile-title').textContent = profile ? 'Modifier le profil' : 'Nouveau profil';
    $('#pf-name').value = profile ? profile.name : '';
    $('#pf-delete').hidden = !profile;
    flagField('#field-pf-name', false);
    ProfileForm.preview();
    $('#dlg-profile').showModal();
    $('#pf-name').focus();
  },
  preview() {
    const name = cleanName($('#pf-name').value);
    const node = avatar({ name: name || '?', photo: ProfileForm.photo }, 'av-lg');
    node.classList.remove('is-blank');
    $('#pf-photo').replaceChildren(node, h('span', { class: 'pform-badge' }, icon('image', 'i-sm')));
  },
  async chosen(event) {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    if (!file) return;
    try {
      ProfileForm.photo = await Photo.read(file);
      ProfileForm.preview();
    } catch (error) {
      Toast.show('Image illisible. Essayez un fichier JPG ou PNG.', 'error');
    }
  },
  submit(event) {
    event.preventDefault();
    const name = cleanName($('#pf-name').value);
    const clash = State.profiles.some((profile) => profile.id !== ProfileForm.id && nameKey(profile.name) === nameKey(name));
    if (!name || clash) {
      flagField('#field-pf-name', true, name ? 'Pseudo déjà pris.' : 'Pseudo requis.');
      $('#pf-name').focus();
      return;
    }
    let id = ProfileForm.id;
    if (id) {
      const profile = Prof.byId(id);
      profile.name = name;
      profile.photo = ProfileForm.photo;
    } else {
      id = newId();
      State.profiles.push({ id, name, photo: ProfileForm.photo });
    }
    Store.save();
    $('#dlg-profile').close();
    if (ProfileForm.done) ProfileForm.done(id);
    App.render();
  },
  async remove() {
    const id = ProfileForm.id;
    const used = State.slots.includes(id);
    const message = used && State.order
      ? 'Ce profil joue dans le tournoi en cours. Le supprimer efface le tirage et les résultats.'
      : 'Supprimer ce profil ?';
    if (!await Dialogs.confirm(message, 'Supprimer')) return;
    State.profiles = State.profiles.filter((profile) => profile.id !== id);
    if (used) {
      State.slots = State.slots.map((slotId) => (slotId === id ? '' : slotId));
      State.validated = false;
      State.clearTournament();
    }
    Store.save();
    $('#dlg-profile').close();
    if (ProfileForm.done) ProfileForm.done(null);
    App.render();
  }
};

const Picker = {
  slot: null,
  init() {
    $('#btn-profile-new').addEventListener('click', () => ProfileForm.open(null, Picker.created));
    $('#btn-profiles-export').addEventListener('click', Picker.save);
    $('#btn-profiles-import').addEventListener('click', () => $('#profiles-file').click());
    $('#profiles-file').addEventListener('change', Picker.load);
  },
  save() {
    if (!State.profiles.length) {
      Toast.show('Aucun profil à enregistrer.', 'error');
      return;
    }
    download('FalseniniClash-profils.json', JSON.stringify({ app: 'FalseniniClash', profils: State.profiles }), 'application/json');
    Toast.show('Profils enregistrés.');
  },
  async load(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    let list;
    try {
      list = JSON.parse(await file.text()).profils;
    } catch (error) {
      list = null;
    }
    const valid = Array.isArray(list) ? list.filter(validProfile) : [];
    if (!valid.length) {
      Toast.show('Fichier de profils illisible.', 'error');
      return;
    }
    valid.forEach((item) => {
      const name = cleanName(item.name);
      const known = State.profiles.find((profile) => profile.id === item.id || nameKey(profile.name) === nameKey(name));
      if (known) Object.assign(known, { name, photo: item.photo || null });
      else State.profiles.push({ id: item.id, name, photo: item.photo || null });
    });
    Store.save();
    Picker.render();
    Players.render();
    Toast.show(valid.length + ' profil(s) chargé(s).');
  },
  open(slot) {
    Picker.slot = slot;
    Picker.render();
    $('#dlg-profiles').showModal();
  },
  refresh() {
    Picker.render();
  },
  created(id) {
    if (id && Picker.slot != null) {
      Players.assign(Picker.slot, id);
      $('#dlg-profiles').close();
    } else {
      Picker.render();
    }
  },
  render() {
    const picking = Picker.slot != null;
    $('#profiles-title').textContent = picking ? 'Participant ' + (Picker.slot + 1) : 'Profils';
    const list = State.profiles.filter((profile) => !picking || !State.slots.includes(profile.id) || State.slots[Picker.slot] === profile.id);
    $('#plist').replaceChildren(...(list.length
      ? list.map((profile) => h('li', { class: 'prow' },
        h('button', {
          type: 'button',
          class: 'prow-main',
          onclick: () => {
            if (picking) {
              Players.assign(Picker.slot, profile.id);
              $('#dlg-profiles').close();
            } else {
              ProfileForm.open(profile.id, Picker.refresh);
            }
          }
        }, avatar(profile, 'av-sm'), h('span', { text: profile.name })),
        picking ? h('button', {
          type: 'button',
          class: 'btn-icon',
          'aria-label': 'Modifier ' + profile.name,
          onclick: () => ProfileForm.open(profile.id, Picker.refresh)
        }, icon('pencil', 'i-sm')) : null))
      : [h('li', { class: 'plist-empty', text: 'Aucun profil.' })]));
  }
};

const Players = {
  init() {
    $('#btn-players-save').addEventListener('click', Players.submit);
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' || event.shiftKey || !(event.ctrlKey || event.metaKey)) return;
      if ($('#view-players').hidden || document.querySelector('dialog[open]')) return;
      event.preventDefault();
      Players.force();
    });
  },
  force() {
    const free = State.profiles.filter((profile) => !State.slots.includes(profile.id));
    let n = 1;
    range(Config.playerCount).forEach((i) => {
      if (State.slots[i]) return;
      let profile = free.shift();
      if (!profile) {
        while (State.profiles.some((p) => nameKey(p.name) === nameKey('Joueur ' + n))) n++;
        profile = { id: newId(), name: 'Joueur ' + n, photo: null };
        State.profiles.push(profile);
      }
      State.slots[i] = profile.id;
    });
    Players.submit();
  },
  assign(slot, id) {
    State.slots[slot] = id;
    Store.save();
    Players.render();
  },
  unassign(slot) {
    State.slots[slot] = '';
    Store.save();
    Players.render();
  },
  render() {
    $('#slots').replaceChildren(...range(Config.playerCount).map((i) => {
      const profile = Prof.byId(State.slots[i]);
      return h('li', { class: 'tile' },
        h('button', {
          type: 'button',
          class: 'tile-main',
          'aria-label': profile ? profile.name + ' : changer' : 'Choisir le participant ' + (i + 1),
          onclick: () => Picker.open(i)
        }, avatar(profile, 'av-lg'), h('span', { class: 'tile-name', text: profile ? profile.name : '' })),
        h('span', { class: 'tile-n', text: String(i + 1) }),
        profile ? h('span', { class: 'tile-tools' },
          h('button', {
            type: 'button',
            class: 'tile-tool',
            'aria-label': 'Modifier ' + profile.name,
            onclick: () => ProfileForm.open(profile.id, () => Players.render())
          }, icon('pencil', 'i-sm')),
          h('button', {
            type: 'button',
            class: 'tile-tool',
            'aria-label': 'Retirer ' + profile.name,
            onclick: () => Players.unassign(i)
          }, icon('x', 'i-sm'))) : null);
    }));
    const filled = State.slots.filter(Boolean).length;
    $('#players-count').replaceChildren(h('strong', { text: String(filled) }), ' / ' + Config.playerCount);
    $('#btn-players-save').disabled = filled < Config.playerCount;
  },
  submit() {
    if (State.slots.some((id) => !id)) return;
    State.validated = true;
    Store.save();
    App.render();
  }
};
