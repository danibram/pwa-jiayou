import {
  colgarSello,
  fichaBotanica,
  florDorada,
  loadSheet,
  pintarBruma,
  pintarFlores,
} from './drawTree';
import type { Tree } from '../../utils/garden';
import first from '../../assets/garden/animals1.webp';
import second from '../../assets/garden/animals2.webp';

export const backgrounds = [first, second];
export const animales = [
  ['Rata', '鼠', 'Shǔ', 'derecha'],
  ['Buey', '牛', 'Niú', 'izquierda'],
  ['Tigre', '虎', 'Hǔ', 'derecha'],
  ['Conejo', '兔', 'Tù', 'derecha'],
  ['Dragón', '龙', 'Lóng', 'abajo'],
  ['Serpiente', '蛇', 'Shé', 'izquierda'],
  ['Caballo', '马', 'Mǎ', 'izquierda'],
  ['Cabra', '羊', 'Yáng', 'derecha'],
  ['Mono', '猴', 'Hóu', 'derecha'],
  ['Gallo', '鸡', 'Jī', 'izquierda'],
  ['Perro', '狗', 'Gǒu', 'derecha'],
  ['Cerdo', '猪', 'Zhū', 'izquierda'],
] as const;

export function dibujarRio(
  destino: HTMLCanvasElement,
  hojas: HTMLImageElement[],
  i: number,
  ancho: number,
  alto: number
) {
  const hoja = hojas[Math.floor(i / 6)];
  const columna = i % 2,
    fila = Math.floor((i % 6) / 2);
  const w = hoja.naturalWidth / 2,
    h = hoja.naturalHeight / 3;
  destino
    .getContext('2d')!
    .drawImage(hoja, columna * w + 2, fila * h + 2, w - 4, h - 4, 0, 0, ancho, alto);
}

