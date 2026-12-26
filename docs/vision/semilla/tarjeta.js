const animales = [
  ['Rata', '鼠', 'Shǔ'],
  ['Buey', '牛', 'Niú'],
  ['Tigre', '虎', 'Hǔ'],
  ['Conejo', '兔', 'Tù'],
  ['Dragón', '龙', 'Lóng'],
  ['Serpiente', '蛇', 'Shé'],
  ['Caballo', '马', 'Mǎ'],
  ['Cabra', '羊', 'Yáng'],
  ['Mono', '猴', 'Hóu'],
  ['Gallo', '鸡', 'Jī'],
  ['Perro', '狗', 'Gǒu'],
  ['Cerdo', '猪', 'Zhū'],
];
const dialogo = buscar('compartir');
const tarjeta = buscar('tarjeta');
const estado = buscar('estado');
const firma = buscar('firma');
const enviar = buscar('enviar');
const descargar = buscar('descargar');
let elegido = 4;
let archivo;
let edicion = 0;
const iconos = animales.map(([nombre, signo, lectura], i) => {
  const b = document.createElement('button');
  b.innerHTML = '<canvas width="180" height="120" aria-hidden="true"></canvas>' + nombre;
  b.title = signo + ' · ' + lectura;
  b.onclick = () => {
    elegido = i;
    actualizarTarjeta();
  };
  buscar('animales').append(b);
  return b;
});

let fondos;
function cargarFondos() {
  return Promise.all([
    ...fondosDelRio.map(async (src) => {
      const fondo = new Image();
      fondo.src = src;
      await fondo.decode();
      return fondo;
    }),
    herbarioListo,
  ]).then((hojas) => {
    iconos.forEach((b, i) => dibujarRio(b.firstChild, hojas, i, 180, 120));
    return hojas;
  });
}
function dibujarRio(destino, hojas, i, ancho, alto) {
  const hoja = hojas[Math.floor(i / 6)];
  const columna = i % 2,
    fila = Math.floor((i % 6) / 2);
  const w = hoja.naturalWidth / 2,
    h = hoja.naturalHeight / 3;
  destino
    .getContext('2d')
    .drawImage(hoja, columna * w + 2, fila * h + 2, w - 4, h - 4, 0, 0, ancho, alto);
}

const disenos = Array.from(buscar('disenos').children);
const formatos = ['rio', 'herbario', 'cuaderno'];
let formato = 0;
disenos.forEach((boton, i) => {
  boton.onclick = () => {
    formato = i;
    disenos.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
    actualizarTarjeta();
  };
});

