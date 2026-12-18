const Tournament = {
  id: (round, match) => Config.offsets[round] + match,
  players(round, match) {
    if (round === 0) return [State.order[2 * match], State.order[2 * match + 1]];
    if (round === 1) return State.semi ? [State.semi[2 * match], State.semi[2 * match + 1]] : [null, null];
    return [Tournament.winnerOf(round - 1, 2 * match), Tournament.winnerOf(round - 1, 2 * match + 1)];
  },
  winnerOf(round, match) {
    const slot = State.results[Tournament.id(round, match)];
    if (!slot) return null;
    const player = Tournament.players(round, match)[slot - 1];
    return player == null ? null : player;
  },
  match(round, match) {
    const [p1, p2] = Tournament.players(round, match);
    const ready = p1 != null && p2 != null;
    return { r: round, m: match, p1, p2, ready, winner: ready ? State.results[Tournament.id(round, match)] : 0 };
  },
  winners: (round) => range(Config.rounds[round].size).map((m) => Tournament.winnerOf(round, m)),
  quartersDone: () => Boolean(State.order) && Tournament.winners(0).every((slot) => slot != null),
  semiPending: () => Tournament.quartersDone() && !State.semi,
  champion: () => (State.order ? Tournament.winnerOf(Config.last, 0) : null),
  finished: () => Tournament.champion() != null,
  hasOpenMatch(round) {
    return range(Config.rounds[round].size).some((m) => {
      const match = Tournament.match(round, m);
      return match.ready && !match.winner;
    });
  },
  downstreamDecided: (round) => (round === 0 ? Boolean(State.semi) : round === 1 && Boolean(State.results[Tournament.id(2, 0)])),
  clearDownstream(round) {
    if (round === 0) {
      State.semi = null;
      State.results.fill(0, Config.offsets[1]);
    } else if (round === 1) {
      State.results[Tournament.id(2, 0)] = 0;
    }
  },
  busy: false,
  async pick(round, match, slot) {
    if (Tournament.busy) return false;
    const current = Tournament.match(round, match);
    if (!current.ready || current.winner === slot) return false;
    if (current.winner && Tournament.downstreamDecided(round)) {
      Tournament.busy = true;
      let ok = false;
      try {
        ok = await Dialogs.confirm(round === 0 ? 'Changer ce vainqueur efface le tirage des demi-finales et la suite du tableau.' : 'Changer ce vainqueur efface le résultat de la finale.', 'Changer');
      } finally {
        Tournament.busy = false;
      }
      if (!ok) return false;
    }
    State.results[Tournament.id(round, match)] = slot;
    Tournament.clearDownstream(round);
    Store.save();
    App.render();
    return true;
  }
};
