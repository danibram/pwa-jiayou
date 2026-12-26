function animarBarca() {
  const lienzo = buscar('barca');
  const ctx = lienzo.getContext('2d');
  const fondos = new Map();
  let fondo,
    frame,
    anterior,
    tiempo = 0;
  let visible = false;

  function pintar(t) {
    const { width, height } = lienzo;
    const escala = fondo.naturalHeight / 1679;
    const olas = Math.sin(t * 1.28);
    const deriva = 9 * Math.sin(t * 0.31) + 1.1 * Math.sin(t * 0.75);
    const altura = 2.25 * olas + 0.6 * Math.sin(t * 1.93);
    const giro = 0.029 * Math.cos(t * 1.28) + 0.008 * Math.cos(t * 1.93);
    const linea = 96;
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(108 + deriva, 92 + altura);
    ctx.rotate(giro);
    ctx.drawImage(
      fondo,
      305,
      1114 * escala,
      width,
      (linea + 4) * escala,
      -108,
      -92,
      width,
      linea + 4
    );
    ctx.restore();

    for (let y = linea - 1; y < height; y += 2) {
      const distancia = y - linea;
      const rizo =
        Math.min(1, distancia / 14) *
        (1.85 * Math.sin(0.28 * distancia - 2.1 * t) + 1.2 * Math.cos(0.53 * distancia - 0.9 * t));
      ctx.drawImage(
        fondo,
        305,
        (1114 + y) * escala,
        width,
        2 * escala,
        deriva + rizo,
        y + altura,
        width,
        2.1
      );
    }
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const fase = (t / 6.4 + i / 4) % 1;
      const lado = i % 2 ? 1 : -1;
      const x = 108 + deriva * 0.8 + lado * (24 + fase * 43);
      const y = linea + 1 + fase * 14 + altura * 0.3;
      const largo = 7 + fase * 14;
      ctx.strokeStyle = noche ? '#aedbd5' : '#fffef3';
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = Math.sin(fase * Math.PI) * (noche ? 0.28 : 0.54);
      ctx.beginPath();
      ctx.moveTo(x - largo, y);
      ctx.quadraticCurveTo(x, y + 2, x + largo, y - 0.5);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function animar(ahora) {
    if (anterior === undefined || ahora - anterior >= 1000 / 30 - 1) {
      tiempo += anterior === undefined ? 0 : Math.min(0.1, (ahora - anterior) / 1000);
      pintar(tiempo);
      anterior = ahora;
    }
    frame = requestAnimationFrame(animar);
  }

  function sincronizar() {
    const activo = visible && conjunto && panel.hidden && !document.hidden && !quieto.matches;
    if (!activo) {
      cancelAnimationFrame(frame);
      frame = anterior = undefined;
      return;
    }
    if (!fondos.has(noche)) {
      const imagen = new Image();
      imagen.onload = sincronizar;
      imagen.src = getComputedStyle(jardin)
        .getPropertyValue('--mapa')
        .trim()
        .slice(4, -1)
        .replace(/^['"]|['"]$/g, '');
      fondos.set(noche, imagen);
    }
    const imagen = fondos.get(noche);
    if (fondo !== imagen) {
      fondo = imagen;
      ctx.clearRect(0, 0, lienzo.width, lienzo.height);
      cancelAnimationFrame(frame);
      frame = anterior = undefined;
    }
    if (!frame && fondo.naturalWidth) frame = requestAnimationFrame(animar);
  }
  const observador = new IntersectionObserver(([entrada]) => {
    visible = entrada.isIntersecting;
    sincronizar();
  });
  observador.observe(lienzo);
  new MutationObserver(sincronizar).observe(panel, {
    attributes: true,
    attributeFilter: ['hidden'],
  });
  new MutationObserver(sincronizar).observe(jardin, {
    attributes: true,
    attributeFilter: ['class'],
  });
  quieto.addEventListener('change', sincronizar);
  document.addEventListener('visibilitychange', sincronizar);
}
animarBarca();
