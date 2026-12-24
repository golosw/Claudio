// M11 — apartado «Acceso por la red» en Ajustes (banco de pruebas). Usa TOKEN de app.js.
// La contraseña solo la acepta el servidor desde el propio equipo; aquí además se avisa antes de enviarla.
// Lo que llega del registro (IPs, usuarios tecleados por terceros) se pinta con textContent.
(() => {
  const vista = document.getElementById('vista-ajustes');
  if (!vista) return;
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);
  const sec = document.createElement('section');
  sec.id = 'ajustes-acceso';
  sec.innerHTML = `
    <h2>Acceso por la red</h2>
    <p class="sub" id="ac-estado"></p>
    <p class="sub" id="ac-aviso"></p>
    <form id="ac-form" class="formulario">
      <label><input type="checkbox" id="ac-activado"> Permitir el acceso desde otros equipos de la red local</label>
      <label>Usuario <input id="ac-usuario" autocomplete="username" maxlength="60"></label>
      <label>Contraseña nueva (8 o más caracteres; vacía = no cambiarla)
        <input type="password" id="ac-pw" autocomplete="new-password"></label>
      <label>Repítela <input type="password" id="ac-pw2" autocomplete="new-password"></label>
      <small id="ac-pw-nota"></small>
      <label>Solo estas IPs o redes (una por línea; vacío = cualquier IP privada)
        <textarea id="ac-permitidas" rows="2" placeholder="192.168.1.0/24"></textarea></label>
      <label>IPs bloqueadas (una por línea)
        <textarea id="ac-bloqueadas" rows="2"></textarea></label>
      <label>Nombres extra con los que se llega a este equipo (cabecera Host; uno por línea)
        <textarea id="ac-hosts" rows="2" placeholder="asistente.local:8765"></textarea></label>
      <div class="fila-botones">
        <button class="primario">Guardar</button>
        <button type="button" id="ac-salir">Cerrar mi sesión</button>
        <button type="button" id="ac-salir-todas">Cerrar todas las sesiones remotas</button>
        <span id="ac-guardado"></span>
      </div>
    </form>
    <h3>Últimos intentos de entrada</h3>
    <table class="tabla"><thead><tr><th>Fecha</th><th>IP</th><th>Usuario</th><th>Resultado</th><th></th></tr></thead>
      <tbody id="ac-registro"></tbody></table>`;
  const agentes = document.getElementById('ajustes-agentes');
  agentes ? vista.insertBefore(sec, agentes) : vista.appendChild(sec);
  const $ = (id) => document.getElementById(id);
  const lineas = (id) => $(id).value.split('\n').map((s) => s.trim()).filter(Boolean);
  // api() de app.js lee el error de «detail»; las extensiones lo dan en «error»: se pide aquí para enseñarlo tal cual.
  async function pedir(ruta, metodo = 'GET', datos) {
    const r = await fetch(ruta, { method: metodo, headers: { 'X-Token': TOKEN, 'Content-Type': 'application/json' },
                                  body: datos === undefined ? undefined : JSON.stringify(datos) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`${r.status}: ${j.error || j.detail || r.statusText}`);
    return j;
  }
  const celda = (fila, texto) => { const td = document.createElement('td'); td.textContent = texto ?? ''; fila.appendChild(td); };

  if (!local) {
    for (const id of ['ac-pw', 'ac-pw2']) $(id).disabled = true;
    $('ac-pw-nota').textContent = 'La contraseña solo se cambia desde el propio equipo.';
  }

  let ultimo = {};
  function pintar(d) {
    ultimo = d;
    $('ac-salir').hidden = !d.sesion_propia;
    $('ac-estado').textContent =
      (d.escucha_red ? 'Escuchando en la red local' : 'Escuchando solo en este equipo') +
      ' · ' + (d.contrasena_configurada ? 'contraseña configurada' : 'sin contraseña: nadie puede entrar desde la red') +
      (d.hosts?.length ? ' · direcciones: ' + d.hosts.join(', ') : '');
    $('ac-aviso').textContent = d.activado !== d.escucha_red
      ? 'Este cambio se aplica al reiniciar el servicio de la interfaz.' : '';
    if (!sec.contains(document.activeElement)) {
      $('ac-activado').checked = !!d.activado;
      $('ac-usuario').value = d.usuario || '';
      $('ac-permitidas').value = (d.ips_permitidas || []).join('\n');
      $('ac-bloqueadas').value = (d.ips_bloqueadas || []).join('\n');
      $('ac-hosts').value = (d.hosts_extra || []).join('\n');
    }
  }

  function pintarRegistro(r) {
    const tb = $('ac-registro');
    tb.replaceChildren();
    const ult = [...r].reverse().slice(0, 20);
    if (!ult.length) { const tr = document.createElement('tr'); celda(tr, 'Ninguno.'); tr.firstChild.colSpan = 5; tb.appendChild(tr); }
    for (const x of ult) {
      const tr = document.createElement('tr');
      celda(tr, new Date(x.fecha * 1000).toLocaleString());
      celda(tr, x.ip); celda(tr, x.usuario); celda(tr, x.resultado);
      const td = document.createElement('td');
      const bloq = (ultimo.ips_bloqueadas || []).includes(x.ip), perm = (ultimo.ips_permitidas || []).includes(x.ip);
      for (const [accion, texto] of [[bloq ? 'desbloquear' : 'bloquear', bloq ? 'Desbloquear' : 'Bloquear'],
                                     [perm ? 'quitar_permiso' : 'permitir_solo', perm ? 'Quitar permiso' : 'Permitir solo esta IP']]) {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = texto; b.dataset.accion = accion; b.dataset.ip = x.ip;
        td.appendChild(b);
      }
      tr.appendChild(td);
      tb.appendChild(tr);
    }
  }

  async function cargar() {
    try {
      pintar(await pedir('/api/lan/ajustes'));
      pintarRegistro(await pedir('/api/lan/registro'));
    } catch (e) { $('ac-estado').textContent = 'No se pudo leer el acceso por la red: ' + e.message; }
  }

  $('ac-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const pw = $('ac-pw').value;
    if (pw !== $('ac-pw2').value) { $('ac-guardado').textContent = 'Las contraseñas no coinciden; no se ha guardado nada.'; return; }
    if (pw && pw.length < 8) { $('ac-guardado').textContent = 'La contraseña necesita 8 caracteres como mínimo.'; return; }
    const cuerpo = { activado: $('ac-activado').checked, usuario: $('ac-usuario').value.trim(),
                     ips_permitidas: lineas('ac-permitidas'), ips_bloqueadas: lineas('ac-bloqueadas'),
                     hosts_extra: lineas('ac-hosts') };
    if (pw) cuerpo.contrasena = pw;
    try {
      const r = await pedir('/api/lan/ajustes', 'PUT', cuerpo);
      $('ac-pw').value = $('ac-pw2').value = '';
      $('ac-guardado').textContent = 'Guardado' + (pw ? ' (contraseña cambiada: las sesiones remotas se han cerrado)' : '') +
        (r.reiniciar ? '. Reinicia el servicio de la interfaz para aplicarlo.' : '');
      document.activeElement?.blur();
      cargar();
    } catch (e) { $('ac-guardado').textContent = 'Error: ' + e.message; }
  });

  $('ac-registro').addEventListener('click', async (ev) => {
    const b = ev.target.closest('button[data-accion]');
    if (!b) return;
    try {
      await pedir('/api/lan/ip', 'POST', { ip: b.dataset.ip, accion: b.dataset.accion });
      $('ac-guardado').textContent = `${b.textContent}: ${b.dataset.ip}`;
      cargar();
    } catch (e) { $('ac-guardado').textContent = 'Error: ' + e.message; }
  });

  $('ac-salir').addEventListener('click', async () => {
    try { await pedir('/api/lan/salir', 'POST', {}); location.href = '/acceso'; }
    catch (e) { $('ac-guardado').textContent = 'Error: ' + e.message; }
  });

  $('ac-salir-todas').addEventListener('click', async () => {
    try {
      await pedir('/api/lan/salir', 'POST', { todas: true });
      $('ac-guardado').textContent = 'Sesiones remotas cerradas.';
    } catch (e) { $('ac-guardado').textContent = 'Error: ' + e.message; }
  });

  document.querySelectorAll('[data-vista="ajustes"]').forEach((b) => b.addEventListener('click', cargar));
  cargar();
})();
