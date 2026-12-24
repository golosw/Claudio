// M13 — panel «Agentes» de la columna derecha (banco de pruebas). Usa TOKEN y
// pintarIconos de app.js/iconos.js. Este equipo (sus conversaciones en marcha y sus subagentes) y los
// agentes de la red local, cada uno disponible / trabajando / no disponible. Todo lo que llega de la
// red (nombres, roles, URLs) se pinta con textContent.
(() => {
  // Debajo de «Memoria» (M10) si está; si no, al final de la columna derecha.
  const grafo = document.getElementById('panel-grafo'), columna = document.getElementById('derecha');
  if (!grafo && !columna) return;
  const panel = document.createElement('div');
  panel.className = 'tarjeta panel plegable crece';  // reparte el alto con Personalidades y Proyectos
  panel.dataset.panel = 'agentes';
  panel.id = 'panel-agentes';
  panel.hidden = true;
  panel.innerHTML = `
    <div class="cab-panel"><button class="plegar" title="Plegar o desplegar"><span class="chevron"></span></button><i data-ico="agentes"></i><h2>Agentes</h2>
      <span class="pa-resumen" id="pa-resumen"></span>
      <button id="pa-descubrir" class="ico-btn" title="Descubrir agentes en la red local"><i data-ico="lupa"></i></button>
      <button id="pa-refrescar" class="ico-btn" title="Actualizar ahora"><i data-ico="refrescar"></i></button></div>
    <div class="cuerpo-panel"><div class="pa-cuerpo">
      <h3>Este equipo</h3><ul class="pa-lista" id="pa-local"></ul>
      <h3>Red local</h3><ul class="pa-lista" id="pa-red"></ul>
      <small class="pa-pie" id="pa-pie"></small>
    </div></div>`;
  grafo ? grafo.after(panel) : columna.appendChild(panel);
  const estilo = document.createElement('style');
  estilo.textContent = `
    #panel-agentes[hidden] { display: none; }
    #panel-agentes .pa-resumen { margin-left: auto; font-size: calc(11.5px * var(--escala-letra, 1)); color: var(--texto-2); white-space: nowrap; flex: none; display: inline-flex; align-items: center; gap: 4px; }
    #panel-agentes .pa-resumen .pa-luz ~ .pa-luz { margin-left: 6px; }
    #panel-agentes .cab-panel > #pa-refrescar, #panel-agentes .cab-panel > #pa-descubrir { margin-left: 0; }
    #panel-agentes #pa-descubrir.buscando { animation: late 1.4s ease-in-out infinite; }
    #panel-agentes .pa-cuerpo { flex: 1; min-height: 0; overflow: auto; }
    #panel-agentes h3 { font-size: calc(11.5px * var(--escala-letra, 1)); text-transform: uppercase; letter-spacing: .04em; color: var(--texto-3); margin: 6px 0 4px; font-weight: 600; }
    #panel-agentes .pa-lista { list-style: none; margin: 0 0 6px; padding: 0; }
    #panel-agentes .pa-lista li { display: flex; align-items: baseline; gap: 8px; padding: 4px 2px; font-size: calc(13px * var(--escala-letra, 1)); border-bottom: 1px solid var(--borde-suave); }
    #panel-agentes .pa-lista li.pa-sub { padding-left: 18px; font-size: calc(12px * var(--escala-letra, 1)); }
    #panel-agentes .pa-nombre { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    #panel-agentes .pa-modelo { flex: none; white-space: nowrap; padding: 0 6px; }
    #panel-agentes .pa-estado { margin-left: auto; font-size: calc(11.5px * var(--escala-letra, 1)); color: var(--texto-2); white-space: nowrap; }
    #panel-agentes .pa-luz { flex: none; width: 9px; height: 9px; border-radius: 50%; background: var(--texto-3); align-self: center; }
    #panel-agentes .pa-luz.disponible { background: var(--ok); }
    #panel-agentes .pa-luz.trabajando { background: var(--aviso); animation: late 1.4s ease-in-out infinite; }
    #panel-agentes .pa-luz.permiso { background: var(--aviso); }
    #panel-agentes .pa-luz.desconocido { background: transparent; border: 2px solid var(--ok); width: 5px; height: 5px; }
    #panel-agentes .pa-luz.conflicto { background: var(--error); }
    #panel-agentes .pa-vacio { color: var(--texto-3); font-size: calc(12px * var(--escala-letra, 1)); }
    #panel-agentes .pa-pie { color: var(--texto-3); font-size: calc(11px * var(--escala-letra, 1)); }`;
  document.head.appendChild(estilo);
  if (typeof pintarIconos === 'function') pintarIconos(panel);
  const $ = (id) => document.getElementById(id);

  async function pedir(ruta, metodo = 'GET') {
    const r = await fetch(ruta, { method: metodo, headers: { 'X-Token': TOKEN }, cache: 'no-store' });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(`${r.status}: ${j.error || j.detail || r.statusText}`); e.status = r.status; throw e; }
    return j;
  }

  // Una fila: luz de estado, nombre, texto de estado y descripción completa al pasar el ratón.
  function fila(ul, luz, nombre, estado, titulo, sub = false, modelo = null) {
    const li = document.createElement('li');
    if (sub) li.className = 'pa-sub';
    const l = document.createElement('span'); l.className = 'pa-luz ' + luz;
    const n = document.createElement('span'); n.className = 'pa-nombre'; n.textContent = nombre;
    const e = document.createElement('span'); e.className = 'pa-estado'; e.textContent = estado;
    li.title = titulo || '';
    li.append(l, n);
    if (modelo) {
      const m = document.createElement('span'); m.className = 'etiqueta pa-modelo';
      m.textContent = modelo.texto; m.title = modelo.titulo;
      li.append(m);
    }
    li.append(e);
    ul.appendChild(li);
  }
  // {texto, titulo} de la etiqueta; null si no se conoce ningún modelo (o el servidor aún no envía el campo).
  function etiquetaModelo(enUso, definidos) {
    const unicos = (l) => [...new Set(l.filter(Boolean).map(nombreModelo))].join(', ');
    const real = unicos(enUso), def = unicos(definidos);
    if (real) return { texto: real, titulo: 'Modelo en uso: ' + real };
    return def ? { texto: def, titulo: 'Modelo definido (aún sin confirmar en uso): ' + def } : null;
  }
  const vacio = (ul, texto) => { const li = document.createElement('li'); li.className = 'pa-vacio'; li.textContent = texto; ul.appendChild(li); };
  const ESTADO_CONV = { trabajando: ['trabajando', 'trabajando'], cola: ['permiso', 'en cola'], permiso: ['permiso', 'espera tu permiso'] };

  function pintar(d) {
    const loc = $('pa-local'), red = $('pa-red');
    loc.replaceChildren(); red.replaceChildren();
    const convs = d.yo.conversaciones || [];
    const nConv = convs.length;
    fila(loc, d.yo.ocupado ? 'trabajando' : 'disponible', d.yo.nombre || 'Este equipo',
         d.yo.ocupado ? (nConv ? `trabajando · ${nConv} conversación${nConv > 1 ? 'es' : ''}` : 'atendiendo a otro agente') : 'disponible',
         `Hasta ${d.yo.tope} conversaciones a la vez` + (d.yo.pedidos_p1 ? ` · ${d.yo.pedidos_p1} pedido(s) de otro agente en curso` : ''));
    for (const c of convs) {
      const [luz, txt] = ESTADO_CONV[c.estado] || ['trabajando', c.estado];
      fila(loc, luz, c.titulo || 'Conversación sin título', txt, c.titulo, true,
           etiquetaModelo(c.modelo_real ? [c.modelo] : [], [c.modelo]));
    }
    // Los subagentes en uso, uno por fila; los libres, en una sola (sus nombres al pasar el ratón) para no
    // quitarle alto a las demás tarjetas de la columna.
    const subs = d.subagentes || [];
    for (const s of subs.filter((x) => x.en_uso)) {
      const abiertos = convs.flatMap((c) => c.subagentes).filter((x) => x.tipo === s.nombre);
      const tareas = abiertos.map((x) => '· ' + x.tarea);
      fila(loc, 'trabajando', s.nombre, s.en_uso > 1 ? `trabajando ×${s.en_uso}` : 'trabajando',
           [s.descripcion, ...tareas].filter(Boolean).join('\n'), true,
           etiquetaModelo(abiertos.map((x) => x.modelo), [s.modelo]));
    }
    const libres = subs.filter((x) => !x.en_uso);
    if (libres.length) fila(loc, 'disponible', 'Subagentes libres', `${libres.length} disponible${libres.length > 1 ? 's' : ''}`,
                            libres.map((x) => x.nombre + (x.modelo === undefined ? '' : ` [${x.modelo ? nombreModelo(x.modelo) : 'hereda'}]`) + (x.descripcion ? ' — ' + x.descripcion : '')).join('\n'), true);
    const orden = (a) => a.estado !== 'activo' ? (a.estado === 'conflicto' ? 3 : 4) : a.ocupado === true ? 0 : a.ocupado === false ? 1 : 2;
    const agentes = [...d.red].sort((a, b) => orden(a) - orden(b) || a.nombre.localeCompare(b.nombre));
    if (!agentes.length) vacio(red, 'Ningún agente conocido. Búscalos en Ajustes › Agentes de la red.');
    let trab = d.yo.ocupado ? 1 : 0, disp = d.yo.ocupado ? 0 : 1;
    for (const a of agentes) {
      let luz, txt;
      if (a.estado === 'activo') {
        if (a.ocupado === true) { luz = 'trabajando'; txt = 'trabajando'; trab++; }
        else if (a.ocupado === false) { luz = 'disponible'; txt = 'disponible'; disp++; }
        else { luz = 'desconocido'; txt = 'disponible · actividad desconocida'; disp++; }
      } else if (a.estado === 'conflicto') { luz = 'conflicto'; txt = 'conflicto de identidad'; }
      else { luz = ''; txt = 'no disponible'; }
      if (a.encargos) txt += ` · ${a.encargos} encargo${a.encargos > 1 ? 's' : ''} tuyo${a.encargos > 1 ? 's' : ''}`;
      if (nuevos.has(a.id) && Date.now() < avisoHasta) txt += ' · nuevo';
      fila(red, luz, a.nombre, txt, [a.rol, a.url + (a.protocolo === 1 ? ' (protocolo 1)' : '')].filter(Boolean).join('\n'));
    }
    const resumen = $('pa-resumen');
    const luzResumen = (estado) => { const l = document.createElement('span'); l.className = 'pa-luz ' + estado; return l; };
    resumen.replaceChildren(luzResumen(trab ? 'trabajando' : ''), String(trab), luzResumen('disponible'), String(disp));
    resumen.title = `${trab} trabajando · ${disp} disponible${disp === 1 ? '' : 's'}`;
    resumen.setAttribute('role', 'img');
    resumen.setAttribute('aria-label', resumen.title);
    pie();
  }

  // Mensaje del último «Descubrir»: el pie lo mantiene un rato aunque el sondeo periódico repinte el panel.
  let aviso = '', avisoHasta = 0, nuevos = new Set();
  const pie = () => { $('pa-pie').textContent = (Date.now() < avisoHasta ? aviso + ' · ' : '') + 'Actualizado a las ' + new Date().toLocaleTimeString(); };

  // Devuelve los datos pintados (null si falló). El sondeo periódico se salta si ya hay una carga en marcha;
  // con `forzar` se espera a que acabe y se pide de nuevo, para no quedarse con datos de antes de un cambio.
  let primera = true, temporizador = null, cada = 0, enCurso = null, apagado = false;
  async function cargar(forzar = false) {
    if (apagado) return null;
    if (enCurso) {
      if (!forzar) return null;
      await enCurso;
      if (enCurso) return enCurso;  // otra carga forzada ya la relanzó
    }
    enCurso = (async () => {
      try {
        const d = await pedir('/api/red/actividad' + (primera ? '?esperar=1' : ''));
        pintar(d);
        panel.hidden = false;
        primera = false;
        return d;
      } catch (e) {
        if (e.status === 404) { console.info('Panel de agentes: la red de agentes (M13) no está instalada.'); apagado = true; parar(); return null; }
        panel.hidden = false;
        $('pa-pie').textContent = 'No se pudo leer la actividad: ' + e.message;
        return null;
      }
    })().finally(() => { enCurso = null; });
    return enCurso;
  }
  // Con la pestaña oculta no se consulta; plegado, cada 30 s (solo para el resumen de la cabecera).
  function parar() { clearInterval(temporizador); temporizador = null; cada = 0; }
  function seguir() {
    if (apagado || document.visibilityState !== 'visible') return parar();
    const quiere = panel.classList.contains('plegada') ? 30000 : 5000;
    if (cada === quiere) return;
    parar();
    if (quiere === 5000) cargar();
    cada = quiere;
    temporizador = setInterval(cargar, quiere);
  }
  panel.addEventListener('plegado', seguir);
  document.addEventListener('visibilitychange', seguir);
  $('pa-refrescar').addEventListener('click', (ev) => { ev.stopPropagation(); cargar(true); });
  // Sondeo de la red (el mismo que Ajustes › Agentes de la red; el servidor admite uno cada 5 s). Los agentes
  // nativos contestan al momento, pero los de protocolo 1 solo se anuncian cada ~20 s: el servidor sigue
  // contando los nuevos durante `busqueda.quedan_s` y el panel lo sigue hasta el final.
  const plural = (n, palabra) => `${n} ${palabra}${n === 1 ? '' : 's'}`;
  const espera = (ms) => new Promise((res) => setTimeout(res, ms));
  $('pa-descubrir').addEventListener('click', async (ev) => {
    ev.stopPropagation();
    const b = $('pa-descubrir');
    if (b.disabled) return;
    b.disabled = true; b.classList.add('buscando');
    aviso = 'Buscando agentes…'; avisoHasta = Infinity; pie();
    if (panel.classList.contains('plegada')) panel.querySelector('.plegar')?.click();  // que se vea el resultado
    try {
      const r = await pedir('/api/red/descubrir', 'POST');
      let d = await cargar(true), bq = d?.busqueda || r.busqueda;
      while (d && bq && bq.quedan_s > 0) {
        nuevos = new Set(bq.nuevos);
        aviso = `Buscando agentes… ${bq.quedan_s} s · ${plural(bq.nuevos.length, 'nuevo')} hasta ahora`; pie();
        await espera(2000);
        d = await cargar(true);
        if (d) bq = d.busqueda;
      }
      if (!d) throw new Error('no se pudo leer la red al terminar la búsqueda');
      nuevos = new Set(bq.nuevos);
      const activos = d.red.filter((a) => a.estado === 'activo').length;
      aviso = `Descubrir: ${plural(activos, 'activo')} · ${plural(bq.nuevos.length, 'nuevo')}` +
        (bq.vueltos.length ? ` · ${bq.vueltos.length} vuelto${bq.vueltos.length === 1 ? '' : 's'} a activo` : '') +
        (r.difusion ? '' : ' · sin difusión UDP, solo semillas');
    } catch (e) {
      aviso = 'Descubrir: ' + e.message;
    }
    avisoHasta = Date.now() + 30000;
    b.classList.remove('buscando');
    await cargar(true);
    pie();
    setTimeout(() => { b.disabled = false; }, 5000);
  });
  cargar().then(seguir);
})();
