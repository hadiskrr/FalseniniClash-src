const Draw = {
  timers: [],
  seen: null,
  init() {
    $('#btn-draw').addEventListener('click', () => Draw.perform(0));
    $('#btn-back').addEventListener('click', () => {
      Draw.stop();
      State.validated = false;
      State.clearTournament();
      Store.save({ show: null });
      App.render();
    });
    $('#btn-draw-next').addEventListener('click', () => Draw.next().run());
    $('#btn-poster').addEventListener('click', () => Poster.download());
  },
  stop() {
    Draw.timers.forEach((id) => { clearTimeout(id); clearInterval(id); });
    Draw.timers = [];
  },
  finish() {
    Draw.stop();
    ui.autoDraw = false;
    Live.write('PUT', 'show', null);
    App.render();
  },
  round() {
    const show = Live.get('show');
    if (show && (show.round === 0 || show.round === 1)) return show.round;
    return Tournament.quartersDone() ? 1 : 0;
  },
  next() {
    if (Draw.round()) return State.pmap ? { label: 'Terminer', run: Draw.finish } : { label: 'Tirer les portraits robots', run: Portraits.redraw };
    if (!State.contexts) return { label: 'Tirer les contextes', run: Draw.extra };
    if (!State.phase) return { label: 'Portraits robots', run: () => { Draw.stop(); Steps.go('portraits'); } };
    return { label: 'Terminer', run: Draw.finish };
  },
  order() {
    const marked = range(Config.playerCount).filter((slot) => Config.apart.includes(nameKey(Prof.name(slot))));
    let order;
    do {
      order = shuffle(range(Config.playerCount));
    } while (marked.length > 1 && range(Config.rounds[0].size).some((m) => marked.filter((slot) => order.indexOf(slot) >> 1 === m).length > 1));
    return order;
  },
  perform(round = Tournament.quartersDone() ? 1 : 0) {
    Draw.stop();
    ui.autoDraw = false;
    if (round) {
      if (!Tournament.quartersDone()) return;
      State.semi = shuffle(Tournament.winners(0));
      State.pmap = null;
      State.results.fill(0, Config.offsets[1]);
    } else {
      State.order = Draw.order();
      State.contexts = null;
      State.phase = null;
      State.clearResults();
    }
    Store.save({ show: { id: newId(), round, step: 'pairs', by: Live.user.name } });
    App.render();
  },
  extra() {
    Draw.stop();
    if (!State.order) return;
    State.contexts = shuffle(range(Config.contexts.length));
    Store.save({ show: { id: newId(), round: 0, step: 'extra', by: Live.user.name } });
    App.render();
  },
  tag(round, m) {
    if (round) return Config.semiTheme;
    return State.contexts ? Config.contexts[State.contexts[m]] : 'Contexte à tirer';
  },
  side(slot, portrait, semi) {
    return h('div', { class: 'duo-side' },
      h('div', { class: 'duo-faces' }, avatar(slot == null ? null : Prof.of(slot), 'av-md'), Portraits.node(portrait) || (semi ? h('span', { class: 'portrait is-empty', 'aria-hidden': 'true', text: '?' }) : null)),
      h('span', { class: 'duo-name', text: slot == null ? '' : Prof.name(slot) }));
  },
  duo(card, a, b, tag, faces = []) {
    card.replaceChildren(h('span', { class: 'duo-tag', text: tag }), Draw.side(a, faces[0], card.classList.contains('is-semi')), h('span', { class: 'duo-vs', text: 'VS' }), Draw.side(b, faces[1], card.classList.contains('is-semi')));
  },
  render(animate) {
    Draw.stop();
    const show = Live.get('show');
    if (!show && Tournament.semiPending() && Live.admin()) {
      Draw.perform(1);
      return;
    }
    const round = Draw.round();
    const boss = Live.controller();
    const list = round ? State.semi : State.order;
    const pairs = Config.rounds[round].size;
    const cards = range(pairs).map(() => h('li', { class: 'duo' + (round ? ' is-semi' : '') }));
    $('#view-draw h1').textContent = round ? (State.pmap || (show && show.step === 'extra') ? 'Tirage des portraits robots' : 'Tirage des demi-finales') : 'Tirage au sort';
    $('#duos').replaceChildren(...cards);
    $('#draw-start').hidden = Boolean(list) || !boss;
    $('#draw-actions').hidden = true;
    const extra = show && show.step === 'extra';
    const done = () => {
      if (round && extra) {
        if (show.by === Live.user.name) Draw.timers.push(setTimeout(Draw.finish, reducedMotion() ? 1500 : Config.semiPauseMs));
        return;
      }
      $('#draw-next-label').textContent = Draw.next().label;
      $('#btn-poster').hidden = Boolean(round) || !State.contexts;
      $('#draw-actions').hidden = !(round ? Live.admin() : boss);
    };
    if (!list) {
      cards.forEach((card) => Draw.duo(card, null, null, Draw.tag(round, 0)));
      return;
    }
    const fill = (card, m) => Draw.duo(card, list[2 * m], list[2 * m + 1], Draw.tag(round, m), round ? [Portraits.of(list[2 * m]), Portraits.of(list[2 * m + 1])] : []);
    if (!animate || reducedMotion()) {
      cards.forEach(fill);
      done();
      return;
    }
    const pool = round ? Tournament.winners(0) : range(Config.playerCount);
    cards.forEach((card, m) => {
      const faces = () => (round && extra ? [Portraits.random(), Portraits.random()] : []);
      const spin = extra
        ? () => Draw.duo(card, list[2 * m], list[2 * m + 1], round ? Config.semiTheme : Config.contexts[randomInt(Config.contexts.length)], faces())
        : () => {
          const [a, b] = shuffle(pool);
          Draw.duo(card, a, b, Draw.tag(round, m), faces());
        };
      spin();
      card.classList.add('is-spinning');
      const interval = setInterval(spin, extra ? 110 : 90);
      Draw.timers.push(interval);
      Draw.timers.push(setTimeout(() => {
        clearInterval(interval);
        fill(card, m);
        card.classList.remove('is-spinning');
        card.classList.add('is-set');
        if (m === pairs - 1) done();
      }, (extra ? 1100 : 900 + round * 400) + m * (extra ? 700 : 650 + round * 300)));
    });
  }
};
