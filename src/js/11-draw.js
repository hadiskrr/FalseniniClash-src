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
    $('#btn-video-draw').addEventListener('click', () => Poster.video('pairs'));
    $('#btn-video-ctx').addEventListener('click', () => Poster.video('contexts'));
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
  side(slot) {
    return h('div', { class: 'duo-side' },
      h('div', { class: 'duo-faces' }, avatar(slot == null ? null : Prof.of(slot), 'av-md')),
      h('span', { class: 'duo-name', text: slot == null ? '' : Prof.name(slot) }));
  },
  duo(card, a, b, tag) {
    card.replaceChildren(h('span', { class: 'duo-tag', text: tag }), Draw.side(a), h('span', { class: 'duo-vs', text: 'VS' }), Draw.side(b));
  },
  slot(node, slot, src) {
    node.replaceChildren(
      h('div', { class: 'pframe' }, src ? h('img', { src, alt: '' }) : h('span', { class: 'pframe-q', 'aria-hidden': 'true', text: '?' })),
      h('div', { class: 'pslot-name' }, avatar(slot == null ? null : Prof.of(slot), 'av-sm'), h('span', { text: slot == null ? '' : Prof.name(slot) })));
  },
  semi(show, animate, done) {
    const list = State.semi;
    const extra = show && show.step === 'extra';
    const slots = range(4).map(() => h('div', { class: 'pslot' }));
    $('#duos').replaceChildren(...range(2).map((m) => h('li', { class: 'pduel' },
      h('span', { class: 'duo-tag', text: 'Demi-finale ' + (m + 1) }), slots[2 * m], h('span', { class: 'duo-vs', text: 'VS' }), slots[2 * m + 1])));
    const land = (i) => {
      Draw.slot(slots[i], list ? list[i] : null, list ? Portraits.of(list[i]) : null);
      slots[i].classList.remove('is-spinning');
      slots[i].classList.add('is-set');
    };
    if (!list || !animate || reducedMotion()) {
      slots.forEach((node, i) => Draw.slot(node, list ? list[i] : null, list ? Portraits.of(list[i]) : null));
      if (list) Draw.timers.push(setTimeout(done, animate && extra ? 6300 : 0));
      return;
    }
    const pool = Tournament.winners(0);
    slots.forEach((node, i) => {
      Draw.slot(node, extra ? list[i] : null, null);
      const begin = extra ? 500 + i * 1500 : 0;
      const end = extra ? begin + 1300 : 900 + i * 350;
      const spin = () => Draw.slot(node, extra ? list[i] : pool[randomInt(pool.length)], extra ? Portraits.random() : null);
      Draw.timers.push(setTimeout(() => {
        node.classList.add('is-spinning');
        spin();
        const interval = setInterval(spin, extra ? 120 : 90);
        Draw.timers.push(interval);
        Draw.timers.push(setTimeout(() => {
          clearInterval(interval);
          land(i);
          if (i === 3) done();
        }, end - begin));
      }, begin));
    });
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
    const cards = range(pairs).map(() => h('li', { class: 'duo' }));
    const extra = show && show.step === 'extra';
    $('#view-draw h1').textContent = round ? (State.pmap || extra ? 'Tirage des portraits robots' : 'Tirage des demi-finales') : 'Tirage au sort';
    $('#view-draw').style.setProperty('--w', round ? '96rem' : '62rem');
    $('#duos').classList.toggle('is-portraits', Boolean(round));
    $('#duos').replaceChildren(...cards);
    $('#draw-start').hidden = Boolean(list) || !boss;
    $('#draw-actions').hidden = true;
    const done = () => {
      if (round && extra) {
        if (show.by === Live.user.name) Draw.timers.push(setTimeout(Draw.finish, Config.semiPauseMs));
        return;
      }
      $('#draw-next-label').textContent = Draw.next().label;
      $('#draw-files').hidden = Boolean(round);
      $('#btn-video-ctx').hidden = !State.contexts;
      $('#draw-actions').hidden = !(round ? Live.admin() : boss);
    };
    if (round) {
      Draw.semi(show, animate, done);
      return;
    }
    if (!list) {
      cards.forEach((card) => Draw.duo(card, null, null, Draw.tag(round, 0)));
      return;
    }
    const fill = (card, m) => Draw.duo(card, list[2 * m], list[2 * m + 1], Draw.tag(round, m));
    if (!animate || reducedMotion()) {
      cards.forEach(fill);
      done();
      return;
    }
    const pool = range(Config.playerCount);
    cards.forEach((card, m) => {
      const spin = extra
        ? () => Draw.duo(card, list[2 * m], list[2 * m + 1], Config.contexts[randomInt(Config.contexts.length)])
        : () => {
          const [a, b] = shuffle(pool);
          Draw.duo(card, a, b, Draw.tag(round, m));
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
      }, (extra ? 1100 : 900) + m * (extra ? 700 : 650)));
    });
  }
};