function especie(ctx, item, x, y, ancho, alto) {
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
  ctx.drawImage(ficha.imagen, sx, sy, w, h, 0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  const radio = Math.max(3.8 / k, w * 0.043);
  pintarFlores(ctx, puntos, item.flores, item.i, radio);
  if (item.paso === 7) colgarSello(ctx, item.i, Math.max(61, 10 / k));
  ctx.restore();
}

function ilustrarTarjeta(hojas) {
  const ctx = tarjeta.getContext('2d');
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  const jade = '#234945',
    rojo = '#9b392b',
    tinta = '#213d39',
    papel = '#f6ead3',
    linea = '#bba77d';
  const hanzi = 'Wenkai, HskKai, serif';
  const [animal, signo, lectura] = animales[elegido];
  const alias = firma.value.trim().replace(/\s+/gu, ' ');
  const titulo = alias ? 'El jardín de ' + alias : 'Mi jardín';
  const total = cuentas.reduce((a, b) => a + b, 0);
  const items = cuentas.map((n, i) => {
    const paso = porDescubrir(i) ? null : fase(n, totales[i]);
    return {
      i,
      paso,
      etapa: nombreEtapa(i),
      nivel: 'HSK ' + (i + 1),
      cifra: n + ' / ' + totales[i],
      porcion: n / totales[i],
      flores: flores(i),
      color: paso === 7 ? rojo : tinta,
    };
  });
  const milenarios = items.filter((a) => a.paso === 7).length;
  const brotes = cuentas.filter((n) => n > 0).length;
  const semillas = items.filter((a) => a.paso === 0).length;
  const logro = milenarios
    ? milenarios + (milenarios === 1 ? ' pino milenario' : ' pinos milenarios')
    : brotes
      ? brotes + (brotes === 1 ? ' semilla germinada' : ' semillas germinadas')
      : semillas
        ? semillas + (semillas === 1 ? ' semilla' : ' semillas')
        : 'Por descubrir';
  const palabrasTotal = palabras.reduce((a, b) => a + b, 0);
  const floresTotal = items.reduce((s, item) => s + item.flores, 0);
  const vocab =
    palabrasTotal + (palabrasTotal === 1 ? ' palabra recordada' : ' palabras recordadas');
  const floresTexto = floresTotal + (floresTotal === 1 ? ' flor dorada' : ' flores doradas');
  const unidad = total === 1 ? 'carácter escrito' : 'caracteres escritos';
  const cuenta = total + ' ' + unidad + ' de memoria';

  function texto(t, x, y, fuente, color = jade, alinear = 'left', max = 450) {
    ctx.fillStyle = color;
    ctx.font = fuente;
    ctx.textAlign = alinear;
    ctx.textBaseline = 'middle';
    ctx.fillText(String(t), x, y, max);
  }
  function caja(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function sello(x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.048);
    ctx.strokeStyle = rojo;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-17, -17, 34, 34, 4);
    ctx.stroke();
    texto(signo, 0, 1, '29px ' + hanzi, rojo, 'center');
    ctx.restore();
  }
  function barra(item, x, y, w) {
    caja(x, y, w, 3, '#dfd2b7');
    caja(x, y, w * item.porcion, 3, item.paso === 7 ? rojo : '#488070');
  }
  const seda = ctx.createLinearGradient(0, formato === 0 ? 360 : 220, 0, 675);
  seda.addColorStop(0, papel);
  seda.addColorStop(0.59, '#fbf2df');
  seda.addColorStop(1, '#f1e2c6');
  caja(0, 0, 540, 675, seda);
  let seed = 5;
  for (let i = 0; i < 26800; i++) {
    seed = (seed * 16807) % 2147483647;
    const x = seed % 540;
    seed = (seed * 16807) % 2147483647;
    caja(x, seed % 675, 1.3, 0.65, i % 2 ? '#69461b0e' : '#ffffff41');
  }

  function rio() {
    dibujarRio(tarjeta, hojas, elegido, 540, 360);
    const bruma = ctx.createLinearGradient(0, 273, 0, 360);
    bruma.addColorStop(0, '#f6ead300');
    bruma.addColorStop(0.48, '#f6ead353');
    bruma.addColorStop(0.91, papel);
    caja(0, 273, 540, 88, bruma);
    texto(titulo, 29, 351, '33px Georgia, Wenkai, HskKai, serif', tinta, 'left', 310);
    texto(animal, 464, 343, '18px Georgia, serif', tinta, 'right');
    texto(lectura, 464, 363, 'italic 14px Georgia, serif', jade, 'right');
    sello(490, 352);
    texto(cuenta, 30, 392, '16px Georgia, serif', jade, 'left', 277);
    texto(logro, 509, 392, 'italic 16px Georgia, serif', jade, 'right', 185);
    caja(30, 412, 480, 0.8, linea);
    caja(270, 427, 0.6, 183, '#d7c6a5');
    items.forEach((item) => {
      const x = 24 + 251 * (item.i % 2),
        y = 418 + 67 * Math.floor(item.i / 2);
      especie(ctx, item, x, y + 1, 79, 61);
      texto(item.nivel, x + 85, y + 16, '600 13px system-ui');
      texto(item.cifra, x + 233, y + 16, '13px system-ui', '#495951', 'right');
      texto(item.etapa, x + 85, y + 37, '17px Georgia, serif', item.color, 'left', 149);
      barra(item, x + 85, y + 52, 148);
    });
  }

  function herbario() {
    ctx.save();
    ctx.translate(212, 0);
    dibujarRio(tarjeta, hojas, elegido, 328, 218);
    const niebla = ctx.createLinearGradient(0, 0, 46, 0);
    niebla.addColorStop(0, papel);
    niebla.addColorStop(1, '#f6ead300');
    caja(0, 0, 46, 218, niebla);
    const orilla = ctx.createLinearGradient(0, 176, 0, 218);
    orilla.addColorStop(0, '#f6ead300');
    orilla.addColorStop(1, papel);
    caja(0, 176, 328, 43, orilla);
    ctx.restore();
    texto(titulo, 26, 34, '27px Georgia, Wenkai, HskKai, serif', tinta, 'left', 202);
    texto(total, 24, 90, '54px Georgia, serif', jade, 'left', 184);
    texto(unidad, 27, 128, '17px Georgia, serif');
    texto('de memoria', 27, 149, '17px Georgia, serif');
    sello(45, 192);
    texto(animal + ' · ' + lectura, 75, 193, 'italic 16px Georgia, serif', tinta, 'left', 141);
    caja(28, 224, 484, 0.8, linea);
    items.forEach((item) => {
      const x = 105 + 165 * (item.i % 3),
        y = 235 + 179 * Math.floor(item.i / 3);
      especie(ctx, item, x - 72, y, 144, 99);
      texto(item.etapa, x, y + 115, '18px Georgia, serif', item.color, 'center', 152);
      texto(item.nivel + '   ·   ' + item.cifra, x, y + 139, '13px system-ui', jade, 'center', 151);
      barra(item, x - 60, y + 155, 120);
    });
    texto(logro, 270, 603, 'italic 18px Georgia, serif', jade, 'center');
  }

  function cuaderno() {
    ctx.save();
    ctx.beginPath();
    ctx.arc(136, 128, 100, 0, Math.PI * 2);
    ctx.clip();
    const centro = [0.35, 0.67, 0.34, 0.36, 0.48, 0.67, 0.66, 0.36, 0.36, 0.65, 0.34, 0.67][
      elegido
    ];
    ctx.translate(136 - centro * 303, 27);
    dibujarRio(tarjeta, hojas, elegido, 303, 202);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(136, 128, 105, 0, Math.PI * 2);
    ctx.strokeStyle = linea;
    ctx.lineWidth = 0.85;
    ctx.stroke();
    sello(212, 206);
    texto(titulo, 266, 52, '27px Georgia, Wenkai, HskKai, serif', tinta, 'left', 249);
    texto(animal + ' · ' + lectura, 267, 84, 'italic 16px Georgia, serif', rojo);
    texto(total, 265, 131, '49px Georgia, serif', jade, 'left', 218);
    texto(unidad + ' de memoria', 267, 171, '16px Georgia, serif', tinta, 'left', 248);
    texto(logro, 267, 204, 'italic 17px Georgia, serif');
    caja(31, 250, 478, 0.8, linea);
    items.forEach((item) => {
      const x = 111,
        y = 256 + 60 * item.i;
      especie(ctx, item, 30, y + 1, 69, 55);
      texto(item.nivel, x, y + 20, '600 14px system-ui');
      texto(item.etapa, 182, y + 20, '17px Georgia, serif', item.color);
      texto(item.cifra, 507, y + 20, '14px system-ui', jade, 'right');
      barra(item, x, y + 39, 396);
    });
  }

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
      maxFlores +
      ' flores'
  );
  tarjeta.setAttribute(
    'aria-label',
    [titulo, animal, cuenta, logro, vocab, floresTexto, ...resumen].join('. ')
  );
}

