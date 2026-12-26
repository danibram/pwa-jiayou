import type { Tree } from '../../utils/garden';
import { waters } from '../../data/waters';
import atlas from '../../assets/garden/stages.webp';
import bosque from '../../assets/garden/ancient.webp';
import joven from '../../assets/garden/young.webp';
import copa from '../../assets/garden/open.webp';
import maduro from '../../assets/garden/mature.webp';

interface Sheet {
  imagen: string;
  corte: [number, number, number, number];
  escala?: number;
  puntos: number[][];
  base: [number, number];
}
const images = new Map<string, HTMLImageElement>();
export function loadSheet(src: string) {
  let image = images.get(src);
  if (!image) {
    image = new Image();
    image.src = src;
    images.set(src, image);
  }
  return image;
}

export function pintarFlores(
  ctx: CanvasRenderingContext2D,
  puntos: number[][],
  cantidad: number,
  nivel: number,
  radio: number,
  apertura?: (i: number) => number
) {
  let semilla = (nivel + 1) * 7919;
  puntos.slice(0, cantidad).forEach(([x, y], i) => {
    semilla = (semilla * 48271) % 2147483647;
    const escala = (i % 2 === 0 ? 0.73 : 0.51) + 0.16 * (semilla / 2147483647);
    const progreso = apertura?.(i) ?? 1;
    if (progreso > 0) florDorada(ctx, x, y, radio * escala, progreso);
  });
}

