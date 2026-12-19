const Tease = {
  seen: null,
  timers: [],
  play() {
    const final = Tournament.match(Config.last, 0);
    const champion = Tournament.champion();
    const key = [State.order, final.p1, final.p2, champion].join('|');
    if (Tease.seen === key) return;
    Tease.seen = key;
    if (reducedMotion()) return;
    const node = $('#tease');
    [final.p1, final.p2].forEach((slot, i) => {
      const face = $$('.tease-face', node)[i];
      face.className = 'tease-face ' + (i ? 'is-b' : 'is-a') + (slot === champion ? ' is-win' : ' is-lose');
      face.replaceChildren(avatar(Prof.of(slot), 'av-xl'), h('span', { class: 'tease-label', text: Prof.name(slot) }));
    });
    $('.tease-name', node).textContent = Prof.name(champion);
    Tease.timers.forEach(clearTimeout);
    node.hidden = true;
    void node.offsetWidth;
    node.hidden = false;
    let held = [];
    Tease.timers = [
      setTimeout(() => {
        held = $('#view-result').getAnimations({ subtree: true });
        held.forEach((animation) => { animation.cancel(); animation.pause(); });
      }, 5550),
      setTimeout(() => {
        node.hidden = true;
        held.forEach((animation) => animation.play());
      }, 6050)
    ];
  }
};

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
    const view = $('#view-pause');
    const box = view.getBoundingClientRect();
    const logo = $('#pause-logo').getBoundingClientRect();
    const cx = logo.left + logo.width / 2;
    const cy = logo.top + logo.height / 2;
    const slope = Math.tan(14 * Math.PI / 180);
    node.style.cssText = '--cx:' + cx + 'px;--cy:' + cy + 'px;--x0:' + (cx + cy * slope) + 'px;--x1:' + (cx - (innerHeight - cy) * slope) + 'px';
    const live = $$('.bg i');
    $$('.launch-half', node).forEach((half) => {
      const bg = $('.bg').cloneNode(true);
      const copy = view.cloneNode(true);
      [copy, ...$$('[id]', copy)].forEach((item) => item.removeAttribute('id'));
      copy.className = 'launch-copy is-center';
      copy.style.cssText = 'position:absolute;left:' + box.left + 'px;top:' + box.top + 'px;width:' + box.width + 'px;height:' + box.height + 'px;margin:0;padding:' + getComputedStyle(view).padding;
      $('.pause-logo', copy).style.width = $('#pause-logo').offsetWidth + 'px';
      half.replaceChildren(bg, copy, h('i', { class: 'launch-edge' }));
      $$('i', bg).forEach((blob, i) => blob.getAnimations().forEach((animation, j) => {
        const twin = live[i].getAnimations()[j];
        if (twin) animation.currentTime = twin.currentTime;
      }));
    });
    node.hidden = true;
    void node.offsetWidth;
    node.hidden = false;
    clearTimeout(Pause.timer);
    $('#view-bracket').classList.add('is-reveal');
    Pause.timer = setTimeout(() => {
      node.hidden = true;
      $$('.launch-half', node).forEach((half) => half.replaceChildren());
      $('#view-bracket').classList.remove('is-reveal');
    }, 2000);
  }
};
