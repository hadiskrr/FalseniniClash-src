const Poster = {
  width: 1920,
  height: 1080,
  load: (src) => new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  }),
  font: (weight, size) => weight + ' ' + size + 'px Lexend, Arial, sans-serif',
  background(ctx) {
    ctx.fillStyle = '#0b0817';
    ctx.fillRect(0, 0, Poster.width, Poster.height);
    [[260, 120, 900, 'rgba(139,92,246,0.55)'], [1700, 1000, 900, 'rgba(217,70,239,0.38)'], [1100, 520, 700, 'rgba(99,102,241,0.22)']].forEach(([x, y, r, color]) => {
      const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(0, color);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, Poster.width, Poster.height);
    });
  },
  box(ctx, x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  },
  face(ctx, profile, image, x, y, r) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    if (image) {
      ctx.drawImage(image, x - r, y - r, r * 2, r * 2);
    } else {
      let seed = 7;
      for (const char of profile.name.toLowerCase()) seed = (seed * 31 + char.codePointAt(0)) >>> 0;
      ctx.fillStyle = TONES[seed % TONES.length];
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.fillStyle = '#f4f4f4';
      ctx.font = Poster.font('italic 900', Math.round(r * 0.8));
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(initials(profile.name), x, y + 2);
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.strokeStyle = '#f4f4f4';
    ctx.lineWidth = 6;
    ctx.stroke();
  },
  text(ctx, value, x, y, font, color, maxWidth) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(value, x, y, maxWidth);
  },
  pill(ctx, value, x, y, size) {
    ctx.font = Poster.font(800, size);
    const w = ctx.measureText(value).width + size * 2;
    Poster.box(ctx, x - w / 2, y - size, w, size * 2, size, 'rgba(23,15,43,0.9)', 'rgba(244,244,244,0.7)');
    Poster.text(ctx, value, x, y + 1, Poster.font(800, size), '#f4f4f4');
  },
  async assets() {
    await document.fonts.load(Poster.font(900, 40));
    return {
      logo: await Poster.load($('.logo').src),
      photos: await Promise.all(range(Config.playerCount).map((slot) => Poster.load(Prof.of(slot).photo)))
    };
  },
  label(round, m) {
    if (round) return Config.semiTheme;
    return State.contexts ? Config.contexts[State.contexts[m]] : 'Duel ' + (m + 1);
  },
  card(ctx, assets, round, m, pair, label, glow) {
    const [x, y, w, h] = round ? [m ? 980 : 120, 310, 820, 620] : [m % 2 ? 980 : 120, m < 2 ? 290 : 640, 820, 330];
    Poster.box(ctx, x, y, w, h, 28, 'rgba(23,15,43,0.82)', glow ? '#f4f4f4' : 'rgba(185,172,219,0.35)');
    Poster.pill(ctx, label, x + w / 2, y + 44, 24);
    pair.forEach((slot, i) => {
      const profile = Prof.of(slot);
      const cx = i ? x + w - w / 4 : x + w / 4;
      const r = round ? 130 : 88;
      const cy = y + h / 2 - 4;
      Poster.face(ctx, profile, assets.photos[slot], cx, cy, r);
      Poster.text(ctx, profile.name, cx, cy + r + 40, Poster.font('italic 900', 40), '#f4f4f4', w / 2 - 40);
    });
    Poster.text(ctx, 'VS', x + w / 2, y + h / 2 - 4, Poster.font('italic 900', 56), '#b9acdb');
  },
  scene(ctx, assets, title, round, cards) {
    Poster.background(ctx);
    const logo = assets.logo;
    if (logo) ctx.drawImage(logo, (Poster.width - 760) / 2, 40, 760, 760 * logo.height / logo.width);
    Poster.text(ctx, title.toUpperCase(), Poster.width / 2, 230, Poster.font(800, 34), '#b9acdb');
    cards.forEach(([pair, label, glow], m) => Poster.card(ctx, assets, round, m, pair, label, glow));
    Poster.pill(ctx, 'Cash Prize 50 €', Poster.width / 2, 1030, 26);
  },
  final(round) {
    const list = round ? State.semi : State.order;
    return range(Config.rounds[round].size).map((m) => [[list[2 * m], list[2 * m + 1]], Poster.label(round, m), false]);
  },
  save(blob, name) {
    const link = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  },
  canvas() {
    const canvas = h('canvas', { width: Poster.width, height: Poster.height });
    return [canvas, canvas.getContext('2d')];
  },
  async download() {
    if (!State.order) return;
    const round = State.semi ? 1 : 0;
    const [canvas, ctx] = Poster.canvas();
    Poster.scene(ctx, await Poster.assets(), Config.rounds[round].long, round, Poster.final(round));
    canvas.toBlob((blob) => Poster.save(blob, 'FalseniniClash-' + (round ? 'demi-finales' : 'quarts') + '.png'), 'image/png');
  },
  busy: false,
  async video(kind) {
    const ctxs = kind === 'contexts';
    if (Poster.busy || !State.order || (ctxs && !State.contexts)) return;
    const type = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
    if (!type) {
      Toast.show('Ce navigateur ne sait pas enregistrer de vidéo.', 'error');
      return;
    }
    Poster.busy = true;
    Toast.show('Vidéo en préparation, environ 7 secondes…');
    const assets = await Poster.assets();
    const [canvas, ctx] = Poster.canvas();
    const final = Poster.final(0);
    const spins = range(240).map(() => shuffle(range(Config.playerCount)));
    const stops = final.map((card, m) => (ctxs ? 1000 : 1200) + m * (ctxs ? 800 : 900));
    const duration = stops[stops.length - 1] + 2600;
    const draw = (t) => {
      const tick = Math.floor(t / 90);
      Poster.scene(ctx, assets, ctxs ? 'Tirage des contextes' : 'Tirage au sort', 0, final.map(([pair, label], m) => {
        if (t >= stops[m]) return [pair, ctxs ? label : 'Duel ' + (m + 1), t - stops[m] < 400];
        if (ctxs) return [pair, Config.contexts[(tick + m) % Config.contexts.length], false];
        return [spins[(tick + m * 31) % spins.length].slice(0, 2), 'Duel ' + (m + 1), false];
      }));
    };
    const recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: type, videoBitsPerSecond: 8000000 });
    const chunks = [];
    recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
    const stopped = new Promise((resolve) => { recorder.onstop = resolve; });
    draw(0);
    recorder.start();
    const start = performance.now();
    await new Promise((resolve) => {
      const tick = () => {
        const t = performance.now() - start;
        draw(Math.min(t, duration));
        if (t < duration) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
    recorder.stop();
    await stopped;
    Poster.busy = false;
    Poster.save(new Blob(chunks, { type }), 'FalseniniClash-' + (ctxs ? 'contextes' : 'tirage') + (type.includes('mp4') ? '.mp4' : '.webm'));
    Toast.show('Vidéo téléchargée.');
  }
};
