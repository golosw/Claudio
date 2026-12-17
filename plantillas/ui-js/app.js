'use strict';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const E = {
  conv: null,            // conversación abierta (objeto completo) o null
  personalidad: null,    // id o null (asistente general)
  personalidades: [],
  modelos: [],
  ajustes: null,
  ws: null,
  enCurso: null,         // {el, texto, herramientas} del mensaje en streaming
  adjuntos: [],
  usuario: '',
  intervaloTurno: null,  // vigila cuánto lleva el turno en curso, para el aviso de tiempo/pasos
  activas: {},           // conversaciones trabajando en el servidor: id -> {estado, titulo}
};

// Avisa (sin bloquear nada, el botón de Detener ya está siempre visible) cuando un
// turno lleva mucho tiempo o muchos pasos — en vez de parecer "parado" sin explicación.
const UMBRALES_AVISO_TURNO = [60, 180, 300, 600]; // segundos
function vigilarTurno() {
  clearInterval(E.intervaloTurno);
  const el = $('#aviso-turno');
  el.hidden = true;
  const inicio = Date.now();
  let ultimoUmbral = -1;
  E.intervaloTurno = setInterval(() => {
    if (!E.enCurso) { clearInterval(E.intervaloTurno); el.hidden = true; return; }
    const seg = Math.round((Date.now() - inicio) / 1000);
    const umbral = [...UMBRALES_AVISO_TURNO].reverse().find(u => seg >= u);
    if (umbral == null || umbral === ultimoUmbral) return;
    ultimoUmbral = umbral;
    const pasos = (E.enCurso.msg.segmentos || []).length;
    const min = Math.floor(seg / 60), s = seg % 60;
    el.textContent = `⏱ Llevas ${min ? `${min} min ` : ''}${s}s y ${pasos} paso${pasos === 1 ? '' : 's'} en esta respuesta — sigue en marcha (botón ⏹ para detener).`;
    el.hidden = false;
  }, 5000);
}

// ---------- utilidades ----------
function aviso(texto, tipo = '') {
  const d = document.createElement('div');
  d.className = `aviso ${tipo}`;
  d.textContent = texto;
  $('#avisos').append(d);
  setTimeout(() => d.remove(), tipo === 'error' ? 7000 : 3500);
}

const TOKEN = document.querySelector('meta[name="token"]')?.content || '';

