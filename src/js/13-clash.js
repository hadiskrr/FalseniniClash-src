const Clash = {
  root: null,
  closing: false,
  locked: false,
  introTimer: 0,
  init() {
    Clash.root = $('#clash');
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && ui.clash && (Live.admin() || ui.clash.demo) && !$('dialog[open]')) {
        event.preventDefault();
        Clash.close(true);
      }
    });
  },
  launch(round, index) {
    if (ui.clash || !Live.admin() || !Tournament.match(round, index).ready) return;
    const clash = { id: Date.now().toString(36) + randomInt(1296).toString(36), r: round, m: index, by: Live.user.name };
    Live.write('PUT', 'clash', clash);
    Clash.show(clash);
  },
  demo() {
    if (ui.clash) return;
    const pool = shuffle(State.profiles);
    const player = (i) => ({ profile: pool[i] || { name: 'Clasheur ' + 'AB'[i], photo: null }, portrait: Portraits.random() });
    Clash.show({ id: 'demo', demo: true, round: 'Démo', theme: 'Clash test', players: [player(0), player(1)], winner: 0 });
  },
  stop() {
    if (ui.clash) {
      Clash.close(true);
      return;
    }
    Live.write('PUT', 'clash', null);
  },
  info() {
    const clash = ui.clash;
    if (clash.demo) return clash;
    const match = Tournament.match(clash.r, clash.m);
    const player = (slot) => ({ profile: Prof.of(slot), portrait: clash.r === 1 ? Portraits.of(slot) : null });
    return { round: Bracket.title(clash.r, clash.m), theme: Bracket.theme(clash.r, clash.m), players: [player(match.p1), player(match.p2)], winner: match.winner };
  },
  show(clash) {
    ui.clash = clash;
    Clash.closing = false;
    Clash.locked = false;
    Clash.build();
    Clash.root.classList.remove('is-leaving', 'is-picked', 'win-1', 'win-2');
    Clash.root.hidden = false;
    $('#wcm-app').setAttribute('inert', '');
    Clash.refresh();
  },
  build() {
    const info = Clash.info();
    const name = (i) => (info.players[i].profile ? info.players[i].profile.name : '');
    const fighter = (slot, side) => {
      const player = info.players[slot - 1];
      return h('button', {
        type: 'button',
        class: 'fighter fighter-' + side,
        'data-slot': String(slot),
        'aria-label': (info.demo ? 'Choisir ' : 'Voter pour ') + name(slot - 1),
        onclick: (event) => Clash.click(slot, event)
      }, h('span', { class: 'fighter-faces' }, avatar(player.profile, ''), Portraits.node(player.portrait)),
      h('span', { class: 'fighter-name', text: name(slot - 1) }),
      h('span', { class: 'fighter-pill' }, icon('trophy', 'i-sm'), h('span', { class: 'pill-text' })),
      h('span', { class: 'fighter-voters' }));
    };
    const stage = h('div', { class: 'clash-stage' },
      h('div', { class: 'panel panel-l' }),
      h('div', { class: 'panel panel-r' }),
      h('div', { class: 'slash', 'aria-hidden': 'true' }, h('i', { class: 'slash-main' }), h('i', { class: 'slash-thin' }), h('i', { class: 'slash-thin' })),
      fighter(1, 'l'),
      fighter(2, 'r'),
      h('div', { class: 'clash-vs', 'aria-hidden': 'true' }, h('span', { text: 'VS' })));
    const top = h('div', { class: 'clash-top' },
      h('p', { class: 'clash-count' }),
      h('p', { class: 'clash-round', text: info.round + (info.theme ? ' · ' + info.theme : '') }),
      Live.admin() || info.demo ? h('button', { type: 'button', class: 'btn-icon clash-close', 'aria-label': 'Fermer le clash', onclick: () => Clash.close(true) }, icon('x')) : null);
    const intro = h('div', { class: 'clash-intro', 'aria-hidden': 'true' },
      h('p', { class: 'intro-round', text: info.round }),
      info.theme ? h('p', { class: 'intro-theme', text: info.theme }) : null,
      h('p', { class: 'intro-names' }, h('span', { class: 'intro-a', text: name(0) }), h('em', { text: 'VS' }), h('span', { class: 'intro-b', text: name(1) })));
    clearTimeout(Clash.introTimer);
    const reveal = () => {
      stage.hidden = false;
      top.hidden = false;
      intro.classList.add('is-out');
      setTimeout(() => intro.remove(), 500);
      const first = $('.fighter', Clash.root);
      if (first) first.focus({ preventScroll: true });
    };
    if (reducedMotion()) {
      Clash.root.replaceChildren(stage, top);
      reveal();
      return;
    }
    stage.hidden = true;
    top.hidden = true;
    Clash.root.replaceChildren(intro, stage, top);
    Clash.introTimer = setTimeout(reveal, Config.introMs);
  },
  votes: () => (ui.clash && !ui.clash.demo ? Live.get('votes/' + ui.clash.id) || {} : {}),
  async click(slot, event) {
    const clash = ui.clash;
    if (!clash || Clash.locked || Clash.closing) return;
    if (clash.demo) {
      if (clash.winner) return;
      clash.winner = slot;
      Clash.refresh();
      await wait(reducedMotion() ? 200 : 1600);
      if (ui.clash === clash) Clash.close(false);
      return;
    }
    if ((event.ctrlKey || event.metaKey) && clash.by === Live.user.name) {
      Clash.pick(slot);
      return;
    }
    if (Tournament.match(clash.r, clash.m).winner) return;
    Live.write('PUT', 'votes/' + clash.id + '/' + Live.user.name, slot);
    Clash.refresh();
    Clash.evaluate();
  },
  refresh() {
    const info = Clash.info();
    const winner = info.winner;
    const votes = Clash.votes();
    Clash.root.classList.remove('win-1', 'win-2');
    if (winner) Clash.root.classList.add('win-' + winner);
    Clash.root.classList.toggle('is-picked', Boolean(winner));
    $$('.fighter', Clash.root).forEach((node) => {
      const slot = Number(node.dataset.slot);
      node.classList.toggle('is-winner', winner === slot);
      node.classList.toggle('is-loser', winner !== 0 && winner !== slot);
      node.classList.toggle('is-mine', votes[Live.user.name] === slot);
      $('.pill-text', node).textContent = winner === slot ? 'Vainqueur' : (info.demo ? 'Choisir' : 'Voter');
      $('.fighter-voters', node).replaceChildren(...Config.jury.filter((name) => votes[name] === slot).map((name) => h('span', { class: 'voter' }, Object.assign(Accounts.avatar(name, 'av-xs'), { style: '--av:1.5rem;width:1.5rem;height:1.5rem' }), Accounts.label(name))));
    });
    const cast = Config.jury.filter((name) => votes[name] === 1 || votes[name] === 2).length;
    $('.clash-count', Clash.root).textContent = winner ? '' : (info.demo ? 'Mode démo' : 'Votes ' + cast + ' / ' + Config.jury.length);
    Clash.root.dataset.clash = ui.clash.id;
  },
  sync() {
    const clash = Live.get('clash');
    if (!clash || typeof clash.id !== 'string') {
      if (ui.clash && !ui.clash.demo) Clash.close(false);
      return;
    }
    if (!State.order || !Tournament.match(clash.r, clash.m).ready) return;
    if (ui.clash && ui.clash.id !== clash.id) Clash.hide();
    if (!ui.clash) Clash.show(clash);
    Clash.refresh();
    Clash.evaluate();
  },
  evaluate() {
    const clash = ui.clash;
    if (!clash || clash.demo || clash.by !== Live.user.name || Clash.locked || Clash.closing) return;
    if (Tournament.match(clash.r, clash.m).winner) return;
    const votes = Clash.votes();
    const count = (slot) => Config.jury.filter((name) => votes[name] === slot).length;
    const [a, b] = [count(1), count(2)];
    if (a + b < Config.jury.length) return;
    Clash.pick(a > b ? 1 : b > a ? 2 : votes[Config.tieBreaker]);
  },
  async pick(slot) {
    const clash = ui.clash;
    if (Clash.locked || Clash.closing || !clash || clash.demo) return;
    Clash.locked = true;
    const applied = await Tournament.pick(clash.r, clash.m, slot);
    if (ui.clash !== clash) return;
    if (!applied) {
      Clash.locked = false;
      return;
    }
    ui.autoDraw = true;
    Clash.refresh();
    await wait(reducedMotion() ? 200 : 1300);
    Clash.close(true);
  },
  async close(erase) {
    const clash = ui.clash;
    if (!clash || Clash.closing) return;
    Clash.closing = true;
    Clash.root.classList.add('is-leaving');
    await wait(reducedMotion() ? 0 : 420);
    if (erase && !clash.demo && Live.admin()) {
      Live.write('PUT', 'clash', null);
      Live.write('PUT', 'votes/' + clash.id, null);
    }
    if (ui.clash === clash) Clash.hide();
  },
  hide() {
    if (!ui.clash) return;
    const key = ui.clash.demo ? '' : ui.clash.r + '-' + ui.clash.m;
    clearTimeout(Clash.introTimer);
    Clash.root.hidden = true;
    Clash.root.replaceChildren();
    ui.clash = null;
    Clash.closing = false;
    Clash.locked = false;
    $('#wcm-app').removeAttribute('inert');
    App.render();
    const back = key && $('[data-key="' + key + '"]');
    if (back) back.focus({ preventScroll: true });
  }
};
