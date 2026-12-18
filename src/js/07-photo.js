const Photo = {
  async read(file, width = Config.photoSize, height = width, whole = false) {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const fullW = image.naturalWidth;
      const fullH = image.naturalHeight;
      if (!fullW || !fullH) throw new Error('empty');
      if (whole) {
        const scale = Math.min(1, width / fullW, height / fullH);
        width = Math.round(fullW * scale);
        height = Math.round(fullH * scale);
      }
      const ratio = width / height;
      const cropW = fullW / fullH > ratio ? fullH * ratio : fullW;
      const cropH = cropW / ratio;
      const canvas = h('canvas', { width, height });
      const context = canvas.getContext('2d');
      context.fillStyle = '#191919';
      context.fillRect(0, 0, width, height);
      context.drawImage(image, (fullW - cropW) / 2, (fullH - cropH) / 2, cropW, cropH, 0, 0, width, height);
      return canvas.toDataURL('image/jpeg', 0.84);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
};