async function api(ruta, opciones = {}) {
  const r = await fetch(ruta, {
    ...opciones,
    headers: {
      'X-Token': TOKEN,
      ...(opciones.body && !(opciones.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  if (!r.ok) {
    let detalle = r.statusText;
    try { detalle = (await r.json()).detail || detalle; } catch { detalle = (await r.text().catch(() => '')) || detalle; }
    throw new Error(`${r.status}: ${detalle}`);
  }
  const tipo = r.headers.get('content-type') || '';
  return tipo.includes('json') ? r.json() : r.text();
}

function conError(fn) {
  return async (...a) => { try { return await fn(...a); } catch (e) { aviso(e.message, 'error'); console.error(e); } };
}

function fecha(ts, conHora = true) {
  const d = new Date(ts * 1000), hoy = new Date();
  const hh = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const dias = Math.floor((new Date(hoy.toDateString()) - new Date(d.toDateString())) / 864e5);
  if (dias === 0) return conHora ? `Hoy ${hh}` : hh;
  if (dias === 1) return `Ayer ${hh}`;
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
}
const hora = ts => new Date(ts * 1000).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
const tam = b => b < 1024 ? `${b} B` : b < 1048576 ? `${Math.round(b / 1024)} KB` : `${(b / 1048576).toFixed(1)} MB`;
const iniciales = n => (n || '?').trim().split(/\s+/).map(p => p[0]).join('').slice(0, 2).toUpperCase();
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

// ---------- tema ----------
function aplicarTema() {
  const t = E.ajustes?.tema || 'sistema';
  const oscuro = t === 'oscuro' || (t === 'sistema' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.tema = oscuro ? 'oscuro' : 'claro';
  $('#hl-claro').disabled = oscuro;
  $('#hl-oscuro').disabled = !oscuro;
  const cambio = document.documentElement.dataset.tema !== aplicarTema.ultimo;
  aplicarTema.ultimo = document.documentElement.dataset.tema;
  if (cambio && E.conv && !E.enCurso) pintarConversacion();
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', aplicarTema);

// ---------- markdown y gráficas ----------
marked.use({
  gfm: true, breaks: false,
  renderer: {
    code(codigo, lang) {
      if ((lang || '').trim() === 'grafica') {
        return `<div class="grafica-slot" data-g="${encodeURIComponent(codigo)}"></div>`;
      }
      const l = (lang || '').trim().split(/\s/)[0];
      let html;
      try { html = l && hljs.getLanguage(l) ? hljs.highlight(codigo, { language: l }).value : hljs.highlightAuto(codigo).value; }
      catch { html = esc(codigo); }
      return `<pre><code class="hljs">${html}</code></pre>`;
    },
  },
});

function renderMd(el, texto, final) {
  el.innerHTML = DOMPurify.sanitize(marked.parse(texto || ''));
  el.querySelectorAll('pre').forEach(pre => {
    const b = document.createElement('button');
    b.className = 'ico-btn peq copiar'; b.title = 'Copiar'; b.innerHTML = icono('copiar');
    b.onclick = () => { navigator.clipboard.writeText(pre.innerText); aviso('Copiado'); };
    pre.append(b);
  });
  el.querySelectorAll('img').forEach(img => {
    const src = img.getAttribute('src') || '';
    if (!/^(https?:|data:|\/api\/)/.test(src)) img.src = `/api/archivo?ruta=${encodeURIComponent(src)}`;
  });
  el.querySelectorAll('a').forEach(a => {
    const href = a.getAttribute('href') || '';
    if (/^https?:/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; }
    else if (href && !href.startsWith('#')) { a.onclick = e => { e.preventDefault(); abrirArchivo(decodeURIComponent(href)); }; }
  });
  el.querySelectorAll('.grafica-slot').forEach(slot => {
    const fuente = decodeURIComponent(slot.dataset.g);
    if (!final) { slot.innerHTML = '<div class="grafica-pend">Generando gráfica…</div>'; return; }
    try { dibujarGrafica(slot, JSON.parse(fuente)); }
    catch (e) { slot.innerHTML = `<div class="error-detalle">Gráfica no válida: ${esc(e.message)}</div><pre><code>${esc(fuente)}</code></pre>`; }
  });
}

const COLORES = { rojo: '#ef4444', verde: '#22c55e', naranja: '#f59e0b', azul: '#2563eb', morado: '#8b5cf6' };
const PALETA = ['#2563eb', '#16a34a', '#f59e0b', '#8b5cf6', '#ef4444', '#0891b2', '#db2777', '#65a30d'];

function dibujarGrafica(slot, g) {
  if (!Array.isArray(g.series) || !g.series.length) throw new Error('faltan "series"');
  const tipo = { linea: 'line', barras: 'bar', tarta: 'pie' }[g.tipo] || 'line';
  slot.innerHTML = `<div class="grafica">${g.titulo ? `<h4>${esc(g.titulo)}</h4>` : ''}<div class="lienzo"><canvas></canvas></div></div>`;
  const texto = css('--texto-2'), rejilla = css('--borde-suave');
  const datasets = g.series.map((s, i) => {
    const c = PALETA[i % PALETA.length];
    return tipo === 'pie'
      ? { label: s.nombre, data: s.datos, backgroundColor: PALETA, borderColor: css('--tarjeta') }
      : { label: s.nombre, data: s.datos, borderColor: c, backgroundColor: tipo === 'bar' ? c : c, tension: .25, pointRadius: 3, borderWidth: 2 };
  });
  if (tipo !== 'pie' && Array.isArray(g.destacados)) {
    const grupos = {};
    for (const d of g.destacados) {
      const clave = `${d.nombre || 'Destacado'}|${d.color || 'rojo'}`;
      grupos[clave] ??= Array(g.etiquetas?.length || g.series[0].datos.length).fill(null);
      grupos[clave][d.indice] = g.series[d.serie || 0].datos[d.indice];
    }
    for (const [clave, datos] of Object.entries(grupos)) {
      const [nombre, color] = clave.split('|');
      const c = COLORES[color] || color;
      datasets.push({ type: 'line', label: nombre, data: datos, showLine: false, pointRadius: 6, pointHoverRadius: 7, backgroundColor: c, borderColor: c });
    }
  }
  new Chart(slot.querySelector('canvas'), {
    type: tipo,
    data: { labels: g.etiquetas || g.series[0].datos.map((_, i) => i + 1), datasets },
    options: {
      responsive: true, maintainAspectRatio: false, animation: { duration: 400 },
      plugins: { legend: { position: tipo === 'pie' ? 'right' : 'right', labels: { color: texto, boxWidth: 10, usePointStyle: true, font: { size: 11 } } } },
      scales: tipo === 'pie' ? {} : {
        x: { ticks: { color: texto, font: { size: 11 }, maxTicksLimit: 10 }, grid: { display: false } },
        y: { ticks: { color: texto, font: { size: 11 } }, grid: { color: rejilla } },
      },
    },
  });
}

// ---------- mensajes ----------
function avatarHtml(autorPers, esUsuario) {
  if (esUsuario) return `<div class="avatar">${esc(iniciales(E.usuario || 'Tú'))}</div>`;
  const p = E.personalidades.find(x => x.id === autorPers);
  if (p?.avatar) return `<div class="avatar"><img src="/api/personalidades/${encodeURIComponent(p.id)}/avatar" alt=""></div>`;
  if (p) return `<div class="avatar asist">${esc(iniciales(p.nombre))}</div>`;
  return `<div class="avatar asist" style="background:none"><img src="logo.svg" alt=""></div>`;
}

function segmentosDe(m) {
  if (m.segmentos) return m.segmentos;
  const segs = (m.herramientas || []).map(h => ({ tipo: 'herramienta', ...h }));
  if (m.texto) segs.push({ tipo: 'texto', texto: m.texto });
  return segs;
}

const seg1 = n => Number(n || 0).toFixed(1).replace('.', ',');

function htmlItemHerr(s) {
  const sub = (s.sub || []).map(x => x.texto
    ? `<div class="act-subtxt">${esc(x.texto)}</div>`
    : `<div class="act-linea"><b>${esc(x.nombre)}</b><span class="res">${esc(x.resumen || '')}</span><em>+${seg1(x.t)} s</em></div>`).join('');
  const estado = s.dur == null ? '<span class="girando mini"></span>' : `${seg1(s.dur)} s`;
  return `<div class="act-linea"><b>${esc(s.nombre)}</b><span class="res" title="${esc(s.resumen)}">${esc(s.resumen || '')}</span>
      <em><span class="solo-avz">+${seg1(s.t)} s · </span>${estado}</em></div>
    <div class="act-detalle">
      <div class="etq">Entrada</div>${detallePermiso({ herramienta: s.nombre, entrada: s.entrada || {} })}
      ${sub ? `<div class="etq">Actividad del subagente (${s.sub.length})</div><div class="act-sub">${sub}</div>` : ''}
      ${s.resultado != null ? `<div class="etq">${s.error ? 'Error' : 'Resultado'}</div><pre class="resultado${s.error ? ' err' : ''}"><code>${esc(s.resultado || '(vacío)')}</code></pre>` : ''}
    </div>`;
}

function htmlItemPens(s) {
  const tokens = s.tokens ? ` · ~${s.tokens} tokens` : '';
  const txt = s.dur == null ? `Pensando…${tokens}` : `Pensó ${seg1(s.dur)} s${tokens}`;
  return `<div class="act-linea">${icono('bombilla')}<span class="res">${txt}</span><em>+${seg1(s.t)} s</em></div>`;
}

function grupoActividad(cont) {
  const u = cont.lastElementChild;
  if (u?.classList.contains('actividad')) return u;
  const g = document.createElement('div');
  g.className = 'actividad';
  g.innerHTML = `<button class="act-resumen">${icono('herramienta')}<span></span>${icono('flecha', 'flecha')}</button><div class="act-lista"></div>`;
  g.querySelector('.act-resumen').onclick = () => g.classList.toggle('abierta');
  cont.append(g);
  return g;
}

function resumirGrupo(g) {
  const n = g.querySelectorAll('.act-item.herr').length, errs = g.querySelectorAll('.act-item.herr.err').length;
  g.querySelector('.act-resumen span').textContent = `${n} ${n === 1 ? 'acción' : 'acciones'}${errs ? ` · ${errs} con error` : ''}`;
  g.classList.toggle('solo-pens', n === 0);
}

// Ventana flotante de progreso: una por turno (no por cada Bash — el modelo local suele
// necesitar varios intentos/comandos para la misma operación), para que una rutina
// conocida (subskill) en marcha no se confunda con "parado". Se dispara por el mismo
// criterio que el aviso que recibe el propio modelo (ver app.py: coincidencia_subskill) y
// se cierra sola cuando termina el turno (finalizar() vacía #panel-subskills).
function pintarSubskillTurno(d) {
  const cont = $('#panel-subskills');
  cont.replaceChildren();
  const card = document.createElement('div');
  card.className = 'tarjeta-subskill';
  card.innerHTML = `${icono('herramienta', 'ico-subskill')}<div class="cuerpo">
      <div class="titulo">Usando una rutina conocida…</div>
      <div class="desc"></div>
      <div class="barra"><div class="relleno"></div></div>
    </div>`;
  card.querySelector('.desc').textContent = d.descripcion || d.nombre;
  card.title = d.uso || '';
  cont.append(card);
}

function pintarItem(cont, s) {
  const previo = s.id && cont.querySelector(`.act-item[data-id="${CSS.escape(s.id)}"]`);
  const it = document.createElement('div');
  it.className = `act-item ${s.tipo === 'pensamiento' ? 'pens' : 'herr'}${s.error ? ' err' : ''}`;
  if (s.id) it.dataset.id = s.id;
  it.innerHTML = s.tipo === 'pensamiento' ? htmlItemPens(s) : htmlItemHerr(s);
  if (previo) { previo.replaceWith(it); resumirGrupo(it.closest('.actividad')); return it; }
  const g = grupoActividad(cont);
  g.querySelector('.act-lista').append(it);
  resumirGrupo(g);
  return it;
}

function pintarSegmento(cont, s, final) {
  if (s.tipo === 'texto') {
    const md = document.createElement('div');
    md.className = 'md';
    cont.append(md);
    renderMd(md, s.texto, final);
    return md;
  }
  if (s.tipo === 'permiso') {
    if (final || s.respuesta) {
      const r = document.createElement('div');
      r.className = 'permiso resuelto';
      const ok = s.respuesta && !/^(Denegado|Omitido)/.test(s.respuesta);
      r.innerHTML = `<div class="resuelto-txt">${icono(ok ? 'check' : 'x')}${esc(s.herramienta === 'AskUserQuestion' ? 'Tu respuesta' : s.herramienta)}: ${esc(s.respuesta || 'sin respuesta')}</div>`;
      cont.append(r);
      return r;
    }
    const card = s.herramienta === 'AskUserQuestion' ? tarjetaPregunta(s) : tarjetaPermiso(s);
    card.dataset.permiso = s.id;
    cont.append(card);
    return card;
  }
  return pintarItem(cont, s);
}

function htmlEstado(m) {
  if (m.estado === 'ok') return `<div class="estado-msg ok">${icono('check')}Completado</div>`;
  if (m.estado === 'parado') return `<div class="estado-msg parado">${icono('alerta')}Detenido por ti</div>`;
  if (m.estado === 'error') return `<div class="estado-msg error">${icono('alerta')}Error</div><div class="error-detalle">${esc(m.error)}</div>`;
  return `<div class="estado-msg curso"><span class="girando"></span><span class="fase">Pensando…</span></div>`;
}

function crearMensaje(m, persId) {
  const usuario = m.rol === 'usuario';
  const el = document.createElement('div');
  el.className = 'msg';
  const coste = m.coste != null ? `<span class="coste" title="Coste y duración">${m.coste.toFixed(3)} $ · ${Math.round((m.duracion || 0) / 1000)} s</span>` : '';
  el.innerHTML = `${avatarHtml(persId, usuario)}<div class="cuerpo">
    <div class="quien"><b>${esc(usuario ? 'Tú' : m.autor || E.ajustes.nombre)}</b><time>${hora(m.hora)}</time>${coste}</div>
    ${usuario ? '<div class="md"></div>' : `<div class="estado">${htmlEstado(m)}</div><div class="segs"></div>`}
    <div class="archivos"></div></div>`;
  if (usuario) {
    el.querySelector('.md').innerHTML = DOMPurify.sanitize(marked.parse(m.texto));
    if (m.adjuntos?.length) pintarArchivos(el.querySelector('.archivos'), m.adjuntos);
  } else {
    const cont = el.querySelector('.segs'), final = m.estado !== 'en_curso';
    for (const s of segmentosDe(m)) pintarSegmento(cont, s, final);
    if (m.archivos?.length) pintarArchivos(el.querySelector('.archivos'), m.archivos);
    if (final) pintarAccionesMsg(el.querySelector('.cuerpo'), m);
  }
  return el;
}

// ---------- copiar y leer en voz alta (bajo cada respuesta terminada) ----------

function textoRespuesta(m) {
  return segmentosDe(m).filter(s => s.tipo === 'texto' && s.texto).map(s => s.texto).join('\n\n').trim();
}

function pintarAccionesMsg(cuerpo, m) {
  const texto = textoRespuesta(m);
  if (!texto) return;
  const bar = document.createElement('div');
  bar.className = 'acciones-msg';
  bar.innerHTML = `<button class="ico-btn peq" data-acc="copiar" title="Copiar respuesta">${icono('copiar')}</button>
    <button class="ico-btn peq" data-acc="voz" title="Leer en voz alta">${icono('altavoz')}</button>`;
  const bCopiar = bar.querySelector('[data-acc=copiar]');
  bCopiar.onclick = conError(async () => {
    await navigator.clipboard.writeText(texto);
    bCopiar.innerHTML = icono('check');
    setTimeout(() => { bCopiar.innerHTML = icono('copiar'); }, 1500);
    aviso('Respuesta copiada');
  });
  const bVoz = bar.querySelector('[data-acc=voz]');
  bVoz.onclick = () => alternarVoz(bVoz, texto);
  cuerpo.append(bar);
}

// Un solo reproductor: pulsar otro altavoz corta el anterior; pulsar el mismo lo para.
const VOZ = { audio: null, boton: null };

function estadoBotonVoz(b, estado) {
  b.classList.toggle('cargando', estado === 'cargando');
  b.classList.toggle('sonando', estado === 'sonando');
  b.innerHTML = estado === 'cargando' ? '<span class="girando"></span>' : icono(estado === 'sonando' ? 'parar' : 'altavoz');
  b.title = estado === 'reposo' ? 'Leer en voz alta' : 'Parar lectura';
}

function pararVoz() {
  if (VOZ.audio) { VOZ.audio.onended = VOZ.audio.onerror = null; VOZ.audio.pause(); VOZ.audio.removeAttribute('src'); VOZ.audio.load(); }
  if (VOZ.boton) estadoBotonVoz(VOZ.boton, 'reposo');
  VOZ.audio = VOZ.boton = null;
}

// opciones: voz/velocidad/tono/volumen sin guardar (botón Probar de Ajustes); sin ellas, los ajustes guardados
async function alternarVoz(boton, texto, opciones = {}) {
  const mismo = VOZ.boton === boton;
  pararVoz();
  if (mismo) return;
  VOZ.boton = boton;
  estadoBotonVoz(boton, 'cargando');
  let id = null, fallando = false;
  // El <audio> no da el motivo de un fallo: se vuelve a pedir para enseñar el error real del servidor
  const fallo = async e => {
    if (VOZ.boton !== boton || fallando) return;  // ya se paró, se pulsó otro o ya se está avisando (onerror + play())
    fallando = true;
    let motivo = e?.message || 'error desconocido';
    if (id) {
      const r = await fetch(`/api/voz/${id}`).catch(err => ({ ok: false, statusText: err.message }));
      if (!r.ok) { motivo = r.statusText; try { motivo = (await r.json()).detail || motivo; } catch { /* no era JSON */ } }
    }
    pararVoz();
    aviso(`No se pudo leer en voz alta: ${motivo}`, 'error');
  };
  try {
    ({ id } = await api('/api/voz', { method: 'POST', body: JSON.stringify({ texto, ...opciones }) }));
    if (VOZ.boton !== boton) return;
    const audio = new Audio();
    VOZ.audio = audio;
    audio.onended = pararVoz;
    audio.onerror = () => fallo(audio.error);
    audio.onplaying = () => { if (VOZ.audio === audio) estadoBotonVoz(boton, 'sonando'); };
    audio.src = `/api/voz/${id}`;
    await audio.play();
  } catch (e) {
    if (e.name !== 'AbortError') await fallo(e);  // AbortError: parada a mitad de la carga
  }
}

async function pintarArchivos(cont, rutas) {
  for (const ruta of rutas) {
    const card = document.createElement('div');
    card.className = 'archivo-card';
    card.innerHTML = `${icono('doc', 'ico-doc')}<div><div class="n">${esc(ruta.split('/').pop())}</div><small>…</small></div>
      <div class="der"><a class="ico-btn" title="Descargar" href="/api/archivo?descargar=1&ruta=${encodeURIComponent(ruta)}">${icono('descargar')}</a></div>`;
    card.onclick = e => { if (!e.target.closest('a')) abrirArchivo(ruta); };
    cont.append(card);
    try {
      const i = await api(`/api/archivo/info?ruta=${encodeURIComponent(ruta)}`);
      card.querySelector('small').textContent = `${(i.ext || 'archivo').toUpperCase()} · ${tam(i.tam)}`;
    } catch (e) {
      card.querySelector('small').textContent = `No disponible (${e.message})`;
    }
  }
}

// Autodesplazamiento: sigue el final mientras el usuario esté abajo. Si sube, se queda donde
// está (aunque siga llegando texto) y aparece el botón para volver al final.
let pegado = true, ultimoTop = 0;
function cercaDelFinal(m) { return m.scrollHeight - m.scrollTop - m.clientHeight < 40; }
function pintarBtnFinal() { $('#btn-final').hidden = pegado; }
function abajo(forzar = false) {
  const m = $('#mensajes');
  if (forzar) pegado = true;
  if (pegado) m.scrollTo({ top: m.scrollHeight, behavior: 'instant' });
  pintarBtnFinal();
}
function eventosDesplazamiento() {
  const m = $('#mensajes');
  m.addEventListener('wheel', e => { if (e.deltaY < 0) { pegado = false; pintarBtnFinal(); } }, { passive: true });
  m.addEventListener('scroll', () => {
    if (m.scrollTop < ultimoTop - 2) pegado = false;   // ha subido (rueda, teclado, barra, táctil)
    else if (cercaDelFinal(m)) pegado = true;          // ha vuelto al final
    ultimoTop = m.scrollTop;
    pintarBtnFinal();
  });
  $('#btn-final').onclick = () => { pegado = true; pintarBtnFinal(); m.scrollTo({ top: m.scrollHeight, behavior: 'smooth' }); };
}

function pintarConversacion() {
  const cont = $('#mensajes');
  cont.querySelectorAll('.msg').forEach(n => n.remove());
  const c = E.conv;
  $('#bienvenida').hidden = !!c?.mensajes?.length;
  $('#titulo-conv').textContent = c?.titulo || 'Nueva conversación';
  pintarEtiquetaModo(c?.modo);
  pintarContadorArchivos(c);
  for (const m of c?.mensajes || []) cont.append(crearMensaje(m, c.personalidad));
  const ultM = c?.mensajes?.[c.mensajes.length - 1];
  mostrarSugerencia(ultM?.rol === 'asistente' && ultM.estado === 'ok' ? ultM.sugerencia : null);
  if (c?.modelo) $('#sel-modelo').value = c.modelo;
  abajo(true);
  $$('#lista-conv li').forEach(li => li.classList.toggle('activo', li.dataset.id === c?.id));
}

// ---------- conversaciones ----------
const cargarConversaciones = conError(async () => {
  const lista = await api('/api/conversaciones');
  const filtro = $('#filtro-conv').value.toLowerCase();
  const ul = $('#lista-conv');
  ul.innerHTML = '';
  const vis = lista.filter(c => !filtro || c.titulo.toLowerCase().includes(filtro));
  if (!vis.length) ul.innerHTML = `<li class="vacio">${filtro ? 'Sin resultados' : 'Aún no hay conversaciones'}</li>`;
  for (const c of vis) {
    const li = document.createElement('li');
    li.dataset.id = c.id;
    li.className = c.id === E.conv?.id ? 'activo' : '';
    li.innerHTML = `${icono('chat')}<div><span class="t">${esc(c.titulo)}</span><span class="f">${fecha(c.actualizada)}</span></div>`
      + `<button class="ico-btn pts" title="Opciones" aria-label="Opciones de la conversación">${icono('puntos')}</button>`;
    li.onclick = () => abrirConversacion(c.id);
    li.querySelector('.pts').onclick = e => { e.stopPropagation(); abrirMenuLista(c, li, e.currentTarget); };
    ul.append(li);
  }
  pintarInsignias();
});

// Conversaciones en paralelo: el servidor avisa ("actividad") de qué conversaciones están
// trabajando; aquí se marcan en la lista sin tener que abrirlas.
const INSIGNIAS = { trabajando: ['Trabajando', 'trabajando'], permiso: ['Espera tu permiso', 'permiso'], cola: ['En cola', 'cola'] };
function pintarInsignias() {
  for (const li of $$('#lista-conv li[data-id]')) {
    li.querySelector('.insignia')?.remove();
    const a = E.activas[li.dataset.id];
    if (!a) continue;
    const [txt, cls] = INSIGNIAS[a.estado] || INSIGNIAS.trabajando;
    const b = document.createElement('span');
    b.className = `insignia ${cls}`;
    b.title = txt;
    b.setAttribute('aria-label', txt);
    li.querySelector('.pts').before(b);
  }
}

function actualizarActividad(d) {
  const antes = E.activas;
  E.activas = d.activas || {};
  const enLista = new Set($$('#lista-conv li[data-id]').map(li => li.dataset.id));
  let recargar = Object.keys(E.activas).some(id => !enLista.has(id));
  for (const [id, a] of Object.entries(antes)) {
    if (E.activas[id] || id === E.enCurso?.cid) continue;
    recargar = true;  // terminó otra conversación (la abierta ya avisa con su propio "fin")
    aviso(`«${a.titulo}» ha terminado`);
    if (document.hidden) avisarRespuestaLista({ texto: `«${a.titulo}» ha terminado` });
  }
  if (recargar) cargarConversaciones(); else pintarInsignias();
}

// Suelta la conversación en streaming de la vista (sin pararla: sigue en el servidor).
function soltarEnCurso() {
  if (!E.enCurso) return;
  E.enCurso = null;
  E.ws?.readyState === WebSocket.OPEN && E.ws.send(JSON.stringify({ tipo: 'desuscribir' }));
  modoEnviar(false);
  clearInterval(E.intervaloTurno);
  $('#aviso-turno').hidden = true;
  $('#panel-subskills').replaceChildren();
}

// Marcador del mensaje en streaming al final del chat.
function prepararMarcador(msg, cid) {
  const el = crearMensaje(msg, E.conv?.personalidad ?? E.personalidad);
  $('#mensajes').append(el);
  E.enCurso = { msg, el, cont: el.querySelector('.segs'), md: null, fase: el.querySelector('.fase'), cid, ref: null };
  modoEnviar(true);
  vigilarTurno();
}

function nuevoMarcador(autor, hora) {
  return { rol: 'asistente', autor, texto: '', hora: hora || Date.now() / 1000, segmentos: [], estado: 'en_curso' };
}

// Se engancha a una conversación que está trabajando en el servidor: el servidor repite
// todo lo emitido hasta ahora y sigue con lo nuevo.
async function engancharActiva(cid, hora, autor) {
  prepararMarcador(nuevoMarcador(autor, hora), cid);
  const ws = await conectar();
  ws.send(JSON.stringify({ tipo: 'suscribir', conv: cid }));
}

// ---------- menú de cada conversación (tres puntos) ----------
function cerrarMenuLista() {
  $('#menu-lista').hidden = true;
  $$('#lista-conv li.menu-abierto').forEach(li => li.classList.remove('menu-abierto'));
}

function abrirMenuLista(c, li, boton) {
  const m = $('#menu-lista');
  const estabaAbierto = !m.hidden && m.dataset.id === c.id;
  cerrarMenuLista();
  if (estabaAbierto) return;
  m.dataset.id = c.id;
  li.classList.add('menu-abierto');
  const r = boton.getBoundingClientRect();
  m.hidden = false;
  m.style.left = `${Math.min(r.left, window.innerWidth - m.offsetWidth - 8)}px`;
  m.style.top = `${Math.min(r.bottom + 4, window.innerHeight - m.offsetHeight - 8)}px`;
  m.onclick = e => {
    const accion = e.target.dataset.accion;
    if (!accion) return;
    e.stopPropagation();
    cerrarMenuLista();
    if (accion === 'renombrar') renombrarEnLista(c, li);
    if (accion === 'exportar') location.href = `/api/conversaciones/${c.id}/exportar`;
    if (accion === 'borrar') borrarConversacion(c);
  };
}

const renombrarEnLista = c => {
  const li = $(`#lista-conv li[data-id="${c.id}"]`);
  const t = li.querySelector('.t');
  t.contentEditable = 'true';
  t.classList.add('editando');
  t.focus();
  document.getSelection().selectAllChildren(t);
  const cerrar = () => { t.contentEditable = 'false'; t.classList.remove('editando'); };
  t.onclick = e => e.stopPropagation();
  t.onblur = conError(async () => {
    cerrar();
    const nuevo = t.textContent.trim();
    if (!nuevo || nuevo === c.titulo) { t.textContent = c.titulo; return; }
    await api(`/api/conversaciones/${c.id}`, { method: 'PATCH', body: JSON.stringify({ titulo: nuevo }) });
    if (E.conv?.id === c.id) { E.conv.titulo = nuevo; $('#titulo-conv').textContent = nuevo; }
    cargarConversaciones();
  });
  t.onkeydown = e => {
    if (e.key === 'Enter') { e.preventDefault(); t.blur(); }
    if (e.key === 'Escape') { t.textContent = c.titulo; t.blur(); }
  };
};

const borrarConversacion = conError(async c => {
  if (!(await confirmar(`¿Borrar la conversación «${c.titulo}»? No se puede deshacer.`))) return;
  await api(`/api/conversaciones/${c.id}`, { method: 'DELETE' });
  if (E.conv?.id === c.id) { E.conv = null; pintarConversacion(); }
  cargarConversaciones();
  aviso('Conversación borrada');
});

const abrirConversacion = conError(async id => {
  soltarEnCurso();
  const c = await api(`/api/conversaciones/${id}`);
  // Una respuesta "en_curso" en disco es el parcial de un turno vivo (si el servidor se
  // hubiera reiniciado, ya vendría como error): se quita y se reconstruye por suscripción.
  const ult = c.mensajes?.[c.mensajes.length - 1];
  const viva = ult?.estado === 'en_curso' || !!E.activas[id];
  if (ult?.estado === 'en_curso') c.mensajes.pop();
  E.conv = c;
  E.personalidad = E.conv.personalidad || null;
  pintarPersonalidades();
  pintarConversacion();
  $('#lateral').classList.remove('visible');
  irA('chat');
  if (viva) await engancharActiva(id, ult?.estado === 'en_curso' ? ult.hora : null, ult?.autor);
});

function nuevaConversacion() {
  soltarEnCurso();
  E.conv = null;
  pintarConversacion();
  irA('chat');
  $('#texto').focus();
}

// ---------- chat / websocket ----------
function conectar() {
  return new Promise((ok, mal) => {
    if (E.ws?.readyState === WebSocket.OPEN) return ok(E.ws);
    const ws = new WebSocket(`ws://${location.host}/ws/chat`);
    ws.onopen = () => { ws.send(JSON.stringify({ tipo: 'token', token: TOKEN })); E.ws = ws; ok(ws); };
    ws.onerror = () => mal(new Error('No se pudo conectar con el servidor de ' + E.ajustes.nombre));
    ws.onclose = ev => {
      E.ws = null;
      const ec = E.enCurso;
      if (!ec) return;
      // El turno sigue en el servidor: se reconecta y se vuelve a suscribir (la repetición
      // reconstruye el mensaje desde cero). Solo es error si no hay a qué engancharse.
      const perdida = () => E.enCurso === ec && finalizar({ ...ec.msg, estado: 'error', error: 'Se perdió la conexión con el servidor durante la respuesta.' });
      if (ev.code === 4403 || !ec.cid) return perdida();
      setTimeout(() => {
        if (E.enCurso !== ec) return;
        conectar().then(nws => {
          if (E.enCurso !== ec) return;
          ec.el.remove();
          prepararMarcador(nuevoMarcador(ec.msg.autor, ec.msg.hora), ec.cid);
          nws.send(JSON.stringify({ tipo: 'suscribir', conv: ec.cid }));
        }, perdida);
      }, 1000);
    };
    ws.onmessage = ev => recibir(JSON.parse(ev.data));
  });
}

let pendienteRender = false;
function recibir(d) {
  const ec = E.enCurso;
  if (d.tipo === 'actividad') return actualizarActividad(d);
  if (d.tipo === 'ocupada') {
    if (ec && !ec.cid) { ec.el.remove(); ec.uEl?.remove(); E.conv?.mensajes?.pop(); soltarEnCurso(); }
    return aviso(d.texto, 'error');
  }
  if (d.tipo === 'no_activa') {
    // terminó entre la carga y la suscripción: se recarga para ver la respuesta final
    if (ec && ec.cid === d.conv) { soltarEnCurso(); abrirConversacion(d.conv); }
    return;
  }
  if (d.tipo === 'conv') {
    if (ec && !ec.cid && d.ref && d.ref === ec.ref) {
      ec.cid = d.conv.id;
      const nueva = !E.conv;
      E.conv = E.conv || { mensajes: [] };
      Object.assign(E.conv, d.conv);
      if (nueva) cargarConversaciones();
    }
    if (ec && ec.cid === d.conv.id) $('#titulo-conv').textContent = d.conv.titulo;
    return;
  }
  // cada evento lleva "conv": solo se pinta el de la conversación abierta
  if (!ec || (d.conv && ec.cid && d.conv !== ec.cid) || (!ec.cid && d.tipo !== 'fin')) return;
  // avisos solo para quien envió el mensaje, no al repetir el búfer al abrir la conversación
  if (d.tipo === 'aviso') return ec.ref && aviso(d.texto);
  if (d.tipo === 'cola') { ec.fase.textContent = 'En cola…'; return ec.ref && aviso(d.texto); }
  if (d.tipo === 'permiso_resuelto') {
    const s = ec.msg.segmentos.find(x => x.tipo === 'permiso' && x.id === d.id);
    if (!s || s.respuesta) return;
    s.respuesta = d.respuesta;
    const viejo = ec.cont.querySelector(`[data-permiso="${CSS.escape(d.id)}"]`);
    if (viejo) { const nuevo = pintarSegmento(ec.cont, s, false); viejo.replaceWith(nuevo); }
    ec.fase.textContent = 'Continuando…';
    return;
  }
  const segs = ec.msg.segmentos, ultimo = segs[segs.length - 1];
  if (d.tipo === 'texto') {
    if (ultimo?.tipo === 'texto') ultimo.texto += d.t;
    else {
      segs.push({ tipo: 'texto', texto: d.t });
      ec.cont.querySelectorAll('.md.cursor').forEach(x => x.classList.remove('cursor'));
      ec.md = pintarSegmento(ec.cont, segs[segs.length - 1], false);
    }
    ec.fase.textContent = 'Escribiendo…';
    if (!pendienteRender) {
      pendienteRender = true;
      requestAnimationFrame(() => {
        pendienteRender = false;
        if (E.enCurso !== ec) return;
        const s = segs.filter(x => x.tipo === 'texto').pop();
        renderMd(ec.md, s.texto, false);
        ec.md.classList.add('cursor');
        abajo();
      });
    }
    return;
  }
  ec.cont.querySelectorAll('.md.cursor').forEach(x => x.classList.remove('cursor'));
  if (d.tipo === 'pensamiento') {
    let p = [...segs].reverse().find(x => x.tipo === 'pensamiento' && x.dur == null);
    if (!p || d.fase === 'ini') { p = { tipo: 'pensamiento', id: `p${segs.length}`, t: (Date.now() / 1000 - ec.msg.hora), tokens: 0 }; segs.push(p); }
    if (d.tokens != null) p.tokens = d.tokens;
    if (d.fase === 'fin') p.dur = d.dur;
    ec.fase.textContent = p.dur == null ? `Pensando…${p.tokens ? ` (~${p.tokens} tokens)` : ''}` : 'Pensando…';
    pintarItem(ec.cont, p);
  }
  if (d.tipo === 'herramienta') {
    const s = { ...d, tipo: 'herramienta' };
    segs.push(s);
    ec.fase.textContent = `${d.nombre}${d.resumen ? ': ' + d.resumen : ''}`;
    pintarItem(ec.cont, s);
  }
  if (d.tipo === 'subskill' && d.fase === 'ini') pintarSubskillTurno(d);
  if (d.tipo === 'resultado' || d.tipo === 'sub') {
    const s = segs.find(x => x.id === d.id);
    if (!s) return;
    if (d.tipo === 'resultado') Object.assign(s, { resultado: d.resultado, error: d.error, dur: d.dur });
    else { (s.sub ??= []).push(d.item); ec.fase.textContent = `${s.nombre} → ${d.item.nombre || 'escribiendo'}${d.item.resumen ? ': ' + d.item.resumen : ''}`; }
    pintarItem(ec.cont, s);
  }
  if (d.tipo === 'permiso') {
    const s = { ...d, tipo: 'permiso' };
    segs.push(s);
    ec.fase.textContent = d.herramienta === 'AskUserQuestion' ? 'Esperando tu respuesta…' : 'Esperando tu permiso…';
    pintarSegmento(ec.cont, s, false);
  }
  if (d.tipo === 'fin') { finalizar(d.mensaje); sondearLimites(); }
  abajo();
}

function detallePermiso(d) {
  const e = d.entrada || {};
  const recorta = (t, n = 30) => { const l = String(t ?? '').split('\n'); return l.slice(0, n).join('\n') + (l.length > n ? `\n… (${l.length - n} líneas más)` : ''); };
  if (d.herramienta === 'Bash') return `<pre><code>${esc(e.command)}</code></pre>`;
  if (d.herramienta === 'Write') return `<div class="ruta">${esc(e.file_path)}</div><pre><code>${esc(recorta(e.content))}</code></pre>`;
  if (d.herramienta === 'Edit') return `<div class="ruta">${esc(e.file_path)}</div><pre class="diff"><code><span class="del">${esc(recorta(e.old_string, 12))}</span>\n<span class="add">${esc(recorta(e.new_string, 12))}</span></code></pre>`;
  return `<pre><code>${esc(recorta(JSON.stringify(e, null, 2)))}</code></pre>`;
}

function responderPermiso(card, d, datos, texto) {
  E.ws?.send(JSON.stringify({ tipo: 'permiso', conv: E.enCurso?.cid, id: d.id, ...datos }));
  const s = E.enCurso?.msg.segmentos.find(x => x.tipo === 'permiso' && x.id === d.id);
  if (s) s.respuesta = texto;
  card.classList.add('resuelto');
  card.innerHTML = `<div class="resuelto-txt">${icono(datos.permitir ? 'check' : 'x')}${esc(texto)}</div>`;
  if (E.enCurso) E.enCurso.fase.textContent = 'Continuando…';
}

function tarjetaPermiso(d) {
  const card = document.createElement('div');
  card.className = 'permiso';
  card.innerHTML = `<div class="perm-cab">${icono('alerta')}<b>${esc(E.ajustes.nombre)} quiere usar ${esc(d.herramienta)}</b><span>${esc(d.descripcion)}</span></div>
    ${detallePermiso(d)}
    <div class="fila-botones"><button class="primario" data-r="si">Permitir</button>
    ${d.siempre ? '<button class="secundario" data-r="siempre">Permitir siempre</button>' : ''}
    <button class="secundario" data-r="no">Denegar</button></div>`;
  card.querySelectorAll('button').forEach(b => b.onclick = () => {
    const r = b.dataset.r;
    responderPermiso(card, d, { permitir: r !== 'no', siempre: r === 'siempre' },
      r === 'no' ? `Denegado: ${d.herramienta}` : `Permitido${r === 'siempre' ? ' (siempre)' : ''}: ${d.herramienta} ${d.descripcion || ''}`);
  });
  return card;
}

function tarjetaPregunta(d) {
  const card = document.createElement('div');
  card.className = 'permiso pregunta';
  const preguntas = d.entrada?.questions || [];
  card.innerHTML = preguntas.map((q, i) => `<div class="preg" data-i="${i}">
      <div class="perm-cab">${icono('info')}<b>${esc(q.question)}</b></div>
      <div class="opciones">${(q.options || []).map(o => `<label class="opcion"><input type="${q.multiSelect ? 'checkbox' : 'radio'}" name="p${i}" value="${esc(o.label)}"><span><b>${esc(o.label)}</b><small>${esc(o.description || '')}</small></span></label>`).join('')}
      <label class="opcion"><input type="${q.multiSelect ? 'checkbox' : 'radio'}" name="p${i}" value="__otro"><span><b>Otro</b><input class="otro" placeholder="Escribe tu respuesta"></span></label></div></div>`).join('') +
    `<div class="fila-botones"><button class="primario" data-r="si">Responder</button><button class="secundario" data-r="no">Omitir</button></div>`;
  card.querySelectorAll('.otro').forEach(inp => inp.onfocus = () => { inp.closest('.opcion').querySelector('input').checked = true; });
  card.querySelector('[data-r=si]').onclick = () => {
    const respuestas = {};
    for (const [i, q] of preguntas.entries()) {
      const marcadas = [...card.querySelectorAll(`[name=p${i}]:checked`)].map(x => x.value === '__otro' ? x.closest('.opcion').querySelector('.otro').value.trim() : x.value).filter(Boolean);
      if (!marcadas.length) return aviso(`Responde: ${q.question}`, 'error');
      respuestas[q.question] = marcadas.join(', ');
    }
    responderPermiso(card, d, { permitir: true, respuestas }, Object.values(respuestas).join(' · '));
  };
  card.querySelector('[data-r=no]').onclick = () => responderPermiso(card, d, { permitir: false, motivo: 'El usuario ha omitido la pregunta.' }, 'Pregunta omitida');
  return card;
}

// Aviso cuando un turno termina con la pestaña fuera de foco — con un modelo local un turno
// puede tardar varios minutos y es razonable que el
// usuario cambie de ventana mientras espera. Notificación del navegador + título parpadeante;
// el título se restaura solo al volver a la pestaña (ver 'visibilitychange' en iniciar()).
function avisarRespuestaLista(m) {
  document.title = `✓ Respuesta lista — ${E.ajustes.nombre}`;
  try {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    const resumen = (m.texto || '').replace(/\s+/g, ' ').trim().slice(0, 140) || '(sin texto)';
    const n = new Notification(`${m.autor || E.ajustes.nombre} respondió`, { body: resumen });
    n.onclick = () => { window.focus(); n.close(); };
  } catch { /* la API de notificaciones puede no estar disponible; el título ya avisa */ }
}

// Sugerencia de la siguiente acción: texto sombreado (placeholder) en el cuadro de entrada.
// Tab / → la acepta (solo con el cuadro vacío); escribir la oculta; nunca se envía sola.
const PLACEHOLDER_BASE = 'Escribe tu mensaje…';
function mostrarSugerencia(texto) {
  const t = $('#texto');
  E.sugerencia = texto && E.ajustes?.sugerencias !== false ? String(texto) : null;
  const movil = matchMedia('(max-width: 760px)').matches;  // sin teclado Tab: sin la pista
  t.placeholder = E.sugerencia ? (movil ? E.sugerencia : `${E.sugerencia}   ⇥ Tab`) : PLACEHOLDER_BASE;
  t.classList.toggle('con-sugerencia', !!E.sugerencia);
}

function finalizar(m) {
  const ec = E.enCurso;
  if (!ec) return;
  E.enCurso = null;
  const nuevo = crearMensaje(m, E.conv?.personalidad);
  ec.el.replaceWith(nuevo);
  E.conv?.mensajes?.push(m);
  mostrarSugerencia(m.estado === 'ok' ? m.sugerencia : null);
  modoEnviar(false);
  clearInterval(E.intervaloTurno);
  $('#aviso-turno').hidden = true;
  $('#panel-subskills').replaceChildren();
  if (document.hidden) avisarRespuestaLista(m);
  abajo();
  pintarContadorArchivos(E.conv);
  cargarConversaciones();
  cargarPersonalidades();
  cargarSkills();
  refrescarArbolAbierto();
}

function modoEnviar(enCurso) {
  const b = $('#btn-enviar');
  b.classList.toggle('parar', enCurso);
  b.innerHTML = icono(enCurso ? 'parar' : 'enviar');
  b.title = enCurso ? 'Detener' : 'Enviar (Enter)';
}

const enviar = conError(async () => {
  if (E.enCurso) {
    E.ws?.send(JSON.stringify({ tipo: 'parar', conv: E.enCurso.cid }));
    return;
  }
  const texto = $('#texto').value.trim();
  if (!texto) return;
  if (E.conv?.id && E.activas[E.conv.id]) return aviso('Esta conversación ya está trabajando: espera a que termine o detenla.', 'error');
  if (texto.startsWith('/') && await comandoInterfaz(texto)) return;
  registrarUsoSkill(texto);
  const ws = await conectar();
  const persAutor = E.personalidades.find(p => p.id === E.personalidad);
  const u = { rol: 'usuario', texto, hora: Date.now() / 1000, adjuntos: E.adjuntos.map(a => a.ruta) };
  $('#bienvenida').hidden = true;
  const uEl = crearMensaje(u);
  $('#mensajes').append(uEl);
  E.conv?.mensajes?.push(u);
  prepararMarcador(nuevoMarcador(persAutor?.nombre || E.ajustes.nombre), null);
  E.enCurso.ref = Math.random().toString(36).slice(2) + Date.now().toString(36);
  E.enCurso.uEl = uEl;
  abajo(true);
  ws.send(JSON.stringify({
    tipo: 'enviar', ref: E.enCurso.ref, conv: E.conv?.id || null, texto, modelo: $('#sel-modelo').value,
    personalidad: E.personalidad, adjuntos: u.adjuntos, modo: E.conv?.modo || E.modoPendiente || null,
  }));
  E.modoPendiente = null;
  $('#texto').value = '';
  autoAltura();
  E.adjuntos = [];
  pintarAdjuntos();
});

const ETIQUETAS_MODO = { crear_personalidad: 'Creando personalidad', crear_skill: 'Creando skill', actualizar_kit: 'Actualizando el kit', ordenar_carpeta: 'Ordenando proyectos' };

function pintarEtiquetaModo(modo) {
  $('#etq-modo').hidden = !ETIQUETAS_MODO[modo];
  $('#etq-modo').textContent = ETIQUETAS_MODO[modo] || '';
}

// Cuenta archivos distintos creados/modificados en toda la conversación (no solo
// el turno en curso) — señal rápida de una deriva de sobre-generación sin tener
// que hacer scroll por todo el chat.
function pintarContadorArchivos(c) {
  const el = $('#contador-archivos');
  const archivos = new Set((c?.mensajes || []).flatMap(m => m.archivos || []));
  el.hidden = archivos.size === 0;
  el.textContent = archivos.size === 1 ? '1 archivo' : `${archivos.size} archivos`;
  el.title = [...archivos].map(a => a.split('/').pop()).join(', ');
}

function iniciarModo(modo, texto) {
  nuevaConversacion();
  E.modoPendiente = modo;
  E.personalidad = null;
  pintarPersonalidades();
  pintarEtiquetaModo(modo);
  $('#texto').value = texto;
  enviar();
}

const crearPersonalidad = idea => iniciarModo('crear_personalidad',
  'Quiero crear una personalidad nueva.' + (idea ? ` Idea inicial: ${idea}` : ' Aún no tengo clara la idea: ayúdame a definirla.'));

const crearSkill = idea => iniciarModo('crear_skill',
  'Quiero crear una skill nueva.' + (idea ? ` Idea inicial: ${idea}` : ' Aún no tengo clara la idea: ayúdame a definirla.'));

const ordenarCarpeta = async () => {
  if (!await confirmar(`${E.ajustes.nombre} evaluará la carpeta de proyectos y te propondrá cómo agruparla. Nada se mueve sin que apruebes el plan, y se puede deshacer. ¿Empezar?`, 'Empezar')) return;
  iniciarModo('ordenar_carpeta', 'Ordena mi carpeta de proyectos: evalúa su contenido y propónme cómo agruparla.');
};

// ---------- skills rápidas ----------
const cargarSkills = conError(async () => {
  E.skills = await api('/api/skills');
  const cont = $('#skills-rapidas');
  cont.innerHTML = '';
  for (const s of E.skills.filter(x => x.fijada)) {
    const b = document.createElement('button');
    b.title = s.descripcion || s.nombre;
    b.innerHTML = `${icono('bombilla')}<b>${esc(s.etiqueta)}</b><small>${esc(s.descripcion || 'Skill')}</small>`;
    b.onclick = () => { $('#texto').value = `/${s.nombre} `; $('#texto').focus(); autoAltura(); };
    cont.append(b);
  }
  const nueva = document.createElement('button');
  nueva.className = 'nueva';
  nueva.innerHTML = `${icono('mas')}<b>Añadir skill</b><small>El asistente te entrevista y la crea</small>`;
  nueva.onclick = () => { $('#form-skill').reset(); $('#dlg-skill').showModal(); };
  const elegir = document.createElement('button');
  elegir.className = 'nueva';
  elegir.innerHTML = `${icono('check')}<b>Elegir skills</b><small>Qué botones aparecen aquí</small>`;
  elegir.onclick = abrirElegirSkills;
  cont.append(nueva, elegir);
});

function abrirElegirSkills() {
  const lista = $('#lista-elegir-skills');
  lista.innerHTML = '';
  const grupo = (titulo, skills) => {
    if (!skills.length) return;
    const h = document.createElement('h4');
    h.textContent = titulo;
    lista.append(h);
    for (const s of skills) {
      const l = document.createElement('label');
      l.className = 'opcion';
      l.innerHTML = `<input type="checkbox" value="${esc(s.nombre)}" ${s.fijada ? 'checked' : ''}><span><b>${esc(s.etiqueta)}</b><small>${esc(s.descripcion || '')}</small></span>`;
      lista.append(l);
    }
  };
  grupo('Tus skills', E.skills.filter(s => s.propia));
  grupo('Otras skills', E.skills.filter(s => !s.propia));
  $('#dlg-elegir-skills').showModal();
}

const registrarUsoSkill = conError(async texto => {
  const nombre = /^\/([\w.:-]+)/.exec(texto)?.[1];
  if (nombre && E.skills?.some(s => s.nombre === nombre)) await api('/api/skills/uso', { method: 'POST', body: JSON.stringify({ nombre }) });
});

function autoAltura() { const t = $('#texto'); t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 200) + 'px'; }

// ---------- adjuntos ----------
function pintarAdjuntos() {
  const c = $('#adjuntos-pend');
  c.innerHTML = '';
  E.adjuntos.forEach((a, i) => {
    const s = document.createElement('span');
    s.className = 'chip';
    s.innerHTML = `${esc(a.nombre)}<button title="Quitar">${icono('x')}</button>`;
    s.querySelector('button').onclick = () => { E.adjuntos.splice(i, 1); pintarAdjuntos(); };
    c.append(s);
  });
}

const subir = conError(async files => {
  for (const f of files) {
    const fd = new FormData();
    fd.append('fichero', f);
    E.adjuntos.push(await api('/api/adjuntar', { method: 'POST', body: fd }));
    pintarAdjuntos();
  }
});

// ---------- personalidades ----------
function pintarPersonalidades() {
  const c = $('#lista-pers');
  c.innerHTML = '';
  const todas = [...E.personalidades, { id: null, nombre: 'Asistente general', rol: '', descripcion: E.ajustes.nombre + ', el orquestador: equilibrado, útil y versátil.' }];
  for (const p of todas) {
    const b = document.createElement('button');
    b.className = `pers ${E.personalidad === p.id ? 'activo' : ''}`;
    b.innerHTML = `${avatarHtml(p.id, false)}<div><b>${esc(p.nombre)}${p.rol ? ` (${esc(p.rol)})` : ''}</b><small>${esc(p.descripcion)}</small></div>${icono('check', 'marca-sel')}`;
    b.onclick = () => elegirPersonalidad(p.id);
    c.append(b);
  }
  const act = E.personalidades.find(p => p.id === E.personalidad);
  $('#nombre-activo').textContent = act?.nombre || E.ajustes.nombre;
}

const elegirPersonalidad = conError(async id => {
  E.personalidad = id;
  pintarPersonalidades();
  if (E.conv?.id) {
    await api(`/api/conversaciones/${E.conv.id}`, { method: 'PATCH', body: JSON.stringify({ personalidad: id }) });
    E.conv.personalidad = id;
  }
  const p = E.personalidades.find(x => x.id === id);
  aviso(p ? `Habla ${p.nombre}${p.rol ? ', ' + p.rol : ''}.` : 'Habla ' + E.ajustes.nombre + '.');
});

const cargarPersonalidades = conError(async () => {
  E.personalidades = await api('/api/personalidades');
  pintarPersonalidades();
});

// ---------- árbol de proyectos ----------
const abiertos = new Set();

// Popup de descripción al dejar el cursor 2s sobre un nodo con "desc" (DESCRIPCION.md local,
// o el campo que ya trae el servidor de archivos para lo compartido).
let elDescripcion = null;
function ocultarDescripcion() { elDescripcion?.remove(); elDescripcion = null; }
function mostrarDescripcion(n, texto) {
  ocultarDescripcion();
  elDescripcion = document.createElement('div');
  elDescripcion.className = 'tip-proyecto';
  elDescripcion.textContent = texto;
  document.body.append(elDescripcion);
  const r = n.getBoundingClientRect(), tr = elDescripcion.getBoundingClientRect();
  let left = Math.min(r.left, window.innerWidth - tr.width - 8);
  let top = r.bottom + 6;
  if (top + tr.height > window.innerHeight - 8) top = r.top - tr.height - 6;
  elDescripcion.style.left = `${Math.max(8, left)}px`;
  elDescripcion.style.top = `${Math.max(8, top)}px`;
}
function engancharDescripcion(n, texto) {
  let espera = null;
  n.addEventListener('mouseenter', () => { clearTimeout(espera); espera = setTimeout(() => mostrarDescripcion(n, texto), 2000); });
  n.addEventListener('mouseleave', () => { clearTimeout(espera); ocultarDescripcion(); });
  n.addEventListener('mousedown', () => { clearTimeout(espera); ocultarDescripcion(); });
}

async function pintarNivel(cont, ruta, remoto = false) {
  const r = await api(`${remoto ? '/api/compartidos/arbol' : '/api/arbol'}?ruta=${encodeURIComponent(ruta)}`);
  cont.innerHTML = '';
  for (const it of r.items) {
    const clave = (remoto ? 'compartido:' : '') + it.ruta;
    const fila = document.createElement('div');
    const n = document.createElement('div');
    n.className = 'nodo';
    const ext = it.nombre.split('.').pop().toLowerCase();
    n.innerHTML = it.dir
      ? `${icono('flecha', 'flecha')}${icono('carpeta', 'ico-c')}<span>${esc(it.nombre)}</span>`
      : `<span style="width:16px"></span>${icono('archivo', 'ico-f ' + ext)}<span>${esc(it.nombre)}</span>`;
    // Con descripción (DESCRIPCION.md local, o el "desc" que ya trae servidor para lo
    // compartido) el popup al pasar 2s el cursor la sustituye; si no, el title nativo con la ruta.
    if (it.desc) engancharDescripcion(n, it.desc); else n.title = it.ruta;
    fila.append(n);
    if (it.dir) {
      const hijos = document.createElement('div');
      hijos.className = 'hijos';
      fila.append(hijos);
      const alternar = conError(async () => {
        if (abiertos.has(clave)) { abiertos.delete(clave); hijos.innerHTML = ''; n.classList.remove('abierto'); }
        else { abiertos.add(clave); n.classList.add('abierto'); await pintarNivel(hijos, it.ruta, remoto); }
      });
      n.onclick = alternar;
      if (abiertos.has(clave)) { n.classList.add('abierto'); await pintarNivel(hijos, it.ruta, remoto); }
    } else {
      n.onclick = () => abrirArchivo(it.ruta, remoto);
    }
    cont.append(fila);
  }
  return r;
}

// Nodo fijo "Proyectos compartidos": lo que hay en el servidor de archivos de la LAN aparte de su
// propia carpeta de actualización y las de backup. Mismo árbol, pero contra /api/compartidos/*
// en vez del sistema de archivos local.
function nodoCompartidos(cont) {
  const clave = 'compartido:';
  const fila = document.createElement('div');
  const n = document.createElement('div');
  n.className = 'nodo';
  n.innerHTML = `${icono('flecha', 'flecha')}${icono('carpeta', 'ico-c')}<span>Proyectos compartidos</span>`;
  n.title = 'Servidor de archivos · ' + E.ajustes.actualizaciones_servidor;
  fila.append(n);
  const hijos = document.createElement('div');
  hijos.className = 'hijos';
  fila.append(hijos);
  const alternar = conError(async () => {
    if (abiertos.has(clave)) { abiertos.delete(clave); hijos.innerHTML = ''; n.classList.remove('abierto'); }
    else { abiertos.add(clave); n.classList.add('abierto'); await pintarNivel(hijos, '', true); }
  });
  n.onclick = alternar;
  cont.append(fila);
  if (abiertos.has(clave)) { n.classList.add('abierto'); pintarNivel(hijos, '', true); }
}

// ---------- paneles plegables (columna derecha) ----------
// El estado de cada panel (data-panel) se recuerda en localStorage.
function iniciarPaneles() {
  let plegados = {};
  try { plegados = JSON.parse(localStorage.getItem('ui-paneles') || '{}'); } catch { /* sin almacenamiento o valor roto: todo desplegado */ }
  document.querySelectorAll('.panel.plegable').forEach(panel => {
    const id = panel.dataset.panel;
    const aplicar = plegado => {
      panel.classList.toggle('plegada', plegado);
      panel.dispatchEvent(new CustomEvent('plegado', { detail: plegado }));
    };
    aplicar(!!plegados[id]);
    const alternar = () => {
      plegados[id] = !panel.classList.contains('plegada');
      aplicar(plegados[id]);
      try { localStorage.setItem('ui-paneles', JSON.stringify(plegados)); } catch { /* solo esta sesión */ }
    };
    panel.querySelector('.plegar').onclick = alternar;
    panel.querySelector('.cab-panel h2').onclick = alternar;
  });
}

// ---------- grafo de memoria ----------
// Miniatura en la columna derecha (iframe /grafo/?mini=1) y pantalla completa (/grafo/).
// Si el módulo no está instalado, el backend da 404 y el panel no aparece.
async function iniciarGrafo() {
  const panel = $('#panel-grafo'), mini = $('#grafo-mini'), capa = $('#grafo-completo'), grande = $('#grafo-grande');
  const r = await fetch('/grafo/datos.json', { cache: 'no-store' });
  if (r.status === 404) { console.info('Grafo de memoria no disponible:', (await r.text()).slice(0, 200)); return; }
  panel.hidden = false;
  if (!r.ok) {
    panel.querySelector('.mini-grafo').innerHTML = `<p class="error-grafo">No se pudo cargar el grafo (HTTP ${r.status}).</p>`;
    return;
  }
  const URL_MINI = '/grafo/?mini=1';
  // La miniatura solo anima si se ve: plegada o con la grande abierta, se descarga.
  const ponerMini = () => {
    const quiere = !panel.classList.contains('plegada') && capa.hidden ? URL_MINI : 'about:blank';
    if (mini.getAttribute('src') !== quiere) mini.setAttribute('src', quiere);
  };
  const abrir = () => { capa.hidden = false; if (!grande.getAttribute('src')) grande.src = '/grafo/'; ponerMini(); grande.focus(); };
  const cerrar = () => { capa.hidden = true; ponerMini(); };
  panel.addEventListener('plegado', ponerMini);
  $('#abrir-grafo').onclick = abrir;
  window.addEventListener('message', ev => {
    if (ev.origin !== location.origin || !ev.data || typeof ev.data.grafo !== 'string') return;
    if (ev.data.grafo === 'abrir') abrir();
    else if (ev.data.grafo === 'cerrar') cerrar();
  });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !capa.hidden) cerrar(); });
  ponerMini();
}

const cargarArbol = conError(async () => {
  const r = await pintarNivel($('#arbol'), '');
  $('#raiz-nombre').textContent = r.raiz;
  if (E.ajustes?.actualizaciones_servidor) nodoCompartidos($('#arbol'));
});
function refrescarArbolAbierto() { cargarArbol(); }

// ---------- visor de archivos ----------
function tablaCsv(texto) {
  const filas = texto.split(/\r?\n/).filter(Boolean).slice(0, 301);
  const sep = (filas[0].match(/;/g) || []).length > (filas[0].match(/,/g) || []).length ? ';' : ',';
  const partir = l => l.split(sep).map(c => c.replace(/^"|"$/g, ''));
  const [cab, ...resto] = filas.map(partir);
  return `<table><thead><tr>${cab.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>` +
    resto.map(f => `<tr>${f.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('') + '</tbody></table>' +
    (filas.length > 300 ? '<p class="sub">Mostrando las primeras 300 filas.</p>' : '');
}

const abrirArchivo = conError(async (ruta, remoto = false) => {
  const dlg = $('#dlg-archivo'), cuerpo = $('#dlg-archivo-cuerpo');
  const nombre = ruta.split('/').pop(), ext = nombre.split('.').pop().toLowerCase();
  const url = `${remoto ? '/api/compartidos/archivo' : '/api/archivo'}?ruta=${encodeURIComponent(ruta)}`;
  $('#dlg-archivo-titulo').textContent = nombre;
  $('#dlg-archivo-descargar').href = url + '&descargar=1';
  // Mencionar en el chat solo tiene sentido para archivos locales: Claude Code lee rutas de
  // este disco, no las de el servidor (que solo se sirven por HTTP).
  $('#dlg-archivo-mencionar').hidden = remoto;
  $('#dlg-archivo-mencionar').onclick = remoto ? null
    : () => { $('#texto').value += (/\s$|^$/.test($('#texto').value) ? '' : ' ') + ruta + ' '; dlg.close(); irA('chat'); $('#texto').focus(); };
  // El tipo real (mimetype) decide el visor: un .mp4 o un .zip no se intentan leer como texto.
  const info = await api(`${remoto ? '/api/compartidos/archivo/info' : '/api/archivo/info'}?ruta=${encodeURIComponent(ruta)}`);
  const tipo = info.tipo || '';
  const textual = !tipo || tipo.startsWith('text/') || /json|xml|javascript|x-sh|yaml|toml/.test(tipo);
  if (tipo.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp'].includes(ext)) cuerpo.innerHTML = `<img src="${url}" alt="" style="max-width:100%">`;
  else if (tipo.startsWith('video/')) cuerpo.innerHTML = `<video src="${url}" controls style="max-width:100%;max-height:70vh"></video>`;
  else if (tipo.startsWith('audio/')) cuerpo.innerHTML = `<audio src="${url}" controls style="width:100%"></audio>`;
  else if (ext === 'pdf' || tipo === 'application/pdf') cuerpo.innerHTML = `<iframe src="${url}" style="width:100%;height:100%;border:0"></iframe>`;
  else if (!textual) cuerpo.innerHTML = `<p class="sub">No hay vista previa para este tipo de archivo (${esc(tipo)}). Usa el botón de descargar.</p>`;
  else {
    const texto = await api(url);
    if (ext === 'md') renderMd(cuerpo, texto, true);
    else if (ext === 'csv') cuerpo.innerHTML = tablaCsv(texto);
    else {
      const l = hljs.getLanguage(ext) ? ext : null;
      cuerpo.innerHTML = `<pre><code class="hljs">${l ? hljs.highlight(texto, { language: l }).value : esc(texto)}</code></pre>`;
    }
  }
  dlg.showModal();
});

// ---------- páginas ----------
function irA(vista) {
  $$('#nav button').forEach(b => b.classList.toggle('activo', b.dataset.vista === vista));
  $$('.vista').forEach(v => v.hidden = v.id !== `vista-${vista}`);
  if (vista === 'agentes') pintarCatalogo('/api/agentes', '#rej-agentes');
  if (vista === 'skills') pintarCatalogo('/api/skills', '#rej-skills');
  if (vista === 'modelos') pintarModelos();
  if (vista === 'sesiones') pintarSesiones();
  if (vista === 'ajustes') pintarAjustes();
}

// ---------- sesiones del CLI ----------
const usd = n => `${(n ?? 0).toFixed(2).replace('.', ',')} $`;
const nombreModelo = id => String(id).replace(/^claude-/, '').replace(/-\d{8}$/, '').replace(/-(\d)-(\d)$/, ' $1.$2').replace(/-(\d)$/, ' $1');
const celda = c => (c && typeof c === 'object' && 'html' in c) ? c.html : esc(c);
function tabla(cab, filas) {
  return `<table class="tabla"><thead><tr>${cab.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${filas.map(f => `<tr>${f.map(c => `<td>${celda(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

const pintarSesiones = conError(async () => {
  const dias = +$('#ses-dias').value;
  $('#ses-estado').textContent = 'Leyendo transcripciones…';
  const d = await api(`/api/sesiones?dias=${dias}`);
  E.sesiones = d;
  $('#ses-estado').textContent = '';
  $('#ses-raiz').textContent = d.raiz;
  const cierre = d.umbrales[1];
  const delegaciones = Object.values(d.agentes).reduce((a, b) => a + b, 0);
  $('#ses-resumen').innerHTML = [
    ['Coste equivalente', usd(d.total_usd), `${d.sesiones.length} sesiones en ${d.dias} días`],
    [`Hilos de ${cierre} turnos o más`, `${d.largas}`, `${usd(d.largas_usd)} · ${d.total_usd ? Math.round(100 * d.largas_usd / d.total_usd) : 0} % del coste`],
    ['Delegaciones en subagentes', `${delegaciones}`, Object.entries(d.agentes).map(([k, v]) => `${k} ${v}`).join(' · ') || 'ninguna'],
  ].map(([t, v, s]) => `<div class="item"><p>${esc(t)}</p><h3 class="ses-cifra">${esc(v)}</h3><div class="meta">${esc(s)}</div></div>`).join('');
  $('#ses-modelos').innerHTML = d.modelos.length ? tabla(['Modelo', 'Turnos', '$ equiv.', '%', '$ en releer caché', 'Contexto/turno', 'Turnos de subagente'],
    d.modelos.map(m => [nombreModelo(m.modelo), m.turnos, usd(m.usd), `${m.pct} %`, usd(m.usd_cache_read), `${Math.round(m.ctx_medio / 1000)}k`, m.turnos_sub]))
    : '<p class="sub">Sin turnos en ese periodo.</p>';
  if (d.sin_precio.length) $('#ses-estado').textContent = `Sin precio conocido (coste 0): ${d.sin_precio.join(', ')}`;
  pintarListaSesiones();
});

function pintarListaSesiones() {
  const d = E.sesiones;
  if (!d) return;
  const ses = $('#ses-largas').checked ? d.sesiones.filter(s => s.nivel > 0) : d.sesiones;
  $('#ses-lista').innerHTML = ses.length ? tabla(['Última respuesta', 'Proyecto', 'Título', 'Turnos', '$ equiv.', 'Modelos', 'Subagentes', ''],
    ses.map(s => [fecha(Date.parse(s.fin) / 1000), { html: `<span title="${esc(s.carpeta || '')}">${esc(s.proyecto)}</span>` }, s.titulo,
      { html: `<span class="turnos nivel-${s.nivel}" title="contexto medio ${Math.round(s.ctx_medio / 1000)}k por turno">${s.turnos}</span>` }, usd(s.usd),
      Object.entries(s.modelos).map(([k, v]) => `${nombreModelo(k)} ${v}`).join(', '),
      s.sub_turnos ? `${s.sub_turnos} turnos · ${usd(s.sub_usd)}` : '—',
      { html: `<span class="ses-acciones">${s.estado_md ? `<button class="secundario peq" data-estado="${esc(s.carpeta)}">ESTADO.md</button>` : ''}<button class="secundario peq" data-reabrir="${esc(s.id)}" title="Abre un terminal con claude --resume en ${esc(s.carpeta || '')}">Reabrir</button></span>` }]))
    : '<p class="sub">No hay sesiones en ese periodo.</p>';
  $$('#ses-lista [data-estado]').forEach(b => b.onclick = () => abrirArchivo(b.dataset.estado + '/ESTADO.md'));
  $$('#ses-lista [data-reabrir]').forEach(b => b.onclick = conError(async () => {
    b.disabled = true;
    try {
      const r = await api(`/api/sesiones/${b.dataset.reabrir}/reabrir`, { method: 'POST' });
      aviso(`Terminal abierto: ${r.nombre}`);
    } finally { b.disabled = false; }
  }));
}
$('#ses-dias').onchange = () => pintarSesiones();
$('#ses-largas').onchange = pintarListaSesiones;

const pintarCatalogo = conError(async (url, sel) => {
  const items = await api(url);
  $(sel).innerHTML = items.length ? items.map(i => `<div class="item"><h3>${esc(i.nombre)}<span class="etiqueta">${esc(i.origen)}</span></h3>
    <p>${esc(i.descripcion)}</p><div class="meta">${i.herramientas ? 'Herramientas: ' + esc(i.herramientas) : ''}${i.modelo ? ' · Modelo: ' + esc(i.modelo) : ''}</div></div>`).join('')
    : '<p class="sub">No hay ninguno instalado.</p>';
});

function pintarModelos() {
  $('#rej-modelos').innerHTML = E.modelos.map(m => `<div class="item seleccionable ${m.id === E.ajustes.modelo ? 'seleccionado' : ''}" data-id="${m.id}">
    <h3>${esc(m.nombre)}${m.id === E.ajustes.modelo ? '<span class="etiqueta">por defecto</span>' : ''}</h3><p>${esc(m.desc)}</p></div>`).join('');
  $$('#rej-modelos .item').forEach(el => el.onclick = conError(async () => {
    E.ajustes = await api('/api/ajustes', { method: 'PUT', body: JSON.stringify({ modelo: el.dataset.id }) });
    if (!E.conv) $('#sel-modelo').value = E.ajustes.modelo;
    pintarModelos();
    aviso('Modelo por defecto actualizado');
  }));
}

function pintarAjustes() {
  const f = $('#form-ajustes');
  f.nombre.value = E.ajustes.nombre;
  f.raiz.value = E.ajustes.raiz;
  f.permisos.innerHTML = E.ajustes.opciones_permisos.map(p => `<option>${p}</option>`).join('');
  f.permisos.value = E.ajustes.permisos;
  f.tema.value = E.ajustes.tema;
  f.actualizaciones_servidor.value = E.ajustes.actualizaciones_servidor || '';
  f.herramientas.value = E.ajustes.herramientas || '';
  f.sugerencias.value = E.ajustes.sugerencias === false ? 'no' : 'si';
  pintarAjustesVoz(f);
}

// ---------- actualizaciones ----------
const VOZ_CAMPOS = { voz_velocidad: v => `${v > 0 ? '+' : ''}${v} %`, voz_tono: v => `${v > 0 ? '+' : ''}${v} Hz`, voz_volumen: v => `${v > 0 ? '+' : ''}${v} %` };

function pintarAjustesVoz(f) {
  for (const [k, fmt] of Object.entries(VOZ_CAMPOS)) {
    f[k].value = E.ajustes[k];
    const sal = f.querySelector(`output[data-de=${k}]`);
    sal.textContent = fmt(Number(f[k].value));
    f[k].oninput = () => { sal.textContent = fmt(Number(f[k].value)); };
  }
  cargarVoces(f);
}

// Lista agrupada: idioma de la interfaz (español) primero, luego las multilingües y el resto por idioma
async function cargarVoces(f) {
  const sel = f.voz, actual = E.ajustes.voz;
  sel.innerHTML = `<option value="${esc(actual)}">${esc(actual)} (cargando lista…)</option>`;
  sel.value = actual;
  let voces;
  try { voces = await api('/api/voz/voces'); } catch (e) {
    sel.innerHTML = `<option value="${esc(actual)}">${esc(actual)}</option>`;
    $('#voz-estado').textContent = 'No se pudo cargar la lista de voces: ' + e.message;
    return;
  }
  $('#voz-estado').textContent = `${voces.length} voces disponibles.`;
  const grupos = new Map([['Español', []], ['Multilingües (hablan varios idiomas)', []]]);
  for (const v of voces) {
    const g = v.locale.startsWith('es-') ? 'Español' : v.multilingue ? 'Multilingües (hablan varios idiomas)' : v.locale;
    if (!grupos.has(g)) grupos.set(g, []);
    grupos.get(g).push(v);
  }
  const genero = g => g === 'Female' ? 'mujer' : g === 'Male' ? 'hombre' : g;
  sel.innerHTML = [...grupos].filter(([, vs]) => vs.length).map(([g, vs]) => `<optgroup label="${esc(g)}">${vs.map(v =>
    `<option value="${esc(v.id)}">${esc(v.nombre)} · ${esc(v.locale)} · ${esc(genero(v.genero))}</option>`).join('')}</optgroup>`).join('');
  if (!voces.some(v => v.id === actual)) sel.insertAdjacentHTML('afterbegin', `<option value="${esc(actual)}">${esc(actual)} (no está en la lista)</option>`);
  sel.value = actual;
}

// Al arrancar: ¿hay una versión publicada más nueva? (servidor en Ajustes; sin servidor no se mira nada)
async function comprobarActualizacion() {
  const b = $('#btn-update');
  b.hidden = true;
  E.actualizacion = null;
  try {
    const r = await api('/api/actualizacion');
    if (!r.configurado) return;
    E.actualizacion = r;
    if (r.estado === 'disponible') {
      b.hidden = false;
      b.title = `Versión ${r.remota.version} publicada (instalada: ${r.instalada || 'desconocida'})`;
    }
  } catch (e) {
    E.actualizacion = { error: e.message };
  }
  pintarVersion();
}

$('#btn-update').onclick = conError(async () => {
  const r = E.actualizacion;
  const ok = await confirmar(`¿Instalar la versión ${r.remota.version} (${r.remota.archivos} archivos, ${Math.round(r.remota.tamano / 1024)} KB)? `
    + 'Se hace copia de seguridad, se reinicia la interfaz unos segundos y, si algo falla, vuelve sola a la versión actual.', 'Instalar');
  if (!ok) return;
  await api('/api/actualizacion/instalar', { method: 'POST' });
  seguirActualizacion(r.remota.version);
});

// Mientras se instala, el servidor se reinicia: los fallos de conexión son normales y se reintenta.
async function seguirActualizacion(version) {
  const b = $('#btn-update');
  b.disabled = true;
  const fin = Date.now() + 5 * 60 * 1000;
  while (Date.now() < fin) {
    await new Promise(r => setTimeout(r, 1500));
    let s;
    try { s = await api('/api/actualizacion/estado'); } catch { b.textContent = 'reiniciando…'; continue; }
    b.textContent = { descargando: 'descargando…', comprobando: 'comprobando…', instalando: 'instalando…',
      reiniciando: 'reiniciando…', revirtiendo: 'revirtiendo…' }[s.estado] || b.textContent;
    b.title = s.mensaje || '';
    if (s.estado === 'ok') { aviso(`Actualizada a ${version}. Recargando…`); setTimeout(() => location.reload(), 1200); return; }
    if (s.estado === 'revertido' || s.estado === 'error') {
      b.disabled = false; b.textContent = 'update disponible';
      aviso(s.mensaje, 'error');
      return comprobarActualizacion();
    }
  }
  b.disabled = false; b.textContent = 'update disponible';
  aviso('La actualización no ha terminado en 5 minutos: mira datos/actualizacion.log.', 'error');
}

// Kit completo (reglas, agentes, skills): si hay uno publicado más nuevo que la marca del CLAUDE.md, botón que lo
// descarga y abre una conversación en la que el asistente lo aplica (fusiona y pregunta; no se sustituye nada).
async function comprobarKit() {
  const b = $('#btn-kit');
  b.hidden = true;
  try {
    const r = await api('/api/kit');
    if (!r.configurado || !r.publicado || !r.disponible) return;
    E.kit = r;
    b.textContent = `kit ${r.remoto.version} disponible`;
    b.title = `Kit ${r.remoto.version} (${r.remoto.fecha}) publicado; instalado: ${r.instalada || 'sin marca'}`;
    b.hidden = false;
  } catch (e) {
    b.hidden = false; b.textContent = 'kit: error'; b.title = `No se pudo comprobar el kit: ${e.message}`; E.kit = null;
  }
}

$('#btn-kit').onclick = conError(async () => {
  if (!E.kit) return aviso($('#btn-kit').title, 'error');
  const ok = await confirmar(`¿Actualizar el kit a ${E.kit.remoto.version}? Se descarga y se abre una conversación en la que `
    + `${E.ajustes.nombre} lo aplica: copia de seguridad, fusión de lo nuevo y te pregunta antes de cambiar nada que ya exista. `
    + 'Tarda unos minutos, consume como una sesión normal y tienes que estar delante para aprobar.', 'Actualizar');
  if (!ok) return;
  const p = await api('/api/kit/preparar', { method: 'POST' });
  iniciarModo('actualizar_kit', `Actualiza el kit del asistente a la versión ${p.version} (instalada: ${p.instalada || 'sin marca de versión'}). `
    + `La interfaz ya lo ha descargado y comprobado en ${p.carpeta}: sigue su promptinicial.md como actualización de esta instalación.`);
  $('#btn-kit').hidden = true;
});

// ---------- sistema ----------
function pintarVersion() {
  const s = E.sistema, vi = $('#version-inst'), r = E.actualizacion;
  if (!s) return;
  $('#info-claude').textContent = [s.claude && `Motor: ${s.claude}`, r?.instalada && `Interfaz: ${r.instalada}`].filter(Boolean).join(' · ');
  vi.hidden = !s.instalacion;
  if (!s.instalacion) return;
  vi.textContent = s.instalacion.version;
  const ui = r?.error ? `No se pudo comprobar si hay actualizaciones: ${r.error}`
    : r?.estado === 'al_dia' ? `Interfaz al día (${r.remota.version})`
    : r?.estado === 'cambios_locales' ? `Interfaz con cambios sin publicar (última publicada: ${r.remota.version})`
    : r?.estado === 'disponible' ? `Interfaz: hay una versión nueva (${r.remota.version})` : '';
  vi.title = `Instalación ${s.instalacion.version} (${s.instalacion.fecha})${s.claude ? ' · ' + s.claude : ''}${ui ? '\n' + ui : ''}`;
}

function barra(fila, pct, texto) {
  const f = $(fila);
  f.querySelector('.barra div').style.width = `${Math.min(100, pct)}%`;
  const b = f.querySelector('.barra');
  b.classList.toggle('media', pct >= 75 && pct < 90);
  b.classList.toggle('alta', pct >= 90);
  f.querySelector('em').textContent = texto;
}

async function sondearSistema() {
  try {
    const s = await api('/api/sistema');
    E.usuario = s.usuario;
    $('.sis-estado .punto').className = `punto ${s.listo ? 'ok' : 'mal'}`;
    $('#sis-texto').textContent = s.listo ? 'Sistema preparado' : 'No se encuentra claude';
    E.sistema = s;
    pintarVersion();
    $('#fila-gpu').hidden = $('#fila-vram').hidden = !s.gpu;
    if (s.gpu) {
      barra('#fila-gpu', s.gpu.uso, `${Math.round(s.gpu.uso)}%`);
      barra('#fila-vram', 100 * s.gpu.usada / s.gpu.total, `${s.gpu.usada.toFixed(1)} / ${Math.round(s.gpu.total)} GB`);
    }
    barra('#fila-ram', 100 * s.ram.usada / s.ram.total, `${s.ram.usada.toFixed(1)} / ${s.ram.total.toFixed(1)} GB`);
    if (s.cpu != null) barra('#fila-cpu', s.cpu, `${s.cpu}%`);
  } catch (e) {
    $('.sis-estado .punto').className = 'punto mal';
    $('#sis-texto').textContent = 'Servidor no disponible';
  }
}

// Límites de la suscripción (/usage del CLI). La barra es lo gastado; el texto, cuándo se reinicia.
function reinicio(iso) {
  const f = new Date(iso), hm = f.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  return f.toDateString() === new Date().toDateString() ? hm : `${f.toLocaleDateString('es-ES', { weekday: 'short' })} ${hm}`;
}

async function sondearLimites() {
  const filas = { session: '#fila-sesion', weekly_all: '#fila-semana' };
  try {
    const r = await api('/api/limites');
    const hm = ms => new Date(ms).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    for (const [tipo, fila] of Object.entries(filas)) {
      const l = r.limites.find(x => x.tipo === tipo);
      $(fila).hidden = !l && !r.sin_datos;
      if (!l) {
        if (r.sin_datos) { barra(fila, 0, 'sin datos'); $(fila).title = `${r.motivo}; se reintenta en 1 min.`; }
        continue;
      }
      // Valor anterior cuando /usage no responde ahora: mismo dato con «!» y la explicación en el título.
      barra(fila, l.pct, `${l.pct}% · ${reinicio(l.reinicio)}${r.obsoleto ? ' !' : ''}`);
      const pasado = new Date(l.reinicio) < new Date();
      $(fila).title = (r.obsoleto ? `¡Último valor conocido, de las ${hm(r.desde * 1000)}! ${r.motivo}.`
        + (pasado ? ' Ese límite ya se ha reiniciado desde entonces.' : '') + ' Se reintenta en 1 min.\n' : '')
        + `${l.pct}% gastado (quedan ${100 - l.pct}%) · se reinicia ${new Date(l.reinicio).toLocaleString('es-ES', { weekday: 'long', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`;
    }
  } catch (e) {
    for (const fila of Object.values(filas)) {
      $(fila).hidden = false; $(fila).querySelector('em').textContent = 'error'; $(fila).title = `No se pudieron leer los límites: ${e.message}`;
    }
  }
}

// ---------- búsqueda en conversación ----------
function buscarEnConversacion(q) {
  $$('#mensajes mark').forEach(m => m.replaceWith(document.createTextNode(m.textContent)));
  $$('#mensajes .md').forEach(n => n.normalize());
  if (!q) { $('#buscar-cuenta').textContent = ''; return; }
  let total = 0;
  const ql = q.toLowerCase();
  $$('#mensajes .md').forEach(md => {
    const w = document.createTreeWalker(md, NodeFilter.SHOW_TEXT);
    const nodos = [];
    while (w.nextNode()) if (w.currentNode.data.toLowerCase().includes(ql)) nodos.push(w.currentNode);
    for (const t of nodos) {
      const frag = document.createDocumentFragment();
      let resto = t.data;
      for (let i; (i = resto.toLowerCase().indexOf(ql)) !== -1;) {
        frag.append(resto.slice(0, i));
        const m = document.createElement('mark');
        m.textContent = resto.slice(i, i + q.length);
        frag.append(m);
        resto = resto.slice(i + q.length);
        total++;
      }
      frag.append(resto);
      t.replaceWith(frag);
    }
  });
  const primero = $('#mensajes mark');
  primero?.scrollIntoView({ block: 'center' });
  $('#buscar-cuenta').textContent = `${total} coincidencia${total === 1 ? '' : 's'}`;
}

// ---------- eventos ----------
function confirmar(texto, boton = 'Borrar') {
  return new Promise(ok => {
    const d = $('#dlg-confirmar');
    $('#confirmar-texto').textContent = texto;
    d.querySelector('button[value=si]').textContent = boton;
    d.onclose = () => ok(d.returnValue === 'si');
    d.showModal();
  });
}

const renombrar = conError(async () => {
  if (!E.conv?.id) return aviso('Envía un primer mensaje para crear la conversación.');
  const h = $('#titulo-conv');
  h.contentEditable = 'true';
  h.focus();
  document.getSelection().selectAllChildren(h);
  const guardar = conError(async () => {
    h.contentEditable = 'false';
    const t = h.textContent.trim();
    if (!t || t === E.conv.titulo) { h.textContent = E.conv.titulo; return; }
    await api(`/api/conversaciones/${E.conv.id}`, { method: 'PATCH', body: JSON.stringify({ titulo: t }) });
    E.conv.titulo = t;
    cargarConversaciones();
  });
  h.onblur = guardar;
  h.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); h.blur(); } if (e.key === 'Escape') { h.textContent = E.conv.titulo; h.blur(); } };
});

const exportar = () => E.conv?.id ? (location.href = `/api/conversaciones/${E.conv.id}/exportar`) : aviso('No hay nada que exportar todavía.');

// Remote Control solo funciona en sesiones interactivas: el servidor abre un terminal con
// `claude --resume <sesión> --remote-control` y desde ahí se sigue en el móvil o en claude.ai.
const continuarEnRemoto = conError(async () => {
  if (!E.conv?.id) return aviso('Envía un mensaje primero: todavía no hay conversación que continuar.');
  if (E.enCurso) return aviso('Espera a que termine la respuesta en curso (o detenla).');
  await api(`/api/conversaciones/${E.conv.id}/remoto`, { method: 'POST' });
  aviso('Terminal abierto: la sesión aparecerá en la app de Claude (móvil o claude.ai/code).');
});

const borrar = conError(async () => {
  if (!E.conv?.id) return;
  if (!(await confirmar(`¿Borrar la conversación «${E.conv.titulo}»? No se puede deshacer.`))) return;
  await api(`/api/conversaciones/${E.conv.id}`, { method: 'DELETE' });
  E.conv = null;
  pintarConversacion();
  cargarConversaciones();
  aviso('Conversación borrada');
});

function modoAvanzado(activar) {
  $('#mensajes').classList.toggle('avanzado', activar);
  $('#btn-avanzado').classList.toggle('activo', activar);
  $('#btn-avanzado').title = activar ? 'Modo avanzado activado: ocultar el detalle' : 'Modo avanzado: ver qué está haciendo por dentro';
  try { localStorage.setItem('ui-avanzado', activar ? '1' : '0'); } catch { /* sin almacenamiento: solo esta sesión */ }
}

// ── Desplegable de comandos «/» ── La lista la da el backend (lo que declara el CLI + los de la
// interfaz). Filtra mientras se escribe; tras 2 s con el ratón encima de uno, enseña su ayuda.
const CMD = { lista: null, filtrados: [], sel: 0, modo: 'cmd', actual: null, reloj: null };
const TIPOS_CMD = { interfaz: 'interfaz', skill: 'skill', propio: 'propio' };
async function cargarComandos() { CMD.lista = await api('/api/comandos'); }
function argsComando(c) { return c?.args === 'modelos' ? E.modelos.map(m => ({ nombre: m.id, corto: m.desc, desc: m.desc })) : null; }
function cerrarComandos() { $('#menu-comandos').hidden = true; ocultarAyudaComando(); CMD.filtrados = []; }
function filtrarComandos() {
  const v = $('#texto').value, m = v.match(/^\/(\S*)(\s+(\S*))?$/);
  if (!CMD.lista || !m) return cerrarComandos();
  const q = m[1].toLowerCase();
  if (m[2] === undefined) {
    const n = c => c.nombre.toLowerCase();
    CMD.modo = 'cmd';
    CMD.filtrados = [...CMD.lista.filter(c => n(c).startsWith(q)), ...CMD.lista.filter(c => !n(c).startsWith(q) && n(c).includes(q))];
  } else {
    const c = CMD.lista.find(x => x.nombre.toLowerCase() === q), ops = argsComando(c), a = (m[3] || '').toLowerCase();
    if (!ops) return cerrarComandos();
    CMD.modo = 'arg'; CMD.actual = c;
    CMD.filtrados = ops.filter(o => o.nombre.startsWith(a));
    if (CMD.filtrados.length === 1 && CMD.filtrados[0].nombre === a) return cerrarComandos();
  }
  if (!CMD.filtrados.length) return cerrarComandos();
  CMD.sel = Math.min(CMD.sel, CMD.filtrados.length - 1);
  pintarComandos();
}
function pintarComandos() {
  const menu = $('#menu-comandos');
  menu.innerHTML = CMD.filtrados.map((c, i) => `<div class="cmd ${i === CMD.sel ? 'sel' : ''}" data-i="${i}">
    <span class="cmd-n">${CMD.modo === 'arg' ? esc(c.nombre) : '/' + esc(c.nombre)}</span>
    <span class="cmd-d">${esc(c.corto || '')}</span>${TIPOS_CMD[c.tipo] ? `<span class="cmd-t">${TIPOS_CMD[c.tipo]}</span>` : ''}</div>`).join('');
  menu.hidden = false;
  menu.querySelector('.sel')?.scrollIntoView({ block: 'nearest' });
}
function elegirComando(i) {
  const c = CMD.filtrados[i], t = $('#texto');
  if (!c) return;
  if (CMD.modo === 'arg') {
    t.value = `/${CMD.actual.nombre} ${c.nombre}`;
    cerrarComandos();
  } else {
    const conArgs = !!argsComando(c) || (c.uso || '').trim() !== '/' + c.nombre;
    t.value = '/' + c.nombre + (conArgs ? ' ' : '');
    CMD.sel = 0;
    conArgs ? filtrarComandos() : cerrarComandos();
  }
  t.focus(); t.setSelectionRange(t.value.length, t.value.length); autoAltura();
}
function ocultarAyudaComando() { clearTimeout(CMD.reloj); $('#ayuda-comando').hidden = true; }
function mostrarAyudaComando(i) {
  const c = CMD.filtrados[i], ay = $('#ayuda-comando'), menu = $('#menu-comandos');
  if (!c) return;
  const nombre = CMD.modo === 'arg' ? `/${CMD.actual.nombre} ${c.nombre}` : '/' + c.nombre;
  const ejemplos = c.ejemplos?.length ? `<div class="ay-s">Ejemplos</div>${c.ejemplos.map(e => `<code>${esc(e)}</code>`).join('')}` : '';
  ay.innerHTML = `<div class="ay-t"><code>${esc(nombre)}</code>${TIPOS_CMD[c.tipo] ? `<span class="cmd-t">${TIPOS_CMD[c.tipo]}</span>` : ''}</div>
    <p>${esc(c.desc || c.corto || '')}</p>${c.uso ? `<div class="ay-s">Uso</div><code>${esc(c.uso)}</code>` : ''}${ejemplos}`;
  ay.hidden = false;
  // A la derecha del desplegable si cabe; si no, encima.
  const caja = ay.parentElement.getBoundingClientRect(), r = menu.getBoundingClientRect();
  if (r.right + ay.offsetWidth + 12 < caja.right) {
    ay.style.left = `${r.right - caja.left + 8}px`; ay.style.bottom = `${caja.bottom - r.bottom}px`;
  } else {
    ay.style.left = `${r.left - caja.left}px`; ay.style.bottom = `${caja.bottom - r.top + 8}px`;
  }
}
function eventosComandos() {
  const t = $('#texto'), menu = $('#menu-comandos');
  t.addEventListener('input', () => {
    CMD.sel = 0;
    if (t.value === '/') cargarComandos().then(filtrarComandos).catch(e => aviso('No se pudo cargar la lista de comandos: ' + e.message, 'error'));
    filtrarComandos();
  });
  t.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== t) cerrarComandos(); }, 150));
  // Se registra antes que el Enter de enviar: con el desplegable abierto, las teclas son suyas.
  t.addEventListener('keydown', e => {
    if (menu.hidden) return;
    const n = CMD.filtrados.length, coger = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      coger(); CMD.sel = (CMD.sel + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; pintarComandos(); ocultarAyudaComando();
    } else if (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey && !e.isComposing)) {
      const c = CMD.filtrados[CMD.sel];
      const yaEscrito = CMD.modo === 'cmd' && t.value.trim() === '/' + c.nombre && !argsComando(c);
      if (e.key === 'Enter' && yaEscrito) return cerrarComandos();  // comando completo: que se envíe
      coger(); elegirComando(CMD.sel);
    } else if (e.key === 'Escape') {
      coger(); cerrarComandos();
    }
  });
  menu.addEventListener('mousedown', e => {
    const it = e.target.closest('.cmd');
    e.preventDefault();
    if (it) elegirComando(+it.dataset.i);
  });
  menu.addEventListener('mouseover', e => {
    const it = e.target.closest('.cmd');
    if (!it || it.dataset.i === CMD.hover) return;
    CMD.hover = it.dataset.i; ocultarAyudaComando();
    CMD.reloj = setTimeout(() => mostrarAyudaComando(+it.dataset.i), 2000);
  });
  menu.addEventListener('mouseleave', () => { CMD.hover = null; ocultarAyudaComando(); });
}
// Comandos que resuelve la propia interfaz: cada mensaje es un proceso nuevo del CLI, así que
// un /model enviado a Claude no duraría más que ese mensaje.
async function comandoInterfaz(texto) {
  const [, nombre, resto = ''] = texto.match(/^\/(\S+)\s*([\s\S]*)$/) || [];
  const arg = resto.trim(), limpiar = () => { $('#texto').value = ''; autoAltura(); cerrarComandos(); };
  if (nombre === 'model') {
    const m = E.modelos.find(x => x.id === arg.toLowerCase() || x.nombre.toLowerCase() === arg.toLowerCase());
    if (!m) { aviso(`Modelo no válido: «${arg}». Opciones: ${E.modelos.map(x => x.id).join(', ')}`, 'error'); return true; }
    $('#sel-modelo').value = m.id;
    limpiar(); aviso(`Modelo: ${m.nombre} (desde el siguiente mensaje)`);
    return true;
  }
  if (nombre === 'clear') { limpiar(); nuevaConversacion(); return true; }
  if (nombre === 'rename') {
    if (!arg) { aviso('Uso: /rename <título>', 'error'); return true; }
    if (!E.conv?.id) { aviso('Envía un primer mensaje para crear la conversación.'); return true; }
    await api(`/api/conversaciones/${E.conv.id}`, { method: 'PATCH', body: JSON.stringify({ titulo: arg }) });
    E.conv.titulo = arg; $('#titulo-conv').textContent = arg; cargarConversaciones(); limpiar();
    return true;
  }
  return false;
}

function eventos() {
  eventosDesplazamiento();
  eventosComandos();
  $('#btn-avanzado').onclick = () => modoAvanzado(!$('#mensajes').classList.contains('avanzado'));
  let avz = false;
  try { avz = localStorage.getItem('ui-avanzado') === '1'; } catch { /* sin almacenamiento */ }
  modoAvanzado(avz);
  $$('#nav button').forEach(b => b.onclick = () => irA(b.dataset.vista));
  $('#nueva-conv').onclick = nuevaConversacion;
  $('#btn-enviar').onclick = enviar;
  $('#texto').addEventListener('input', autoAltura);
  $('#texto').addEventListener('keydown', e => {
    const t = e.target;
    if (E.sugerencia && !t.value && (e.key === 'Tab' || (e.key === 'ArrowRight' && !e.shiftKey)) && !e.isComposing) {
      e.preventDefault();
      t.value = E.sugerencia;
      t.dispatchEvent(new Event('input'));
      t.setSelectionRange(t.value.length, t.value.length);
      mostrarSugerencia(null);
    }
  });
  $('#texto').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); enviar(); } });
  $('#btn-adjuntar').onclick = () => $('#fichero').click();
  $('#fichero').onchange = e => { subir([...e.target.files]); e.target.value = ''; };
  $('#centro').addEventListener('dragover', e => e.preventDefault());
  $('#centro').addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer.files.length) subir([...e.dataTransfer.files]); });
  $('#renombrar').onclick = renombrar;
  $('#btn-exportar').onclick = exportar;
  $('#btn-remoto').onclick = continuarEnRemoto;
  $('#btn-menu').onclick = e => { e.stopPropagation(); $('#menu-conv').hidden = !$('#menu-conv').hidden; };
  document.addEventListener('click', () => { $('#menu-conv').hidden = true; cerrarMenuLista(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') cerrarMenuLista(); });
  $('#lista-conv').addEventListener('scroll', cerrarMenuLista);
  $('#menu-conv').onclick = e => {
    const a = e.target.dataset.accion;
    if (a === 'exportar') exportar(); if (a === 'renombrar') renombrar(); if (a === 'borrar') borrar();
  };
  $('#btn-buscar').onclick = () => {
    const b = $('#barra-busqueda');
    b.hidden = !b.hidden;
    if (!b.hidden) $('#buscar-texto').focus(); else { $('#buscar-texto').value = ''; buscarEnConversacion(''); }
  };
  let tBusq;
  $('#buscar-texto').oninput = e => { clearTimeout(tBusq); tBusq = setTimeout(() => buscarEnConversacion(e.target.value.trim()), 200); };
  $('.cab-seccion span').ondblclick = () => { $('#filtro-conv').hidden = !$('#filtro-conv').hidden; };
  $('#filtro-conv').oninput = cargarConversaciones;
  $('#btn-panel').onclick = () => $('#derecha').classList.toggle('visible');
  // Móvil: el cajón de conversaciones y el panel derecho se cierran tocando fuera o con Escape
  $('#btn-lateral').onclick = () => $('#lateral').classList.toggle('visible');
  document.addEventListener('click', e => {
    for (const [panel, boton] of [['#lateral', '#btn-lateral'], ['#derecha', '#btn-panel']]) {
      const p = $(panel);
      if (p.classList.contains('visible') && !p.contains(e.target) && !e.target.closest(boton)) p.classList.remove('visible');
    }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') $$('#lateral.visible, #derecha.visible').forEach(p => p.classList.remove('visible')); });
  $('#refrescar-arbol').onclick = cargarArbol;
  $('#ordenar-arbol').onclick = ordenarCarpeta;
  $$('.dialogo .cerrar').forEach(b => b.onclick = () => b.closest('dialog').close());
  $('#crear-pers').onclick = () => { $('#form-pers').reset(); $('#dlg-pers').showModal(); };
  $('#form-pers').onsubmit = e => {
    e.preventDefault();
    const idea = new FormData(e.target).get('idea').trim();
    $('#dlg-pers').close();
    crearPersonalidad(idea);
  };
  $('#form-skill').onsubmit = e => {
    e.preventDefault();
    const idea = new FormData(e.target).get('idea').trim();
    $('#dlg-skill').close();
    crearSkill(idea);
  };
  $('#form-elegir-skills').onsubmit = conError(async e => {
    e.preventDefault();
    const marcadas = [...$$('#lista-elegir-skills input:checked')].map(i => i.value);
    // conserva el orden previo de las ya fijadas; las nuevas van al final
    const previas = E.skills.filter(s => s.fijada).map(s => s.nombre);
    const nombres = [...previas.filter(n => marcadas.includes(n)), ...marcadas.filter(n => !previas.includes(n))];
    await api('/api/skills/fijadas', { method: 'PUT', body: JSON.stringify({ nombres }) });
    $('#dlg-elegir-skills').close();
    await cargarSkills();
  });
  $('#btn-probar-voz').onclick = () => {
    const f = $('#form-ajustes');
    alternarVoz($('#btn-probar-voz'), `Hola, soy ${E.ajustes.nombre}. Así sonarán mis respuestas cuando las leas en voz alta.`,
      { voz: f.voz.value, voz_velocidad: +f.voz_velocidad.value, voz_tono: +f.voz_tono.value, voz_volumen: +f.voz_volumen.value });
  };
  $('#form-ajustes').onsubmit = async e => {
    e.preventDefault();
    const datos = Object.fromEntries(new FormData(e.target));
    try {
      E.ajustes = { ...E.ajustes, ...(await api('/api/ajustes', { method: 'PUT', body: JSON.stringify(datos) })) };
      aplicarTema();
      aplicarNombre();
      $('#ajustes-estado').textContent = 'Guardado ✓';
      setTimeout(() => $('#ajustes-estado').textContent = '', 2500);
      cargarArbol(); cargarPersonalidades(); comprobarActualizacion(); comprobarKit();
    } catch (err) { $('#ajustes-estado').textContent = err.message; }
  };
  document.addEventListener('keydown', e => {
    if (e.ctrlKey && e.key === 'n') { e.preventDefault(); nuevaConversacion(); }
    if (e.ctrlKey && e.key === 'f' && !$('#vista-chat').hidden) { e.preventDefault(); $('#barra-busqueda').hidden = false; $('#buscar-texto').focus(); }
  });
}

function aplicarNombre() {
  document.title = E.ajustes.nombre;
  document.querySelectorAll('.nombre-asistente').forEach(el => { el.textContent = E.ajustes.nombre; });
}

// ---------- arranque ----------
(async function iniciar() {
  pintarIconos();
  try {
    [E.ajustes, E.modelos] = await Promise.all([api('/api/ajustes'), api('/api/modelos')]);
  } catch (e) {
    document.body.innerHTML = `<p style="padding:40px">No se pudo contactar con el servidor: ${esc(e.message)}</p>`;
    return;
  }
  aplicarTema();
  aplicarNombre();
  $('#sel-modelo').innerHTML = E.modelos.map(m => `<option value="${m.id}">${esc(m.nombre)}</option>`).join('');
  $('#sel-modelo').value = E.ajustes.modelo;
  eventos();
  modoEnviar(false);
  iniciarPaneles();
  iniciarGrafo();
  await Promise.all([cargarPersonalidades(), cargarSkills(), cargarConversaciones(), cargarArbol(), sondearSistema(), sondearLimites()]);
  comprobarActualizacion();
  comprobarKit();
  cargarComandos().catch(e => aviso('No se pudo cargar la lista de comandos: ' + e.message, 'error'));
  setInterval(sondearSistema, 3000);
  setInterval(sondearLimites, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) aplicarNombre(); });
  if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
    Notification.requestPermission().catch(() => {});
  }
  conectar().catch(e => aviso(e.message, 'error'));
})();
