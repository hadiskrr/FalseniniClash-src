const App = {
  view() {
    if (!Live.user) return 'login';
    if (!Live.ready) return 'wait';
    if (Live.get('show') && State.order && !ui.clash) return 'draw';
    if (State.phase === 'live') {
      if (Live.admin() && Tournament.semiPending() && ui.autoDraw && !ui.clash) return 'draw';
      return Tournament.finished() && !ui.review ? 'result' : 'bracket';
    }
    if (State.phase === 'pause' || !Live.controller()) return 'pause';
    if (!State.validated) return 'players';
    if (State.phase === 'portraits') return 'portraits';
    return 'draw';
  },
  header(view) {
    const signedIn = view !== 'login';
    $('#btn-panel').hidden = !(signedIn && Live.controller());
    $('#btn-logout').hidden = !signedIn;
    $('#top-prize').hidden = !signedIn;
    const cam = signedIn && Config.camFor.includes(Live.user.name);
    document.body.classList.toggle('has-cam', cam);
    document.body.classList.toggle('is-pause', view === 'pause');
    $('#cam-zone').hidden = !cam;
    Favicon.set(signedIn ? Accounts.src(Live.user.name) : null);
    if (signedIn) $('#who').replaceChildren(Accounts.avatar(Live.user.name, 'av-xs'), h('span', { text: Accounts.name(Live.user.name) }));
  },
  render() {
    if (!Tournament.finished()) ui.review = false;
    const view = App.view();
    const changed = view !== ui.view;
    if (changed && ui.view === 'draw') Draw.stop();
    if (changed && ui.view === 'pause' && State.phase === 'live') Pause.launch();
    if (changed && view === 'result' && ui.view !== 'wait' && ui.view !== 'login') Tease.play();
    ui.view = view;
    $$('.view').forEach((section) => { section.hidden = section.id !== 'view-' + view; });
    App.header(view);
    if (view === 'wait') $('#wait-text').textContent = 'Connexion en cours…';
    if (view === 'players') Players.render();
    if (view === 'portraits') Portraits.render();
    if (view === 'pause') Pause.render();
    if (view === 'draw') {
      const show = Live.get('show');
      const id = show ? show.id : null;
      if (changed || !State.order || id !== Draw.seen) {
        const animate = Boolean(id) && id !== Draw.seen;
        Draw.seen = id;
        Draw.render(animate);
      }
    }
    if (view === 'bracket') Bracket.render();
    if (view === 'result') Result.render();
    if ($('#dlg-panel').open) Panel.render();
    if (changed) {
      window.scrollTo(0, 0);
      $('#view-' + view + ' h1').focus({ preventScroll: true });
    }
  },
  fullscreen(event) {
    if (event.key !== 'F11') return;
    event.preventDefault();
    const root = document.documentElement;
    if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
  },
  start() {
    document.addEventListener('keydown', App.fullscreen);
    Dialogs.init();
    Panel.init();
    Auth.init();
    ProfileForm.init();
    Picker.init();
    Players.init();
    Draw.init();
    Bracket.init();
    Clash.init();
    Result.init();
    Portraits.init();
    Pause.init();
    let reported = false;
    const report = () => {
      if (reported) return;
      reported = true;
      Toast.show('Une erreur est survenue. Vos données sont conservées.', 'error');
    };
    window.addEventListener('error', report);
    window.addEventListener('unhandledrejection', report);
    App.render();
    Live.resume();
  }
};

App.start();
