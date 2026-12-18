const Bracket = {
  init() {
    $('#btn-winner').addEventListener('click', () => {
      ui.review = false;
      App.render();
    });
    window.addEventListener('resize', () => { if (ui.view === 'bracket') Bracket.lines(); });
  },
  quarters() {
    if (!State.semi) return [[0, 1], [2, 3]];
    const from = (slot) => range(Config.rounds[0].size).find((m) => Tournament.winnerOf(0, m) === slot);
    const sides = [[from(State.semi[0]), from(State.semi[1])], [from(State.semi[2]), from(State.semi[3])]];
    return sides.flat().every((m) => m !== undefined) ? sides : [[0, 1], [2, 3]];
  },
  render() {
    const [left, right] = Bracket.quarters();
    const column = (r, side, matches) => h('div', { class: 'col side-' + side + (r === 0 ? ' is-first' : '') + (r === 1 ? ' is-semi' : '') },
      h('p', { class: 'col-title', text: Config.rounds[r].short }),
      h('div', { class: 'col-body' }, matches.map((m) => h('div', { class: 'slot' },
        h('div', { class: 'cell' }, Bracket.tag(r, m), Bracket.card(r, m))))));
    const svg = svgNode('svg', { class: 'links', 'aria-hidden': 'true' });
    $('#bracket').replaceChildren(svg,
      column(0, 'l', left), column(1, 'l', [0]), column(2, 'f', [0]), column(1, 'r', [1]), column(0, 'r', right));
    $('#stage').textContent = Bracket.stage();
    $('#btn-winner').hidden = !Tournament.finished();
    requestAnimationFrame(Bracket.lines);
  },
  lines() {
    const root = $('#bracket');
    const svg = $('.links', root);
    if (!svg) return;
    const box = root.getBoundingClientRect();
    svg.setAttribute('viewBox', '0 0 ' + box.width + ' ' + box.height);
    const node = (key) => $('[data-node="' + key + '"]', root).getBoundingClientRect();
    const link = (from, to, side, on) => {
      const a = node(from);
      const b = node(to);
      const left = side === 'l';
      const x1 = (left ? a.right : a.left) - box.left;
      const x2 = (left ? b.left : b.right) - box.left;
      const y2 = b.top + b.height / 2 - box.top;
      const y1 = to === '2-0' ? y2 : a.top + a.height / 2 - box.top;
      const mid = (x1 + x2) / 2;
      if (to === '2-0') return [svgNode('path', { d: 'M' + x1 + ' ' + y1 + 'H' + x2, class: 'link link-final link-' + side + (on ? ' is-on' : '') }), svgNode('circle', { cx: x2, cy: y2, r: 6, class: 'link-dot' + (on ? ' is-on' : '') })];
      return svgNode('path', { d: 'M' + x1 + ' ' + y1 + 'H' + mid + 'V' + y2 + 'H' + x2, class: 'link link-' + side + (on ? ' is-on' : '') });
    };
    const [left, right] = Bracket.quarters();
    const won = (r, m) => Boolean(Tournament.match(r, m).winner);
    svg.replaceChildren(
      ...left.map((m) => link('0-' + m, '1-0', 'l', won(0, m))),
      ...right.map((m) => link('0-' + m, '1-1', 'r', won(0, m))),
      ...link('1-0', '2-0', 'l', won(1, 0)),
      ...link('1-1', '2-0', 'r', won(1, 1)));
  },
  stage() {
    if (Tournament.finished()) return 'Tournoi terminé';
    const open = range(Config.rounds.length).find(Tournament.hasOpenMatch);
    return open === undefined ? '' : Config.rounds[open].long;
  },
  theme(round, index) {
    if (round === 0) return State.contexts ? Config.contexts[State.contexts[index]] : '';
    return round === 1 ? Config.semiTheme : '';
  },
  tag(round, index) {
    const code = round === Config.last ? 'Finale' : (round ? 'Demi ' : 'Quart ') + (index + 1);
    const theme = Bracket.theme(round, index);
    return h('p', { class: 'cell-tag' }, h('span', { text: code }), theme ? h('strong', { text: theme }) : null);
  },
  title: (round, index) => (round === Config.last ? 'Finale' : Config.rounds[round].one + ' ' + (index + 1)),
  label(round, index) {
    const theme = Bracket.theme(round, index);
    return Bracket.title(round, index) + (theme ? ' · ' + theme : '');
  },
  card(round, index) {
    const match = Tournament.match(round, index);
    const key = round + '-' + index;
    const classes = 'match' + (round === Config.last ? ' is-final' : '') + (match.ready && !match.winner ? ' is-open' : '');
    const rows = [Bracket.row(match, 1), Bracket.row(match, 2)];
    if (!match.ready || !Live.admin()) return h('div', { class: classes, role: 'group', 'data-node': key, 'aria-label': Bracket.label(round, index) }, rows);
    return h('button', {
      type: 'button',
      class: classes,
      'data-node': key,
      'data-key': key,
      'aria-label': Bracket.label(round, index) + ' : ' + Prof.name(match.p1) + ' contre ' + Prof.name(match.p2),
      onclick: () => Clash.launch(round, index)
    }, rows);
  },
  row(match, slot) {
    const player = slot === 1 ? match.p1 : match.p2;
    if (player == null) return h('div', { class: 'row is-empty' }, avatar(null, 'av-sm'), h('span', { class: 'row-name', text: 'À venir' }));
    const won = match.winner === slot;
    const lost = match.winner !== 0 && !won;
    return h('div', { class: 'row' + (won ? ' is-winner' : '') + (lost ? ' is-loser' : '') },
      avatar(Prof.of(player), 'av-sm'), match.r === 1 ? Portraits.node(Portraits.of(player), 'pt-sm') : null,
      h('span', { class: 'row-name', text: Prof.name(player) }), icon('check', 'i-sm'));
  }
};
