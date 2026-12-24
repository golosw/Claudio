// M15 — «Modelos externos» en la vista Modelos: servidores compatibles con la API de Anthropic (llama.cpp, vLLM, un
// proxy…) cuyos modelos salen en el selector como uno más. Usa api, aviso, conError, E y pintarModelos de app.js.
// La clave NUNCA pasa por aquí: se escribe solo el NOMBRE de la variable; su valor va en el .env (600) o en el entorno
// del servicio. Lo que devuelve un servidor ajeno (nombres de modelo, textos de error) se pinta con textContent.
(() => {
  const vista = document.getElementById('vista-modelos');
  if (!vista) return;
  const sec = document.createElement('section');
  sec.id = 'modelos-externos';
  sec.innerHTML = `
    <h2>Modelos externos</h2>
    <p class="sub">Servidores compatibles con la API de Anthropic (llama.cpp <code>llama-server</code>, vLLM, un proxy…).
      Tras «Probar», sus modelos salen en el selector; el CLI se lanza contra ese servidor y conserva instrucciones,
      skills, hooks y memoria. Elegir un modelo de Claude vuelve al servidor de siempre.</p>
    <p class="sub" id="ext-claves"></p>
    <div id="ext-lista" class="ext-lista"></div>
    <form id="ext-form" class="formulario">
      <h3>Añadir o cambiar un servidor</h3>
      <label>Identificador <small>minúsculas, números y guiones; el mismo id cambia el existente</small>
        <input id="ext-id" maxlength="31" required pattern="[a-z0-9][a-z0-9\\-]{0,30}" autocomplete="off" spellcheck="false"></label>
      <label>Nombre visible <input id="ext-nombre" maxlength="60"></label>
      <label>URL base <small>sin /v1; p. ej. http://192.168.1.50:8080</small>
        <input id="ext-url" required placeholder="http://equipo:puerto" autocomplete="off" spellcheck="false"></label>
      <label>Variable con la clave <small>solo el nombre (p. ej. SERVIDOR_CLAVE); vacío = el servidor no pide clave</small>
        <input id="ext-var" maxlength="64" pattern="[A-Za-z_][A-Za-z0-9_]*" autocomplete="off" spellcheck="false"></label>
      <div class="fila-botones"><button class="primario">Guardar</button></div>
    </form>`;
  vista.appendChild(sec);
  const $ = (id) => document.getElementById(id);

  async function recargarModelos() {
    E.modelos = await api('/api/modelos');
    const sel = document.getElementById('sel-modelo');
    const previo = sel.value;
    sel.replaceChildren(...E.modelos.map(m => { const o = document.createElement('option'); o.value = m.id; o.textContent = m.nombre; return o; }));
    sel.value = E.modelos.some(m => m.id === previo) ? previo : E.ajustes.modelo;
    pintarModelos();
  }

  function pintar(d) {
    $('ext-claves').textContent = `Las claves se leen del entorno del servicio o de ${d.fichero_claves} (NOMBRE=valor, permisos 600).`;
    const lista = $('ext-lista');
    lista.replaceChildren();
    if (!d.servidores.length) {
      const p = document.createElement('p'); p.className = 'sub'; p.textContent = 'Ningún servidor externo todavía.';
      lista.appendChild(p);
    }
    for (const s of d.servidores) {
      const caja = document.createElement('div'); caja.className = 'ext-serv'; caja.dataset.id = s.id;
      const h = document.createElement('h3'); h.textContent = `${s.nombre} `;
      const et = document.createElement('span'); et.className = 'etiqueta'; et.textContent = s.id; h.appendChild(et);
      const linea = (txt, cls) => { const p = document.createElement('p'); p.textContent = txt; if (cls) p.className = cls; caja.appendChild(p); return p; };
      caja.appendChild(h);
      linea(s.url, 'ext-url');
      linea(s.clave_var ? `Clave: ${s.clave_var} — ${s.clave}` : 'Sin clave', 'ext-clave' + (s.clave_var && s.clave !== 'encontrada' ? ' ext-mal' : ''));
      const pr = s.probado;
      linea(pr ? `${pr.ok ? '✓' : '✗'} ${pr.texto} (${new Date(pr.fecha * 1000).toLocaleString()})` : 'Sin probar: sus modelos no salen en el selector hasta probarlo',
            'ext-probado' + (pr && !pr.ok ? ' ext-mal' : ''));
      if (s.modelos?.length) linea('Modelos: ' + s.modelos.join(', '), 'ext-modelos');
      const fila = document.createElement('div'); fila.className = 'fila-botones';
      const b = (txt, accion) => { const x = document.createElement('button'); x.type = 'button'; x.textContent = txt; x.dataset.accion = accion; fila.appendChild(x); return x; };
      b('Probar', 'probar'); b('Editar', 'editar'); b('Borrar', 'borrar');
      caja.appendChild(fila);
      lista.appendChild(caja);
    }
    lista.onclick = conError(async (ev) => {
      const btn = ev.target.closest('button[data-accion]');
      if (!btn) return;
      const sid = btn.closest('.ext-serv').dataset.id;
      const s = d.servidores.find(x => x.id === sid);
      if (btn.dataset.accion === 'editar') {
        $('ext-id').value = s.id; $('ext-nombre').value = s.nombre; $('ext-url').value = s.url; $('ext-var').value = s.clave_var || '';
        $('ext-form').scrollIntoView({ block: 'nearest' });
        return;
      }
      if (btn.dataset.accion === 'borrar') {
        if (btn.dataset.confirmar !== '1') { btn.dataset.confirmar = '1'; btn.textContent = '¿Borrar? Pulsa otra vez'; return; }
        pintar(await api('/api/externos', { method: 'PUT', body: JSON.stringify({ id: sid, borrar: true }) }));
        await recargarModelos();
        aviso(`Servidor ${s.nombre} borrado`);
        return;
      }
      btn.disabled = true; btn.textContent = 'Probando…';
      try {
        const r = await api(`/api/externos/${encodeURIComponent(sid)}/probar`, { method: 'POST' });
        aviso(`${s.nombre}: ${r.texto}`, r.ok ? '' : 'error');
      } finally {
        await cargar();
        await recargarModelos();
      }
    });
  }

  async function cargar() { pintar(await api('/api/externos')); }

  $('ext-form').onsubmit = conError(async (ev) => {
    ev.preventDefault();
    pintar(await api('/api/externos', { method: 'PUT', body: JSON.stringify({
      id: $('ext-id').value.trim(), nombre: $('ext-nombre').value.trim(), url: $('ext-url').value.trim(),
      clave_var: $('ext-var').value.trim() }) }));
    await recargarModelos();
    aviso('Servidor guardado: pulsa «Probar» para que sus modelos salgan en el selector');
    $('ext-form').reset();
  });

  // Se carga al abrir la vista (y una vez al arrancar, para que el estado esté listo).
  new MutationObserver(() => { if (!vista.hidden) conError(cargar)(); }).observe(vista, { attributes: true, attributeFilter: ['hidden'] });
  conError(cargar)();
})();
