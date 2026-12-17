// M12 — apartado «Canal de mensajería (Telegram)» en Ajustes. Usa TOKEN de app.js.
// El token solo viaja del formulario al servidor: la API nunca lo devuelve (solo «configurado»).
// Lo que llega de terceros (nombre, @usuario, primeras palabras de un intento) se pinta con textContent.
(() => {
  const vista = document.getElementById('vista-ajustes');
  if (!vista) return;
  const sec = document.createElement('section');
  sec.id = 'ajustes-canal';
  sec.innerHTML = `
    <h2>Canal de mensajería (Telegram)</h2>
    <p class="sub">Lo que se escribe y se responde por el bot pasa por los servidores de Telegram.</p>
    <p class="sub" id="ca-estado"></p>
    <form id="ca-form" class="formulario">
      <label><input type="checkbox" id="ca-activo"> Activar el bot (también al arrancar)</label>
      <label>Token del bot (lo da BotFather; vacío = conservar el actual)
        <input type="password" id="ca-token" autocomplete="off" spellcheck="false"></label>
      <label>Modelo propio del canal (vacío = el general)
        <input id="ca-modelo" maxlength="80"></label>
      <div class="fila-botones">
        <button class="primario">Guardar</button>
        <button type="button" id="ca-prueba">Enviar prueba</button>
        <span id="ca-guardado"></span>
      </div>
    </form>
    <h3>Dispositivos autorizados</h3>
    <table class="tabla"><thead><tr><th>ID de chat</th><th></th></tr></thead><tbody id="ca-chats"></tbody></table>
    <form id="ca-alta" class="formulario">
      <label>Añadir un ID de chat (lo da el bot al escribirle <code>/id</code>)
        <input id="ca-nuevo" inputmode="numeric"></label>
      <div class="fila-botones"><button>Autorizar este ID</button></div>
    </form>
    <h3>Intentos de chats no autorizados</h3>
    <table class="tabla"><thead><tr><th>Fecha</th><th>Quién</th><th>ID</th><th>Primeras palabras</th><th></th></tr></thead>
      <tbody id="ca-intentos"></tbody></table>`;
  const agentes = document.getElementById('ajustes-agentes');
  agentes ? vista.insertBefore(sec, agentes) : vista.appendChild(sec);
  const $ = (id) => document.getElementById(id);
  // Las extensiones dan el error en «error»; api() de app.js lo lee de «detail»: se pide aquí tal cual.
  async function pedir(ruta, metodo = 'GET', datos) {
    const r = await fetch(ruta, { method: metodo, headers: { 'X-Token': TOKEN, 'Content-Type': 'application/json' },
                                  body: datos === undefined ? undefined : JSON.stringify(datos) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`${r.status}: ${j.error || j.detail || r.statusText}`);
    return j;
  }
  const celda = (fila, texto) => { const td = document.createElement('td'); td.textContent = texto ?? ''; fila.appendChild(td); return td; };
  const boton = (texto, accion, chat) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = texto; b.dataset.accion = accion; b.dataset.chat = chat;
    return b;
  };
  const vacio = (tb, cols, texto) => {
    const tr = document.createElement('tr'); const td = celda(tr, texto); td.colSpan = cols; tb.appendChild(tr);
  };
  let pruebaHasta = 0;

  function pintar(d) {
    $('ca-estado').textContent =
      (d.configurado ? 'Token configurado' : 'Sin token: el bot no puede arrancar') +
      ' · ' + (d.activo ? 'activo' : 'desactivado') +
      (d.activo && d.configurado ? ` · hilos de sondeo: ${d.hilos_sondeo}` : '') +
      (d.chats.length ? '' : ' · sin dispositivos autorizados: no se atiende ningún mensaje');
    if (!sec.contains(document.activeElement)) {
      $('ca-activo').checked = !!d.activo;
      $('ca-modelo').value = d.modelo || '';
    }
    const tb = $('ca-chats');
    tb.replaceChildren();
    if (!d.chats.length) vacio(tb, 2, 'Ninguno.');
    for (const c of d.chats) {
      const tr = document.createElement('tr');
      celda(tr, String(c));
      celda(tr, '').appendChild(boton('Desautorizar', 'desautorizar', c));
      tb.appendChild(tr);
    }
    actualizarPrueba();
  }

  function pintarIntentos(lista) {
    const tb = $('ca-intentos');
    tb.replaceChildren();
    if (!lista.length) vacio(tb, 5, 'Ninguno.');
    for (const x of [...lista].reverse()) {
      const tr = document.createElement('tr');
      celda(tr, new Date(x.fecha * 1000).toLocaleString());
      celda(tr, x.usuario); celda(tr, String(x.chat)); celda(tr, x.texto);
      const td = celda(tr, '');
      if (x.estado === 'pendiente') td.appendChild(boton('Autorizar', 'autorizar', x.chat));
      if (x.estado === 'pendiente') td.appendChild(boton('Rechazar', 'rechazar', x.chat));
      else td.append('rechazado');
      tb.appendChild(tr);
    }
  }

  function actualizarPrueba() {
    const quedan = Math.ceil((pruebaHasta - Date.now()) / 1000);
    $('ca-prueba').disabled = quedan > 0;
    $('ca-prueba').textContent = quedan > 0 ? `Enviar prueba (${quedan} s)` : 'Enviar prueba';
    if (quedan > 0) setTimeout(actualizarPrueba, 1000);
  }

  async function cargar() {
    try {
      pintar(await pedir('/api/canal'));
      pintarIntentos(await pedir('/api/canal/intentos'));
    } catch (e) { $('ca-estado').textContent = 'No se pudo leer el canal: ' + e.message; }
  }

  $('ca-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const cuerpo = { activo: $('ca-activo').checked, modelo: $('ca-modelo').value.trim() };
    const tok = $('ca-token').value.trim();
    if (tok) cuerpo.token = tok;
    try {
      const r = await pedir('/api/canal', 'PUT', cuerpo);
      $('ca-token').value = '';
      $('ca-guardado').textContent = 'Guardado' + (r.recargado ? ' (bot recargado)' : '');
      document.activeElement?.blur();
      cargar();
    } catch (e) { $('ca-guardado').textContent = 'Error: ' + e.message; }
  });

  $('ca-alta').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const id = $('ca-nuevo').value.trim();
    if (!/^-?\d+$/.test(id)) { $('ca-guardado').textContent = 'El ID de chat es un número.'; return; }
    try {
      await pedir('/api/canal/intentos', 'POST', { chat: Number(id), accion: 'autorizar' });
      $('ca-nuevo').value = '';
      $('ca-guardado').textContent = `Autorizado: ${id}`;
      cargar();
    } catch (e) { $('ca-guardado').textContent = 'Error: ' + e.message; }
  });

  sec.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button[data-accion]');
    if (!b) return;
    try {
      await pedir('/api/canal/intentos', 'POST', { chat: Number(b.dataset.chat), accion: b.dataset.accion });
      $('ca-guardado').textContent = `${b.textContent}: ${b.dataset.chat}`;
      cargar();
    } catch (e) { $('ca-guardado').textContent = 'Error: ' + e.message; }
  });

  $('ca-prueba').addEventListener('click', async () => {
    try {
      const r = await pedir('/api/canal/prueba', 'POST', {});
      pruebaHasta = Date.now() + (r.bloqueado_s || 60) * 1000;
      $('ca-guardado').textContent = 'Prueba enviada al primer dispositivo autorizado.';
    } catch (e) {
      $('ca-guardado').textContent = 'Error: ' + e.message;
    }
    actualizarPrueba();
  });

  document.querySelectorAll('[data-vista="ajustes"]').forEach((b) => b.addEventListener('click', cargar));
  cargar();
})();
