import { createEffect, onCleanup, type Accessor } from 'solid-js';
import day from '../../assets/aguas-dia.webp';
import night from '../../assets/aguas-noche.webp';

export function animateBoat(canvas: HTMLCanvasElement, dark: Accessor<boolean>) {
  if (!window.IntersectionObserver || !window.CanvasRenderingContext2D) return;
  const ctx = canvas.getContext('2d')!;
  const quiet = window.matchMedia('(prefers-reduced-motion: reduce)');
  createEffect(() => {
    const noche = dark();
    const fondo = new Image();
    const lienzo = canvas;
    let visible = false;
    let frame: number | undefined;
    let anterior: number | undefined;
    let tiempo = 0;
    function pintar(t: number) {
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
          (1.85 * Math.sin(0.28 * distancia - 2.1 * t) +
            1.2 * Math.cos(0.53 * distancia - 0.9 * t));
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

    function animar(ahora: number) {
      if (anterior === undefined || ahora - anterior >= 1000 / 30 - 1) {
        tiempo += anterior === undefined ? 0 : Math.min(0.1, (ahora - anterior) / 1000);
        pintar(tiempo);
        anterior = ahora;
      }
      frame = requestAnimationFrame(animar);
    }

    function stop() {
      if (frame !== undefined) cancelAnimationFrame(frame);
      frame = anterior = undefined;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    function sync() {
      if (!visible || quiet.matches || document.hidden) return stop();
      if (!fondo.src) fondo.src = noche ? night : day;
      if (frame === undefined && fondo.naturalWidth) frame = requestAnimationFrame(animar);
    }
    fondo.onload = sync;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(canvas);
    quiet.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    onCleanup(() => {
      visible = false;
      stop();
      fondo.onload = null;
      observer.disconnect();
      quiet.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    });
  });
}
