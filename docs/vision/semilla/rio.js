const rio = buscar('rio');
const panel = buscar('panel');
const contenido = buscar('contenido');
const quieto = matchMedia('(prefers-reduced-motion: reduce)');
const sitios = [
  [15.5, 24.7, 22],
  [30, 37.2, 24],
  [58.5, 45, 26],
  [83.5, 55.8, 28],
  [27, 56.9, 30],
  [77.5, 29.8, 25],
];
const suma = (lista) => lista.reduce((a, b) => a + b, 0);
const claro = (n, total) => (n ? 0.2 + 0.8 * Math.sqrt(n / total) : 0);
const gruposNubes = bancos.map((grupo, i) =>
  grupo.map(([x, y, w, h], j) => {
    const nube = document.createElement('i');
    nube.style.left = x + '%';
    nube.style.top = y + '%';
    nube.style.width = w + '%';
    nube.style.height = h + '%';
    nube.style.animationDelay = -(i * 7 + j * 11 + 3) + 's';
    nube.style.animationDuration = 13 + ((i * 3 + j * 5) % 9) + 's';
    nube.style.animationDirection = j ? 'alternate-reverse' : 'alternate';
    buscar('niebla').append(nube);
    return nube;
  })
);
const brumas = niveles.map((boton, i) => {
  const [x, y, w] = sitios[i];
  boton.style.cssText = 'left:' + x + '%;top:' + y + '%;--ancho:' + w + '%';
  const bruma = document.createElement('i');
  bruma.style.left = x + '%';
  bruma.style.top = y + '%';
  bruma.style.width = w * 2.4 + '%';
  bruma.style.animationDelay = -(i * 13 + 5) + 's';
  buscar('bruma').append(bruma);
  return bruma;
});
const luciernagas = [...buscar('luciernagas').children];
const orillas = [
  [38, 27],
  [70, 38],
  [39, 52],
];
function situarLuciernaga(i, vuelta = 0) {
  const pendientes = [0, 5, 4, 1, 3, 2].filter(porDescubrir);
  const ruta = pendientes.filter((_, j) => j % luciernagas.length === i);
  const pareja = pendientes.length === 1 && i === 1;
  const destino = pareja ? pendientes[0] : ruta.length ? ruta[vuelta % ruta.length] : null;
  let [x, y] = orillas[i];
  if (destino !== null) {
    const [cx, cy] = sitios[destino];
    x = cx + (cx < 50 ? 1 : -1) * (pareja ? -6 : 5);
    y = cy - (pareja ? 4.2 : 2.4);
  }
  luciernagas[i].style.left = x + '%';
  luciernagas[i].style.top = y + '%';
  const envergadura = [13.5, 13, 15][i] + (y - 38) * 0.04;
  luciernagas[i].querySelector('svg').style.width = envergadura + 'px';
}
luciernagas.forEach((luz, i) => {
  let vuelta = 0;
  luz.addEventListener('animationiteration', (e) => {
    if (e.animationName === 'destello') situarLuciernaga(i, ++vuelta);
  });
});
function guiarLuciernagas() {
  luciernagas.forEach((luz, i) => {
    if (!luz.style.left || quieto.matches || !conjunto) situarLuciernaga(i);
  });
}
quieto.addEventListener('change', guiarLuciernagas);
let tipo = 'caracteres';
let volver;
let enTransito = false;
let focoAnterior;
function actualizarRio() {
  jardin.classList.toggle('cerca', conjunto && cerca);
  guiarLuciernagas();
  buscar('vistas').max = vocabulario[nivel];
  buscar('vistas').value = vistas[nivel];
  buscar('cuantas-vistas').value = vistas[nivel] + ' / ' + vocabulario[nivel];
  gruposNubes.forEach((grupo, i) => {
    const fina = claro(vistas[i], vocabulario[i]);
    const abierta = claro(palabras[i], vocabulario[i]);
    const primerasRamas = etapas(totales[i])[3];
    const primerosPasos = Math.max(0, 1 - Math.sqrt(cuentas[i] / primerasRamas));
    brumas[i].classList.toggle('densa', porDescubrir(i));
    brumas[i].style.opacity = primerosPasos * (1 - abierta);
    grupo.forEach((n, j) => {
      n.style.opacity = (j ? 0.54 : 0.73) * (1 - 0.45 * fina) * (1 - abierta);
      n.style.translate = -50 + (j ? 1 : -1) * (10 * fina + 55 * abierta) + '% -50%';
    });
    niveles[i].inert = conjunto && cerca;
  });
  const [x, y] = sitios[nivel];
  for (const [s, sufijo] of [
    [2, ''],
    [3.4, '2'],
  ]) {
    const mover = (p, destino) => Math.min(0, Math.max(100 - 100 * s, destino - p * s)) + '%';
    rio.style.setProperty('--tx' + sufijo, mover(x, 50));
    rio.style.setProperty('--ty' + sufijo, mover(y, 44));
  }
  const fin = palabras[nivel] === vocabulario[nivel];
  const total = suma(cuentas);
  buscar('hoy').textContent =
    total === suma(totales)
      ? 'Tus seis pinos son milenarios.'
      : total === 0 && !suma(vistas)
        ? 'Elige un nivel para descubrir tu primera semilla.'
        : '';
  buscar('hoy').hidden = !buscar('hoy').textContent;
  buscar('titulo-agua').textContent =
    pinos[nivel].signo + '  ' + pinos[nivel].agua + ' · HSK ' + (nivel + 1);
  buscar('dato-agua').textContent =
    vistas[nivel] +
    ' de ' +
    vocabulario[nivel] +
    (vistas[nivel] === 1 ? ' vista · ' : ' vistas · ') +
    palabras[nivel] +
    (palabras[nivel] === 1 ? ' recordada' : ' recordadas');
  const inicio = fin ? 0 : palabras[nivel];
  const lote = listas[nivel].slice(inicio, inicio + 3);
  buscar('muestra').textContent = lote.map((w) => w[0]).join('　');
  const accion = fin ? 'Repasar' : vistas[nivel] ? 'Seguir en' : 'Empezar';
  buscar('seguir').firstChild.textContent = accion + ' HSK ' + (nivel + 1);
  buscar('seguir').lastChild.textContent =
    lote.length === 1 ? '1 palabra' : lote.length + ' palabras';
  if (panel.dataset.vista === 'cifras') dibujarCifras();
}
function abrirAgua() {
  cerca = true;
  actualizar();
  buscar('titulo-agua').focus({ preventScroll: true });
}
function mostrarPanel(id, titulo, regreso) {
  if (panel.hidden) focoAnterior = document.activeElement;
  volver = regreso;
  panel.hidden = false;
  panel.dataset.vista = id;
  for (const el of jardin.children) if (el !== panel && el.id !== 'cortina') el.inert = true;
  contenido.replaceChildren();
  panel.scrollTop = 0;
  buscar('titulo-panel').textContent = titulo;
  buscar('titulo-panel').focus({ preventScroll: true });
}
function cerrarPanel() {
  if (panel.hidden) return;
  panel.hidden = true;
  delete panel.dataset.vista;
  contenido.replaceChildren();
  for (const el of jardin.children) el.inert = false;
  volver = null;
  focoAnterior?.focus({ preventScroll: true });
}
buscar('atras').onclick = () => (volver ? volver() : cerrarPanel());
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  if (!panel.hidden) buscar('atras').click();
  else if (cerca || !conjunto) buscar('todos').click();
});
function crearBoton(texto, accion, clase = '') {
  const b = document.createElement('button');
  b.className = clase;
  b.textContent = texto;
  b.onclick = accion;
  return b;
}
function dibujarCifras() {
  const anterior = contenido.querySelector(':focus')?.id;
  const esPalabra = tipo === 'palabras';
  const datos = esPalabra ? palabras : cuentas;
  const metas = esPalabra ? vocabulario : totales;
  const recordadas = suma(palabras);
  const escritos = suma(cuentas);
  const abiertas = suma(totales.map((_, i) => flores(i)));
  contenido.innerHTML =
    '<div class="resumen" role="group" aria-label="Qué ver"></div><h3>Progreso por nivel</h3><div id="filas"></div><div class="bloque" id="desglose"></div>';
  const tarjetas = contenido.querySelector('.resumen');
  for (const [clave, valor, texto] of [
    [
      'caracteres',
      escritos,
      escritos === 1 ? 'carácter escrito de memoria' : 'caracteres escritos de memoria',
    ],
    ['palabras', recordadas, recordadas === 1 ? 'palabra recordada' : 'palabras recordadas'],
  ]) {
    const b = crearBoton('', () => {
      tipo = clave;
      dibujarCifras();
    });
    b.innerHTML = '<strong>' + valor + '</strong>' + texto;
    b.id = 'ver-' + clave;
    b.setAttribute('aria-pressed', String(tipo === clave));
    tarjetas.append(b);
  }
  datos.forEach((n, i) => {
    const b = crearBoton(
      '',
      () => {
        nivel = i;
        actualizar();
      },
      'fila'
    );
    b.id = 'fila-' + i;
    b.setAttribute('aria-pressed', String(i === nivel));
    b.innerHTML =
      '<span>HSK ' +
      (i + 1) +
      '</span><i><b style="width:' +
      (n / metas[i]) * 100 +
      '%"></b></i><small>' +
      n +
      ' / ' +
      metas[i] +
      '</small>';
    buscar('filas').append(b);
  });
  const zona = buscar('desglose');
  zona.innerHTML =
    '<h3>' +
    pinos[nivel].signo +
    ' ' +
    pinos[nivel].nombre +
    '</h3><p>' +
    nombreEtapa(nivel) +
    ' · ' +
    Math.floor((datos[nivel] * 100) / metas[nivel]) +
    ' % ' +
    (esPalabra ? 'del vocabulario' : 'de los caracteres') +
    '</p><p>' +
    (esPalabra
      ? vistas[nivel] +
        (vistas[nivel] === 1 ? ' palabra vista · ' : ' palabras vistas · ') +
        palabras[nivel] +
        (palabras[nivel] === 1 ? ' recordada' : ' recordadas')
      : cuentas[nivel] + ' de ' + totales[nivel] + ' caracteres escritos de memoria') +
    '</p><p>' +
    flores(nivel) +
    ' de ' +
    maxFlores +
    ' flores · ' +
    abiertas +
    ' de ' +
    maxJardin +
    ' en total</p>';
  zona.append(
    crearBoton(porDescubrir(nivel) ? 'Ver nivel' : 'Ver mi pino', () => mostrarJardin(false))
  );
  if (anterior) buscar(anterior)?.focus({ preventScroll: true });
}
buscar('cifras').onclick = () => {
  mostrarPanel('cifras', 'Mi progreso en cifras');
  dibujarCifras();
};
function atravesar(accion) {
  if (enTransito) return;
  if (quieto.matches) {
    accion();
    return;
  }
  enTransito = true;
  const cortina = buscar('cortina');
  cortina.classList.remove('cruzando');
  void cortina.offsetWidth;
  cortina.classList.add('cruzando');
  cortina.onanimationend = (e) => {
    if (e.target === cortina) cortina.classList.remove('cruzando');
  };
  if (panel.hidden) jardin.classList.add('saliendo');
  setTimeout(() => {
    accion();
    jardin.classList.remove('saliendo');
    enTransito = false;
  }, 720);
}
function ronda() {
  const i = nivel,
    completas = palabras[i] === vocabulario[i];
  const inicio = completas ? 0 : palabras[i];
  const lote = listas[i].slice(inicio, inicio + 3);
  const palabrasAntes = palabras[i];
  let nuevas = 0;
  let indice = 0;
  mostrarPanel('ronda', 'HSK ' + (i + 1) + ' · ' + pinos[i].agua, () => mostrarJardin(true));
  cerca = true;
  actualizar();
  function siguiente() {
    const [hanzi, pinyin, es] = lote[indice];
    contenido.innerHTML =
      '<div class="practica"><div class="ceja">Repaso de ejemplo · ' +
      (indice + 1) +
      ' / ' +
      lote.length +
      '</div><strong lang="zh-CN"></strong><p></p></div>';
    const vista = contenido.firstChild;
    vista.querySelector('strong').textContent = hanzi;
    const revelar = crearBoton(
      'Ver respuesta',
      () => {
        vista.querySelector('p').textContent = pinyin + ' · ' + es;
        vistas[i] = Math.max(vistas[i], inicio + indice + 1);
        const pasar = (bien) => {
          if (enTransito) return;
          if (bien && !completas) nuevas++;
          indice++;
          if (indice === lote.length)
            atravesar(() => {
              if (panel.dataset.vista !== 'ronda') return;
              palabras[i] = palabrasAntes + nuevas;
              mostrarJardin(true);
              buscar('seguir').focus({ preventScroll: true });
            });
          else siguiente();
        };
        revelar.remove();
        const si = crearBoton('La recordé', () => pasar(true), 'primario');
        vista.append(
          si,
          crearBoton('Seguir practicando', () => pasar(false))
        );
        si.focus({ preventScroll: true });
      },
      'primario'
    );
    vista.append(revelar);
    revelar.focus({ preventScroll: true });
  }
  siguiente();
}
buscar('seguir').onclick = () => atravesar(ronda);
function practicarTrazo() {
  const i = nivel;
  const letra = letras[i][cuentas[i] % totales[i]];
  mostrarPanel('trazos', 'Trazos');
  contenido.innerHTML =
    '<div class="practica"><div class="ceja">HSK ' +
    (i + 1) +
    ' · Ejemplo</div><canvas id="trazo" width="460" height="460"></canvas><p>Dibuja sobre el modelo o escóndelo para practicar de memoria.</p></div>';
  const pad = buscar('trazo'),
    ctx = pad.getContext('2d');
  let modelo = true,
    escrito = false;
  function limpiar() {
    ctx.clearRect(0, 0, 460, 460);
    escrito = false;
    guardar.disabled = true;
    if (modelo) {
      ctx.font = '360px Wenkai,HskKai,serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = getComputedStyle(jardin).color;
      ctx.globalAlpha = 0.23;
      ctx.fillText(letra, 230, 240);
      ctx.globalAlpha = 1;
    }
  }
  const cambiar = crearBoton('Ocultar modelo', () => {
    modelo = !modelo;
    cambiar.textContent = modelo ? 'Ocultar modelo' : 'Mostrar modelo';
    limpiar();
  });
  const guardar = crearBoton(
    'Simular acierto de memoria',
    () => {
      if (modelo || !escrito) return;
      nivel = i;
      ajustar(cuentas[i] + 1);
      mostrarJardin(false);
    },
    'primario'
  );
  const punto = (e) => {
    const r = pad.getBoundingClientRect();
    return [((e.clientX - r.left) * 460) / r.width, ((e.clientY - r.top) * 460) / r.height];
  };
  pad.onpointerdown = (e) => {
    pad.setPointerCapture(e.pointerId);
    ctx.beginPath();
    ctx.moveTo(...punto(e));
  };
  pad.onpointermove = (e) => {
    if (!pad.hasPointerCapture(e.pointerId)) return;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = getComputedStyle(jardin).color;
    ctx.lineTo(...punto(e));
    ctx.stroke();
    escrito = true;
    guardar.disabled = modelo;
  };
  pad.parentElement.append(
    cambiar,
    document.createTextNode('　'),
    crearBoton('Borrar', limpiar),
    guardar
  );
  limpiar();
}
function presentar(lista, contenedor) {
  const fragmento = document.createDocumentFragment();
  for (const [hanzi, pinyin, es] of lista) {
    const fila = document.createElement('div');
    fila.className = 'entrada';
    const chino = document.createElement('strong');
    chino.lang = 'zh-CN';
    chino.textContent = hanzi;
    const dato = document.createElement('span'),
      pronunciacion = document.createElement('small');
    pronunciacion.textContent = pinyin;
    dato.append(pronunciacion, es);
    fila.append(chino, dato);
    fragmento.append(fila);
  }
  if (!lista.length) fragmento.append('No hay coincidencias.');
  contenedor.replaceChildren(fragmento);
}
function verLista(titulo, lista, regreso) {
  mostrarPanel('lista', titulo, regreso);
  contenido.innerHTML =
    '<input type="search" id="consulta" placeholder="Chino, pinyin o español" aria-label="Buscar palabras"><div id="resultados"></div>';
  const normal = (s) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f\s]/g, '');
  const filtradas = lista.map((f) => normal(f.join(' ')));
  const q = buscar('consulta');
  q.oninput = () => {
    const valor = normal(q.value);
    const item = valor ? lista.filter((_, i) => filtradas[i].includes(valor)) : lista;
    let limite = 0;
    const verMas = crearBoton('Ver más', () => cargar(), 'opcion');
    function cargar() {
      limite += 60;
      presentar(item.slice(0, limite), buscar('resultados'));
      if (limite < item.length) buscar('resultados').append(verMas);
    }
    cargar();
  };
  q.oninput();
}
function verTemas() {
  mostrarPanel('temas', 'Temas');
  const etiquetas = { numeros: 'Números', gramatica: 'Gramática' };
  for (const [tema, items] of Object.entries(temas)) {
    const titulo = etiquetas[tema] || tema.charAt(0).toUpperCase() + tema.slice(1);
    const miembros = new Set(items);
    const coleccion = listas
      .slice(0, 3)
      .flat()
      .filter((f) => miembros.has(f[0]));
    if (!coleccion.length) continue;
    const b = crearBoton(titulo, () => verLista(titulo, coleccion, verTemas), 'opcion');
    const signo = document.createElement('span');
    signo.textContent = coleccion[0][0];
    signo.lang = 'zh-CN';
    b.prepend(signo);
    contenido.append(b);
  }
}
buscar('lista').onclick = () => verLista('HSK ' + (nivel + 1), listas[nivel]);
buscar('escribir').onclick = practicarTrazo;
buscar('menu-0').onclick = () => {
  niveles[nivel].focus({ preventScroll: true });
};
buscar('menu-1').onclick = verTemas;
buscar('menu-2').onclick = practicarTrazo;
buscar('menu-3').onclick = () => verLista('Buscar', listas.flat());