interface CardItem {
  paso: number | null;
  i: number;
  flores: number;
  porcion: number;
}
function especie(
  ctx: CanvasRenderingContext2D,
  item: CardItem,
  x: number,
  y: number,
  ancho: number,
  alto: number
) {
  if (item.paso === null) return pintarBruma(ctx, x, y, ancho, alto, false);
  const ficha = fichaBotanica(item.paso, item.i);
  const {
    corte: [sx, sy, w, h],
    escala = 1,
    puntos,
  } = ficha;
  const k = Math.min(ancho / w, alto / h) * escala;
  ctx.save();
  ctx.translate(x + (ancho - w * k) / 2, y + (alto - h * k) * 0.65);
  ctx.scale(k, k);
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(loadSheet(ficha.imagen), sx, sy, w, h, 0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  const radio = Math.max(3.8 / k, w * 0.043);
  pintarFlores(ctx, puntos, item.flores, item.i, radio);
  if (item.paso === 7) colgarSello(ctx, item.i, Math.max(61, 10 / k));
  ctx.restore();
}

export interface GardenTotals {
  written: number;
  outsideHsk: number;
  words: number;
}

export function drawCard(
  tarjeta: HTMLCanvasElement,
  hojas: HTMLImageElement[],
  trees: readonly Tree[],
  totals: GardenTotals,
  elegido: number,
  formato: number,
  name: string
) {
  const ctx = tarjeta.getContext('2d')!;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  const jade = '#234945',
    rojo = '#9b392b',
    tinta = '#213d39',
    papel = '#f6ead3',
    linea = '#98734285';
  const hanzi = '"WenKai General", "WenKai HSK", serif';
  const [animal, signo, , lado] = animales[elegido];
  const alias = name.trim().replace(/\s+/gu, ' ');
  const titulo = alias ? 'El jardín de ' + alias : 'Mi jardín';
  const cuentas = trees.map((t) => t.written);
  const total = totals.written;
  const items = cuentas.map((n, i) => {
    const paso = trees[i].stage;
    return {
      i,
      paso,
      etapa: trees[i].label,
      nivel: 'HSK ' + (i + 1),
      cifra: n + ' / ' + trees[i].total,
      porcion: n / trees[i].total,
      flores: trees[i].flowers,
      color: paso === 7 ? rojo : tinta,
    };
  });
  const milenarios = items.filter((a) => a.paso === 7).length;
  const brotes = cuentas.filter((n) => n > 0).length;
  const semillas = items.filter((a) => a.paso === 0).length;
  const logro = milenarios
    ? milenarios + (milenarios === 1 ? ' árbol milenario' : ' árboles milenarios')
    : brotes
      ? brotes + (brotes === 1 ? ' semilla germinada' : ' semillas germinadas')
      : semillas
        ? semillas + (semillas === 1 ? ' semilla' : ' semillas')
        : 'Por descubrir';
  const palabrasTotal = totals.words;
  const floresTotal = items.reduce((s, item) => s + item.flores, 0);
  const vocab =
    palabrasTotal + (palabrasTotal === 1 ? ' palabra recordada' : ' palabras recordadas');
  const floresTexto = floresTotal + (floresTotal === 1 ? ' flor dorada' : ' flores doradas');
  const unidad = total === 1 ? 'carácter escrito' : 'caracteres escritos';
  const cuenta = total + ' ' + unidad + ' de memoria';
  const fuera = totals.outsideHsk ? totals.outsideHsk + ' fuera del HSK' : '';

  function texto(
    t: string | number,
    x: number,
    y: number,
    fuente: string,
    color = jade,
    alinear: CanvasTextAlign = 'left',
    max = 450
  ) {
    ctx.fillStyle = color;
    ctx.font = fuente;
    ctx.textAlign = alinear;
    ctx.textBaseline = 'middle';
    ctx.fillText(String(t), x, y, max);
  }
  function caja(x: number, y: number, w: number, h: number, color: string | CanvasGradient) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function sello() {
    ctx.save();
    ctx.translate(494, 45);
    ctx.rotate(-0.048);
    ctx.fillStyle = rojo;
    ctx.beginPath();
    ctx.roundRect(-21, -21, 42, 42, 5);
    ctx.fill();
    ctx.strokeStyle = papel;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.roundRect(-18, -18, 36, 36, 3);
    ctx.stroke();
    texto(signo, 0, 1, '31px ' + hanzi, papel, 'center');
    ctx.restore();
  }

  function barra(item: CardItem, x: number, y: number, w: number) {
    caja(x, y, w, 3, '#dfd2b7');
    caja(x, y, w * item.porcion, 3, item.paso === 7 ? rojo : '#488070');
  }
  function paisaje() {
    dibujarRio(tarjeta, hojas, elegido, 540, 360);
    const hoja = hojas[1];
    const w = hoja.naturalWidth / 2;
    const h = hoja.naturalHeight / 3;
    // The river to the left of the horse continues behind the trees without repeating the animal.
    ctx.drawImage(hoja, 4, h * 0.13, w * 0.55, h * 0.48, 0, 360, 540, 315);
    const seda = ctx.createLinearGradient(0, 275, 0, 675);
    seda.addColorStop(0, papel + '00');
    seda.addColorStop(0.16, papel + 'de');
    seda.addColorStop(0.21, papel);
    seda.addColorStop(0.22, papel);
    seda.addColorStop(0.52, '#fff4dcb8');
    seda.addColorStop(0.86, '#fff4dcc4');
    seda.addColorStop(1, '#f4e3c9e6');
    caja(0, 275, 540, 400, seda);
  }

  function bruma(x: number, y: number, rx: number, ry: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    const luz = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    luz.addColorStop(0, '#fff6e2f5');
    luz.addColorStop(0.51, '#fff6e2cc');
    luz.addColorStop(1, '#fff6e200');
    caja(-1, -1, 2, 2, luz);
    ctx.restore();
  }

  function anchoTexto(value: string, size: number, face: string) {
    ctx.font = size + 'px ' + face;
    return ctx.measureText(value).width;
  }

  function tituloLateral(x: number, face: string) {
    const ancho = 218;
    if (anchoTexto(titulo, 29, face) <= ancho) {
      texto(titulo, x, 94, ctx.font, tinta, 'center');
      return;
    }
    const size = Math.min(26, Math.floor(ancho / anchoTexto(alias, 26, face) * 26));
    if (size >= 17) {
      texto('El jardín de', x, 72, 'italic 17px Georgia, serif', tinta, 'center');
      texto(alias, x, 100, size + 'px ' + face, tinta, 'center', ancho);
      return;
    }
    const letras = Array.from(alias);
    const mitad = Math.ceil(letras.length / 2);
    const corte = letras.findIndex((c, i) => c === ' ' && Math.abs(i - mitad) <= 3);
    const linea = corte < 0 ? mitad : corte;
    texto('El jardín de', x, 58, 'italic 16px Georgia, serif', tinta, 'center');
    texto(letras.slice(0, linea).join(''), x, 83, '19px ' + face, tinta, 'center', ancho);
    texto(letras.slice(linea).join('').trim(), x, 105, '19px ' + face, tinta, 'center', ancho);
  }

  function encabezado() {
    const fuente = 'Georgia, ' + hanzi;
    if (lado === 'abajo') {
      bruma(165, 269, 245, 104);
      const size = Math.min(31, Math.floor(392 / anchoTexto(titulo, 31, fuente) * 31));
      if (size < 20) {
        texto('El jardín de', 30, 198, 'italic 16px Georgia, serif', tinta);
        texto(alias, 30, 224, '21px ' + fuente, tinta, 'left', 392);
      } else {
        texto(titulo, 30, 222, size + 'px ' + fuente, tinta, 'left', 392);
      }
      ctx.font = '59px Georgia, serif';
      const x = 46 + ctx.measureText(String(total)).width;
      texto(total, 29, 272, ctx.font);
      texto(unidad, x, 256, '18px Georgia, serif', tinta);
      texto('de memoria', x, 277, '18px Georgia, serif', tinta);
      if (fuera) texto(fuera, x, 299, 'italic 15px Georgia, serif', jade);
    } else {
      const x = lado === 'izquierda' ? 130 : 408;
      bruma(x, 173, 174, 193);
      tituloLateral(x, fuente);
      texto(total, x, 159, '68px Georgia, serif', jade, 'center');
      texto(unidad, x, 211, '19px Georgia, serif', tinta, 'center');
      texto('de memoria', x, 234, '19px Georgia, serif', tinta, 'center');
      if (fuera) texto(fuera, x, 261, 'italic 15px Georgia, serif', jade, 'center');
    }
    sello();
    ctx.font = 'italic 17px Georgia, serif';
    const ancho = 226 - ctx.measureText(logro).width / 2;
    caja(28, 338, ancho, 0.8, linea);
    caja(512 - ancho, 338, ancho, 0.8, linea);
    texto(logro, 270, 338, ctx.font, jade, 'center');
  }

  function rio() {
    caja(270, 369, 0.65, 228, linea);
    items.forEach((item) => {
      const x = 17 + 251 * (item.i % 2);
      const y = 353 + 87 * Math.floor(item.i / 2);
      especie(ctx, item, x, y, 87, 79);
      texto(item.nivel, x + 91, y + 20, '600 13px system-ui');
      texto(item.cifra, x + 235, y + 20, '13px system-ui', tinta, 'right');
      texto(item.etapa, x + 91, y + 44, '18px Georgia, serif', item.color, 'left', 144);
      barra(item, x + 91, y + 61, 144);
    });
  }

  function herbario() {
    items.forEach((item) => {
      const x = 105 + 165 * (item.i % 3);
      const y = 354 + 133 * Math.floor(item.i / 3);
      especie(ctx, item, x - 65, y, 130, 70);
      texto(item.etapa, x, y + 83, '17px Georgia, serif', item.color, 'center', 152);
      texto(item.nivel + '   ·   ' + item.cifra, x, y + 104, '13px system-ui', jade, 'center', 151);
      barra(item, x - 54, y + 117, 108);
    });
  }

  function cuaderno() {
    items.forEach((item) => {
      const y = 357 + 43 * item.i;
      especie(ctx, item, 28, y, 59, 40);
      texto(item.nivel, 101, y + 14, '600 14px system-ui');
      texto(item.etapa, 184, y + 14, '17px Georgia, serif', item.color);
      texto(item.cifra, 507, y + 14, '14px system-ui', jade, 'right');
      barra(item, 101, y + 30, 406);
    });
  }

  paisaje();
  encabezado();
  [rio, herbario, cuaderno][formato]();
  caja(29, 621, 482, 0.7, linea);
  texto(vocab, 29, 647, '15px Georgia, serif', tinta, 'left', 186);
  if (floresTotal) florDorada(ctx, 229, 647, 6.5);
  texto(floresTexto, 244, 647, '15px Georgia, serif', tinta, 'left', 132);
  texto('加油', 450, 646, '20px ' + hanzi, rojo, 'right');
  texto('Jiāyóu', 458, 646, '17px Georgia, serif', jade);
  const resumen = items.map(
    (item) =>
      item.nivel +
      ', ' +
      item.cifra +
      ', ' +
      item.etapa +
      ', ' +
      item.flores +
      ' de ' +
      4 +
      ' flores'
  );
  tarjeta.setAttribute(
    'aria-label',
    [titulo, animal, cuenta, fuera, logro, vocab, floresTexto, ...resumen].filter(Boolean).join('. ')
  );
}
