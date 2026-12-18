const Panel = {
  stack: [],
  account: null,
  steps: [
    { phase: 'players', label: 'Participants' },
    { phase: null, label: 'Tirage' },
    { phase: 'portraits', label: 'Portraits' },
    { phase: 'pause', label: 'Écran d’attente' },
    { phase: 'live', label: 'Tournoi' }
  ],
  init() {
    $('#btn-panel').addEventListener('click', Panel.open);
    $('#account-file').addEventListener('change', (event) => {
      const file = event.target.files[0];
      event.target.value = '';
      if (file && Panel.account) Accounts.set(Panel.account, file).then(Panel.render);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' || !event.shiftKey || !(event.ctrlKey || event.metaKey)) return;
      if (!Live.controller() || $('dialog[open]')) return;
      event.preventDefault();
      Clash.demo();
    });
  },
  open() {
    Panel.render();
    $('#dlg-panel').showModal();
  },
  run(action) {
    $('#dlg-panel').close();
    action();
  },
  remember() {
    const snapshot = JSON.stringify(Live.db.s || {});
    if (Panel.stack[Panel.stack.length - 1] !== snapshot) Panel.stack.push(snapshot);
    if (Panel.stack.length > Config.historyMax) Panel.stack.shift();
  },
  back() {
    const snapshot = Panel.stack.pop();
    if (!snapshot) return;
    if (ui.clash) Clash.hide();
    Draw.stop();
    ui.autoDraw = false;
    ui.review = false;
    Live.write('PATCH', '', { s: JSON.parse(snapshot), show: null, clash: null });
    Store.apply();
    App.render();
    Panel.render();
    Toast.show('Retour à l’état précédent.');
  },
  current() {
    if (!State.validated) return 'players';
    if (!State.order || !State.contexts) return null;
    return State.phase;
  },
  reachable(phase) {
    if (phase === 'players') return true;
    if (phase === null) return State.validated;
    return Boolean(State.order && State.contexts);
  },
  async goto(phase) {
    if (phase === 'players') {
      $('#dlg-panel').close();
      if (State.order && !await Dialogs.confirm('Revenir aux participants efface le tirage et les résultats.', 'Participants')) return;
      if (ui.clash) Clash.hide();
      State.validated = false;
      State.clearTournament();
      Store.save({ show: null, clash: null });
      App.render();
      return;
    }
    Panel.run(() => Steps.go(phase));
  },
  async reset(all) {
    $('#dlg-panel').close();
    const text = all
      ? ['Tout réinitialiser retire les participants, le tirage et les résultats. Les profils, photos et portraits restent.', 'Réinitialiser']
      : ['Redémarrer le tournoi efface le tirage et les résultats. Les participants restent.', 'Redémarrer'];
    if (!await Dialogs.confirm(...text)) return;
    if (ui.clash) Clash.hide();
    Draw.stop();
    if (all) State.clearSlots(); else State.clearTournament();
    ui.autoDraw = false;
    ui.review = false;
    Store.save({ show: null, clash: null });
    App.render();
  },
  async redraw() {
    $('#dlg-panel').close();
    if (State.results.some(Boolean) && !await Dialogs.confirm('Refaire le tirage efface les résultats déjà joués.', 'Refaire')) return;
    Draw.perform(0);
  },
  button(label, action, options = {}) {
    return h('button', {
      type: 'button',
      class: 'btn' + (options.danger ? ' btn-danger' : ''),
      disabled: options.off ? true : null,
      onclick: action
    }, options.icon ? icon(options.icon, 'i-sm') : null, label);
  },
  group(title, hint, ...content) {
    return h('section', { class: 'pgroup' }, h('h3', { text: title }), hint ? h('p', { class: 'pnote', text: hint }) : null, ...content);
  },
  render() {
    if (!Live.controller()) return;
    const now = Panel.current();
    const at = Panel.steps.findIndex((step) => step.phase === now);
    const steps = h('ol', { class: 'psteps' }, Panel.steps.map((step, i) => h('li', {},
      h('button', {
        type: 'button',
        class: 'pstep' + (i === at ? ' is-current' : i < at ? ' is-done' : ''),
        disabled: Panel.reachable(step.phase) ? null : true,
        'aria-current': step.phase === now ? 'step' : null,
        onclick: () => Panel.goto(step.phase)
      }, h('span', { class: 'pstep-n', text: String(i + 1) }), step.label))));
    const accounts = h('ul', { class: 'paccounts' }, Config.jury.map((name) => h('li', {},
      h('button', {
        type: 'button',
        class: 'paccount',
        'aria-label': 'Changer la photo de ' + Accounts.label(name),
        onclick: () => {
          Panel.account = name;
          $('#account-file').click();
        }
      }, Accounts.avatar(name, 'av-md'), h('span', { text: name.charAt(0).toUpperCase() + name.slice(1) })))));
    $('#panel-body').replaceChildren(
      Panel.group('Étapes', '', steps),
      h('div', { class: 'pcols' },
        Panel.group('Tirages', '',
          h('div', { class: 'pbtns' },
            Panel.button('Refaire le tirage des participants', Panel.redraw, { icon: 'shuffle', off: !State.validated }),
            Panel.button('Refaire les contextes', () => Panel.run(Draw.extra), { icon: 'shuffle', off: !State.order }),
            Panel.button('Refaire les demi-finales', () => Panel.run(() => Draw.perform(1)), { icon: 'shuffle', off: !Tournament.quartersDone() }),
            Panel.button('Refaire le tirage des portraits', () => Panel.run(Portraits.redraw), { icon: 'shuffle', off: !State.semi || Portraits.all().length < 4 }),
            Panel.button('Télécharger l’affiche', () => Panel.run(Poster.download), { icon: 'download', off: !State.contexts }))),
        Panel.group('Pendant le live', '',
          h('div', { class: 'pbtns' },
            Panel.button('Revenir en arrière', Panel.back, { icon: 'undo', off: !Panel.stack.length }),
            Panel.button('Fermer le clash en cours', () => Panel.run(Clash.stop), { icon: 'x', off: !Live.get('clash') }),
            Panel.button('Lancer une démo', () => Panel.run(Clash.demo), { icon: 'video' })),
          h('p', { class: 'pnote', text: 'Démo : Ctrl + Maj + Entrée' })),
        Panel.group('Comptes et profils', 'Photos affichées à la connexion et sur les votes.', accounts,
          h('div', { class: 'pbtns' },
            Panel.button('Profils et photos', () => Panel.run(() => Picker.open(null)), { icon: 'user' }),
            Panel.button('Portraits robots', () => Panel.goto('portraits'), { icon: 'image', off: !Panel.reachable('portraits') }))),
        Object.assign(Panel.group('Réinitialiser', 'Les profils, portraits et photos sont gardés.',
          h('div', { class: 'pbtns' },
            Panel.button('Redémarrer le tournoi', () => Panel.reset(false), { off: !State.order }),
            Panel.button('Tout réinitialiser', () => Panel.reset(true), { danger: true }))), { className: 'pgroup is-danger' })));
  }
};
