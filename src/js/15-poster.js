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
  async card(ctx, round, m, x, y, w, h) {
    const list = round ? State.semi : State.order;
    Poster.box(ctx, x, y, w, h, 28, 'rgba(23,15,43,0.82)', 'rgba(185,172,219,0.35)');
    Poster.pill(ctx, Draw.tag(round, m), x + w / 2, y + 44, 24);
    const sides = [list[2 * m], list[2 * m + 1]];
    for (const [i, slot] of sides.entries()) {
      const profile = Prof.of(slot);
      const cx = i ? x + w - w / 4 : x + w / 4;
      const r = round ? 130 : 88;
      const cy = y + h / 2 - 4;
      Poster.face(ctx, profile, await Poster.load(profile.photo), cx, cy, r);
      Poster.text(ctx, profile.name, cx, cy + r + 40, Poster.font('italic 900', 40), '#f4f4f4', w / 2 - 40);
    }
    Poster.text(ctx, 'VS', x + w / 2, y + h / 2 - 4, Poster.font('italic 900', 56), '#b9acdb');
  },
  async download() {
    if (!State.order || !State.contexts) return;
    const round = State.semi ? 1 : 0;
    await document.fonts.load(Poster.font(900, 40));
    const canvas = h('canvas', { width: Poster.width, height: Poster.height });
    const ctx = canvas.getContext('2d');
    Poster.background(ctx);
    const logo = await Poster.load($('.logo').src);
    if (logo) ctx.drawImage(logo, (Poster.width - 760) / 2, 40, 760, 760 * logo.height / logo.width);
    Poster.text(ctx, Config.rounds[round].long.toUpperCase(), Poster.width / 2, 230, Poster.font(800, 34), '#b9acdb');
    if (round) {
      await Poster.card(ctx, 1, 0, 120, 310, 820, 620);
      await Poster.card(ctx, 1, 1, 980, 310, 820, 620);
    } else {
      for (const m of range(Config.rounds[0].size)) await Poster.card(ctx, 0, m, m % 2 ? 980 : 120, m < 2 ? 290 : 640, 820, 330);
    }
    Poster.pill(ctx, 'Cash Prize 50 €', Poster.width / 2, 1030, 26);
    canvas.toBlob((blob) => {
      const link = h('a', { href: URL.createObjectURL(blob), download: 'FalseniniClash-' + (round ? 'demi-finales' : 'quarts') + '.png' });
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }, 'image/png');
  }
};