function suave(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export function florDorada(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  apertura = 1
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  ctx.rotate(x * 0.3);
  if (apertura < 1) {
    ctx.globalAlpha *= suave(apertura / 0.22);
    const reflejo = ctx.createRadialGradient(0, 0, 0, 0, 0, 1.8);
    reflejo.addColorStop(0, `rgba(255,218,122,${0.27 * Math.sin(Math.PI * apertura)})`);
    reflejo.addColorStop(1, 'rgba(255,218,122,0)');
    ctx.fillStyle = reflejo;
    ctx.fillRect(-1.8, -1.8, 3.6, 3.6);
  }
  const oro = ctx.createRadialGradient(0, 0, 0.1, 0, 0, 1);
  oro.addColorStop(0, '#a2510f');
  oro.addColorStop(0.52, '#dda638');
  oro.addColorStop(1, '#f8e6a3');
  ctx.lineWidth = 0.09;
  ctx.strokeStyle = '#a06c2a';
  ctx.fillStyle = oro;
  for (let i = 0; i < 5; i++) {
    ctx.rotate((Math.PI * 2) / 5);
    ctx.beginPath();
    const t = suave((apertura - ((i * 3) % 5) * 0.045) / 0.82);
    const largo = 0.15 + 0.85 * t;
    ctx.ellipse(
      0,
      -0.56 * largo,
      0.39 * (0.28 + 0.72 * t * t),
      0.51 * largo,
      (1 - t) * 0.52,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 0.24, 0, Math.PI * 2);
  ctx.fillStyle = '#ffeb99';
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

const etapasDelArbol: Sheet[] = [
  {
    imagen: atlas,
    corte: [54, 117, 330, 264],
    escala: 0.67,
    puntos: [
      [91, 213],
      [231, 211],
      [65, 193],
      [267, 197],
    ],
    base: [144, 211],
  },
  {
    imagen: atlas,
    corte: [520, 117, 272, 265],
    escala: 0.76,
    puntos: [
      [93, 48],
      [183, 25],
      [74, 217],
      [207, 216],
    ],
    base: [126, 221],
  },
  {
    imagen: atlas,
    corte: [978, 54, 258, 342],
    escala: 0.84,
    puntos: [
      [121, 63],
      [77, 139],
      [155, 167],
      [85, 113],
    ],
    base: [118, 294],
  },
  {
    imagen: atlas,
    corte: [1387, 34, 306, 380],
    escala: 0.91,
    puntos: [
      [133, 54],
      [87, 161],
      [181, 101],
      [232, 188],
    ],
    base: [148, 329],
  },
];
const crecimiento: Sheet[][] = [
  [
    {
      imagen: joven,
      escala: 0.89,
      corte: [48, 60, 439, 405],
      base: [175, 372],
      puntos: [
        [208, 24],
        [81, 68],
        [350, 157],
        [260, 52],
        [206, 121],
        [404, 182],
      ],
    },
    {
      imagen: joven,
      escala: 0.89,
      corte: [555, 36, 381, 429],
      base: [190, 394],
      puntos: [
        [261, 24],
        [91, 175],
        [286, 148],
        [162, 69],
        [317, 66],
        [139, 194],
      ],
    },
    {
      imagen: joven,
      escala: 0.89,
      corte: [1040, 47, 454, 418],
      base: [176, 381],
      puntos: [
        [161, 25],
        [65, 81],
        [339, 161],
        [246, 71],
        [404, 212],
        [267, 188],
      ],
    },
    {
      imagen: joven,
      escala: 0.89,
      corte: [33, 618, 452, 338],
      base: [216, 302],
      puntos: [
        [207, 24],
        [70, 119],
        [390, 136],
        [301, 49],
        [116, 74],
        [319, 113],
      ],
    },
    {
      imagen: joven,
      escala: 0.89,
      corte: [542, 575, 408, 381],
      base: [311, 345],
      puntos: [
        [124, 25],
        [75, 120],
        [288, 94],
        [120, 186],
        [66, 44],
        [137, 100],
        [59, 211],
      ],
    },
    {
      imagen: joven,
      escala: 0.89,
      corte: [1063, 540, 412, 415],
      base: [163, 382],
      puntos: [
        [213, 25],
        [71, 155],
        [299, 193],
        [151, 95],
        [264, 52],
        [226, 112],
        [351, 208],
      ],
    },
  ],
  [
    {
      imagen: copa,
      escala: 0.94,
      corte: [32, 60, 458, 410],
      base: [160, 342],
      puntos: [
        [222, 23],
        [99, 86],
        [372, 172],
        [278, 45],
        [284, 136],
        [176, 64],
        [320, 78],
        [53, 97],
      ],
    },
    {
      imagen: copa,
      escala: 0.94,
      corte: [560, 35, 395, 439],
      base: [202, 372],
      puntos: [
        [251, 26],
        [102, 168],
        [287, 146],
        [164, 69],
        [327, 64],
        [191, 109],
        [49, 186],
        [155, 181],
      ],
    },
    {
      imagen: copa,
      escala: 0.94,
      corte: [1038, 48, 458, 422],
      base: [193, 354],
      puntos: [
        [174, 24],
        [78, 95],
        [338, 156],
        [252, 82],
        [110, 43],
        [396, 217],
        [266, 181],
        [412, 181],
      ],
    },
    {
      imagen: copa,
      escala: 0.94,
      corte: [22, 609, 471, 355],
      base: [221, 293],
      puntos: [
        [242, 23],
        [59, 122],
        [380, 130],
        [302, 43],
        [114, 78],
        [195, 61],
        [321, 114],
        [253, 59],
      ],
    },
    {
      imagen: copa,
      escala: 0.94,
      corte: [545, 573, 453, 391],
      base: [318, 329],
      puntos: [
        [150, 26],
        [78, 128],
        [258, 78],
        [122, 187],
        [79, 52],
        [146, 108],
        [210, 42],
        [73, 208],
      ],
    },
    {
      imagen: copa,
      escala: 0.94,
      corte: [1051, 541, 448, 433],
      base: [197, 365],
      puntos: [
        [234, 26],
        [86, 145],
        [329, 185],
        [172, 84],
        [255, 105],
        [385, 199],
        [264, 184],
        [69, 159],
      ],
    },
  ],
  [
    {
      imagen: maduro,
      escala: 0.97,
      corte: [25, 49, 485, 424],
      base: [170, 354],
      puntos: [
        [235, 32],
        [100, 89],
        [405, 179],
        [295, 48],
        [183, 72],
        [308, 139],
        [340, 83],
        [55, 106],
      ],
    },
    {
      imagen: maduro,
      escala: 0.97,
      corte: [531, 27, 450, 450],
      base: [232, 381],
      puntos: [
        [285, 28],
        [119, 165],
        [323, 151],
        [171, 78],
        [369, 71],
        [219, 115],
        [66, 196],
        [176, 179],
      ],
    },
    {
      imagen: maduro,
      escala: 0.97,
      corte: [1021, 38, 500, 434],
      base: [209, 365],
      puntos: [
        [189, 25],
        [88, 102],
        [349, 153],
        [280, 88],
        [112, 54],
        [419, 229],
        [286, 185],
        [434, 184],
      ],
    },
    {
      imagen: maduro,
      escala: 0.97,
      corte: [4, 584, 513, 384],
      base: [241, 319],
      puntos: [
        [257, 28],
        [78, 148],
        [416, 155],
        [333, 48],
        [141, 98],
        [211, 72],
        [346, 141],
        [291, 79],
      ],
    },
    {
      imagen: maduro,
      escala: 0.97,
      corte: [519, 555, 488, 415],
      base: [369, 347],
      puntos: [
        [189, 32],
        [91, 149],
        [312, 94],
        [132, 213],
        [106, 64],
        [184, 123],
        [239, 61],
        [77, 229],
      ],
    },
    {
      imagen: maduro,
      escala: 0.97,
      corte: [1031, 524, 494, 454],
      base: [202, 384],
      puntos: [
        [253, 29],
        [103, 149],
        [349, 194],
        [189, 93],
        [282, 125],
        [424, 215],
        [289, 196],
        [64, 169],
      ],
    },
  ],
];
const milenarios: (Sheet & { sello: [number, number] })[] = [
  {
    imagen: atlas,
    corte: [1290, 475, 484, 370],
    escala: 1,
    puntos: [
      [201, 35],
      [83, 90],
      [396, 184],
      [284, 64],
    ],
    base: [161, 313],
    sello: [357, 205],
  },
  {
    imagen: bosque,
    corte: [540, 24, 445, 456],
    base: [219, 389],
    sello: [329, 175],
    puntos: [
      [278, 32],
      [94, 178],
      [342, 161],
      [171, 81],
    ],
  },
  {
    imagen: bosque,
    corte: [1030, 36, 487, 436],
    base: [214, 372],
    sello: [410, 237],
    puntos: [
      [179, 33],
      [78, 104],
      [362, 161],
      [309, 93],
    ],
  },
  {
    imagen: bosque,
    corte: [5, 590, 509, 379],
    base: [244, 315],
    sello: [399, 172],
    puntos: [
      [252, 32],
      [77, 139],
      [418, 144],
      [338, 64],
    ],
  },
  {
    imagen: bosque,
    corte: [530, 560, 469, 405],
    base: [301, 337],
    sello: [116, 229],
    puntos: [
      [179, 31],
      [84, 144],
      [289, 88],
      [142, 197],
    ],
  },
  {
    imagen: bosque,
    corte: [1040, 527, 487, 453],
    base: [202, 387],
    sello: [350, 228],
    puntos: [
      [255, 30],
      [88, 158],
      [342, 192],
      [200, 94],
    ],
  },
];
export function fichaBotanica(etapa: number, sitio: number) {
  if (etapa < 4) return etapasDelArbol[etapa];
  if (etapa === 7) return milenarios[sitio];
  return crecimiento[etapa - 4][sitio];
}

const recortes = new Map<string, HTMLCanvasElement>();

function ilustracion(etapa: number, sitio: number, noche: boolean, jardin: boolean) {
  const clave = [etapa, etapa >= 4 ? sitio : 0, noche, jardin].join();
  if (recortes.has(clave)) return recortes.get(clave)!;
  const ficha = fichaBotanica(etapa, sitio);
  const [x, y, w, h] = ficha.corte;
  const hoja = document.createElement('canvas');
  hoja.width = w;
  hoja.height = h;
  const ctx = hoja.getContext('2d')!;
  ctx.drawImage(loadSheet(ficha.imagen), x, y, w, h, 0, 0, w, h);
  const imagen = ctx.getImageData(0, 0, w, h);
  const pixels = imagen.data;
  const tono = noche ? [0.76, 0.84, 0.93] : [0.97, 0.97, 0.97];
  const luz = noche ? [10, 19, 25] : [0, 0, 0];
  const contraste = jardin ? (etapa < 5 ? 1.24 : noche ? 1 : 1.1) : 1;
  for (let i = 0; i < pixels.length; i += 4) {
    const tinta = 248 - Math.min(pixels[i], pixels[i + 1], pixels[i + 2]);
    const opacidad = Math.max(0, Math.min(1, tinta / 82));
    pixels[i + 3] = 255 * opacidad;
    if (!opacidad) continue;
    for (let canal = 0; canal < 3; canal++) {
      const color = 248 - (248 - pixels[i + canal]) / opacidad;
      const valor = noche ? color * contraste : 245 - (245 - color) * contraste;
      pixels[i + canal] = valor * tono[canal] + luz[canal];
    }
  }
  ctx.putImageData(imagen, 0, 0);
  recortes.set(clave, hoja);
  return hoja;
}

export function colgarSello(ctx: CanvasRenderingContext2D, sitio: number, lado: number) {
  ctx.save();
  ctx.translate(...milenarios[sitio].sello);
  ctx.strokeStyle = '#753c23';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, -5);
  ctx.lineTo(0, 23);
  ctx.stroke();
  ctx.fillStyle = '#9f3828';
  ctx.beginPath();
  ctx.roundRect(-lado / 2, 19, lado, lado, 6);
  ctx.fill();
  ctx.strokeStyle = '#e3bd75';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fff3d4';
  ctx.font = lado * 0.88 + 'px "WenKai General", "WenKai HSK", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(waters[sitio].glyph, 0, 20 + lado / 2);
  ctx.restore();
}

function tablilla(ctx: CanvasRenderingContext2D, sitio: number) {
  ctx.save();
  ctx.translate(...milenarios[sitio].sello);
  const tam = milenarios[sitio].base[1] / 234;
  ctx.scale(tam, tam);
  function linea(d: string, color: string | CanvasGradient, grosor = 1) {
    ctx.strokeStyle = color;
    ctx.lineWidth = grosor;
    ctx.stroke(new Path2D(d));
  }
  function fondo(d: string, color: string | CanvasGradient) {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(d));
  }
  function ovalo(
    x: number,
    y: number,
    rx: number,
    ry: number,
    angulo: number,
    color: string | CanvasGradient
  ) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angulo, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const rojo = '#a1271d';
  const oro = '#f9d789';
  const papel = '#fff6da';
  const hilo = 'M-4 -3 Q-5 3 0 10 Q5 3 4 -3 M0 10 V21';
  linea(hilo, '#632615', 2.8);
  linea(hilo, '#de5030', 1.4);
  ctx.translate(0, 15);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.rotate(-0.05);
  linea('M0 43V58', rojo, 2.2);
  for (let i = -3; i <= 3; i++) {
    linea('M0 55 Q' + i + ' 62 ' + (i * 1.7 - 1) + ' 72', i % 2 ? '#9a271a' : '#dc4a23', 1.7);
  }
  ovalo(0, 55, 3.8, 4.2, 0, rojo);
  linea('M-3 58H3', oro, 1.8);
  const placa = 'M-11 0 H11 L18 7 V44 L14 48 H-14 L-18 44 V7 Z';
  fondo(placa, rojo);
  linea(placa, '#652518', 1.6);
  linea('M-10 2 H10 L16 8 V43 L13 46 H-13 L-16 43 V8 Z', oro, 1.1);
  ovalo(0, 4, 2.1, 2.1, 0, oro);
  ovalo(0, 4, 1.2, 1.2, 0, '#742018');
  linea('M0 -4V4', '#d74924', 1.3);
  ctx.fillStyle = papel;
  ctx.font = '20px "WenKai General", "WenKai HSK", serif';
  ctx.fillText(waters[sitio].glyph, 0, 16);
  ctx.fillText('树', 0, 35);
  ctx.restore();
}

function dorarAgujas(
  ctx: CanvasRenderingContext2D,
  etapa: number,
  mechones: number,
  puntos: number[][]
) {
  if (!mechones || etapa < 3 || etapa === 7) return;
  const grupos =
    etapa === 3
      ? [
          [49, 153],
          [210, 80],
          [226, 179],
          [130, 73],
        ]
      : puntos;
  ctx.lineWidth = 1.35;
  for (let i = 0; i < mechones; i++) {
    const [x, y] = grupos[i % grupos.length];
    const fila = Math.floor(i / grupos.length) % 5;
    ctx.save();
    ctx.translate(x + [-13, 14, 0, 22, -21][fila], y + [9, 10, 4, 6, 6][fila]);
    for (let j = 0; j < 9; j++) {
      const a = 0.28 * j - 1.12;
      const r = 10 + ((j * 13 + i) % 8);
      ctx.strokeStyle = j % 3 ? '#d6922d' : '#ffeb9b';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(3 * Math.sin(a), -6, r * Math.sin(a), -r * Math.cos(a));
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function pintarBruma(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  ancho: number,
  alto: number,
  noche: boolean
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(ancho / 100, alto / 80);
  const tinta = noche ? '#b5d4ce' : '#406960';
  const laderas = [
    'M5 51Q18 49 32 32T44 30Q51 17 58 31T94 51Z',
    'M8 62Q20 57 29 44T43 41Q48 38 53 46T85 62Z',
    'M36 67Q53 62 65 48T78 48Q83 57 96 67Z',
  ];
  laderas.forEach((trazo, i) => {
    const velo = ctx.createLinearGradient(0, 20 + i * 10, 0, 50 + i * 8);
    velo.addColorStop(0, tinta);
    velo.addColorStop(1, tinta + '00');
    ctx.globalAlpha = 0.32 + i * 0.14;
    ctx.fillStyle = velo;
    ctx.fill(new Path2D(trazo));
  });
  ctx.restore();
}

export function treeHeight(etapa: number, jardin: boolean) {
  return jardin
    ? [53, 93, 123, 156, 178, 200, 219, 239][etapa]
    : [94, 132, 158, 178, 195, 214, 230, 248][etapa];
}

export function drawTree(
  canvas: HTMLCanvasElement,
  tree: Tree,
  noche: boolean,
  paisaje: boolean | 'jardin',
  cielo = tree.stage,
  nuevas = 0
) {
  const { stage: etapa, needles: mechones, growth: fraccion, flowers: cantidadFlores } = tree;
  const sitio = tree.water.level - 1;
  if (etapa !== null && !loadSheet(fichaBotanica(etapa, sitio).imagen).naturalWidth) return;
  const ctx = canvas.getContext('2d')!;
  const escala = canvas.width / 400;
  ctx.setTransform(escala, 0, 0, escala, 0, 0);
  ctx.clearRect(0, 0, 400, 310);
  ctx.imageSmoothingQuality = 'high';
  const jardin = paisaje === 'jardin';
  const detalle = paisaje === true;
  if (etapa === null && !detalle) {
    if (!jardin) pintarBruma(ctx, 0, 0, 400, 310, noche);
    return;
  }
  const tinta = '#182f2b';
  const luz = '#e5bc7b';

  function fondo(d: string, color: string | CanvasGradient) {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(d));
  }
  function ovalo(
    x: number,
    y: number,
    rx: number,
    ry: number,
    angulo: number,
    color: string | CanvasGradient
  ) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angulo, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (detalle) {
    const disco: Sheet['corte'] =
      cielo !== null && cielo >= 6 ? [41, 37, 19, 19] : [58, 44, 21, 21];
    ovalo(...disco, 0, noche ? '#ffe4a8' : '#ca4931d9');
    for (const [x, y, t] of [
      [95, 34, 0.85],
      [111, 23, 0.65],
      [89, 15, 0.48],
    ]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(t, t);
      fondo('M-11 -3 Q-4 -3 0 1 Q4 -5 11 -6 Q4 -3 0 4 Q-4 0 -11 -3', noche ? luz : tinta);
      ctx.restore();
    }
  }
  if (etapa === null) return;
  const hoja = ilustracion(etapa, sitio, noche, jardin);
  const {
    corte: [, , w, h],
    escala: escalaFicha = 1,
    puntos,
    base: [raiz, suelo],
  } = fichaBotanica(etapa, sitio);
  const altura = treeHeight(etapa, jardin);
  const aumento = etapa >= 3 && etapa < 7 ? 1 + fraccion * 0.055 : 1;
  const k = paisaje
    ? Math.min((altura * aumento) / suelo, 388 / w, 49 / (h - suelo))
    : Math.min(375 / w, 294 / h) * escalaFicha;
  const invertido = jardin && etapa < 4 && sitio % 2 === 1;
  const base = paisaje ? 260 : 154 + (suelo - h / 2) * k;
  const centro = jardin ? Math.min(194 / k, Math.max(w - 194 / k, raiz)) : w / 2;
  ctx.save();
  ctx.translate(200, base);
  ctx.scale(invertido ? -k : k, k);
  ctx.translate(-centro, -suelo);
  if (paisaje) {
    ctx.save();
    ctx.translate(raiz, suelo + (jardin ? 9 : 5));
    ctx.scale(1, jardin ? 0.19 : 0.15);
    const radio = etapa > 5 ? 165 : 129;
    const sombra = ctx.createRadialGradient(0, 0, 0, 0, 0, radio);
    sombra.addColorStop(0, noche ? '#021e25ce' : '#524d2f93');
    if (jardin) sombra.addColorStop(0.48, noche ? '#02181885' : '#4142226b');
    sombra.addColorStop(1, '#354b3200');
    ovalo(0, 0, radio, radio, 0, sombra);
    ctx.restore();
  }
  if (jardin) {
    ctx.save();
    ctx.shadowColor = noche ? '#021b22' : '#2c3929';
    ctx.shadowBlur = escala * (etapa < 5 ? 2.6 : 4);
    ctx.shadowOffsetY = escala * 1.25;
    ctx.drawImage(hoja, 0, 0);
    ctx.restore();
  }
  ctx.drawImage(hoja, 0, 0);
  dorarAgujas(ctx, etapa, mechones, puntos);
  const radioFlor = w * (detalle ? 0.034 : 0.043);
  const abiertas = cantidadFlores - nuevas;
  pintarFlores(ctx, puntos, abiertas, sitio, radioFlor);
  const posicion = nuevas ? ctx.getTransform() : undefined;
  if (etapa === 7) {
    if (detalle) tablilla(ctx, sitio);
    else colgarSello(ctx, sitio, jardin ? 57 / k : 51 / k);
  }
  ctx.restore();
  if (posicion) {
    return (target: CanvasRenderingContext2D, apertura: (index: number) => number) => {
      target.save();
      target.setTransform(posicion);
      pintarFlores(target, puntos, cantidadFlores, sitio, radioFlor, (i) =>
        i < abiertas ? 0 : apertura(i - abiertas)
      );
      target.restore();
    };
  }
}
