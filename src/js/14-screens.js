const Result = {
  init() {
    $('#btn-review').addEventListener('click', () => {
      ui.review = true;
      App.render();
    });
  },
  render() {
    const champion = Tournament.champion();
    $('#champion-avatar').replaceChildren(avatar(Prof.of(champion), 'av-xl'));
    $('#champion').textContent = Prof.name(champion);
    const rows = range(Config.rounds.length).map((round) => {
      const played = range(Config.rounds[round].size).map((m) => Tournament.match(round, m)).find((match) => match.p1 === champion || match.p2 === champion);
      const opponent = played.p1 === champion ? played.p2 : played.p1;
      return h('li', {}, avatar(Prof.of(opponent), 'av-sm'), h('span', { text: Prof.name(opponent) }));
    });
    $('#path').replaceChildren(...rows);
  }
};

const Steps = {
  go(phase) {
    State.phase = phase;
    ui.review = false;
    Store.save({ show: null });
    App.render();
  }
};

const Pause = {
  timer: 0,
  init() {
    $('#pause-logo img').src = $('.logo').src;
    $('.launch-logo').src = $('.logo').src;
    $('#pause-logo').addEventListener('click', Pause.start);
  },
  ready: () => Live.admin() && State.phase === 'pause',
  render() {
    const ready = Pause.ready();
    $('#pause-logo').disabled = !ready;
    $('#pause-text').textContent = ready ? 'Cliquez sur le logo pour lancer le tournoi' : 'Le tournoi commence bientôt';
  },
  start() {
    if (Pause.ready()) Steps.go('live');
  },
  launch() {
    const node = $('#launch');
    if (reducedMotion()) return;
    node.hidden = true;
    void node.offsetWidth;
    node.hidden = false;
    clearTimeout(Pause.timer);
    Pause.timer = setTimeout(() => { node.hidden = true; }, 1600);
  }
};