async function actualizarTarjeta() {
  const version = ++edicion;
  estado.textContent = '';
  archivo = null;
  descargar.disabled = enviar.disabled = true;
  iconos.forEach((b, i) => b.setAttribute('aria-pressed', String(i === elegido)));
  try {
    fondos ??= cargarFondos();
    const [hojas] = await Promise.all([fondos, document.fonts.ready]);
    if (version !== edicion) return;
    ilustrarTarjeta(hojas);
    tarjeta.toBlob((blob) => {
      if (version !== edicion) return;
      if (!blob) {
        estado.textContent = 'No se pudo crear el PNG.';
        return;
      }
      archivo = new File([blob], 'Jiayou-' + formatos[formato] + '.png', { type: 'image/png' });
      descargar.disabled = false;
      enviar.hidden = !(navigator.share && navigator.canShare?.({ files: [archivo] }));
      enviar.disabled = false;
    }, 'image/png');
  } catch {
    fondos = null;
    estado.textContent = 'No se pudo preparar la tarjeta. Prueba a abrirla de nuevo.';
  }
}
buscar('abrir-tarjeta').onclick = () => {
  dialogo.showModal();
  dialogo.scrollTop = 0;
  actualizarTarjeta();
};
buscar('cerrar').onclick = () => dialogo.close();
firma.oninput = actualizarTarjeta;
descargar.onclick = () => {
  if (!archivo) return;
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement('a');
  enlace.download = archivo.name;
  enlace.href = url;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
};
enviar.onclick = async () => {
  if (!archivo) return;
  try {
    await navigator.share({ files: [archivo] });
  } catch (error) {
    if (error.name !== 'AbortError')
      estado.textContent = 'No se pudo compartir. Puedes descargar el PNG.';
  }
};
