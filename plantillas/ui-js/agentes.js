// M13 — apartado «Agentes» en Ajustes (banco de pruebas). Usa api() de app.js.
// Todo lo que llega de la red (nombres, URLs, roles) se pinta con textContent: nunca como HTML.
(() => {
  const vista = document.getElementById('vista-ajustes');
  if (!vista) return;
  const sec = document.createElement('section');
  sec.id = 'ajustes-agentes';
  sec.innerHTML = `
    <h2>Agentes de la red</h2>
    <p class="sub" id="ag-yo"></p>
    <div class="fila-botones">
      <button type="button" id="ag-descubrir" class="primario">Descubrir agentes</button>
      <span id="ag-estado"></span>
    </div>
    <table class="tabla"><thead><tr><th>Nombre</th><th>Estado</th><th>URL</th><th>Protocolo</th><th>Rol</th></tr></thead>
      <tbody id="ag-lista"></tbody></table>
    <form id="ag-form-semillas" class="formulario">
      <label>Semillas (una URL por línea)
        <textarea id="ag-semillas" rows="3" placeholder="http://192.168.1.20:8765"></textarea>
        <small>Para cuando la difusión no llega (Wi-Fi que aísla clientes, VLAN). Como mucho 20; solo IPs privadas.</small></label>
      <div class="fila-botones"><button class="primario">Guardar semillas</button><span id="ag-semillas-estado"></span></div>
    </form>`;
  vista.appendChild(sec);
  const $ = (id) => document.getElementById(id);
  const celda = (fila, texto) => { const td = document.createElement('td'); td.textContent = texto ?? ''; fila.appendChild(td); };

  function pintar(d, marcar = []) {
    const yo = d.identidad;
    $('ag-yo').textContent = `Este equipo: ${yo.nombre} (${yo.id.slice(0, 8)}…) · ` +
      (d.escucha_udp ? `difusión UDP activa en el puerto ${d.puerto_udp}` : 'difusión UDP desactivada: solo semillas');
    const tb = $('ag-lista');
    tb.replaceChildren();
    const orden = { activo: 0, conflicto: 1, inactivo: 2 };
    const lista = [...d.agentes].sort((a, b) => (orden[a.estado] ?? 3) - (orden[b.estado] ?? 3) || a.nombre.localeCompare(b.nombre));
    if (!lista.length) {
      const tr = document.createElement('tr'); celda(tr, 'Ninguno todavía.'); tr.firstChild.colSpan = 5; tb.appendChild(tr);
    }
    for (const a of lista) {
      const tr = document.createElement('tr');
      celda(tr, a.nombre + (marcar.includes(a.id) ? '  · nuevo' : ''));
      celda(tr, a.estado + (a.estado === 'conflicto' ? ` (también ${a.url_conflicto})` : ''));
      celda(tr, a.url);
      celda(tr, a.protocolo === 1 ? 'protocolo 1' : 'nativo');
      celda(tr, (a.rol || '').split('\n')[0].slice(0, 120));
      tb.appendChild(tr);
    }
    if (document.activeElement !== $('ag-semillas')) $('ag-semillas').value = (d.ajustes.semillas || []).join('\n');
  }

  async function cargar() {
    try { pintar(await api('/api/red')); }
    catch (e) { $('ag-estado').textContent = 'No se pudo leer la red: ' + e.message; }
  }

  // Los agentes nativos contestan al sondeo al momento; los de protocolo 1 solo se anuncian (~cada 20 s), así
  // que el servidor sigue contando los nuevos durante `busqueda.quedan_s` y aquí se sigue hasta el final.
  $('ag-descubrir').addEventListener('click', async () => {
    const b = $('ag-descubrir');
    b.disabled = true;
    $('ag-estado').textContent = 'Buscando…';
    try {
      const r = await api('/api/red/descubrir', { method: 'POST' });
      let d = await api('/api/red'), bq = d.busqueda || r.busqueda;
      while (bq && bq.quedan_s > 0) {
        pintar(d, bq.nuevos);
        $('ag-estado').textContent = `Buscando… ${bq.quedan_s} s · ${bq.nuevos.length} nuevo(s) hasta ahora`;
        await new Promise((res) => setTimeout(res, 2000));
        d = await api('/api/red');
        bq = d.busqueda;
      }
      pintar(d, bq.nuevos);
      const activos = d.agentes.filter((a) => a.estado === 'activo').length;
      $('ag-estado').textContent = `${activos} activo(s) · ${bq.nuevos.length} nuevo(s) · ${bq.vueltos.length} vuelto(s) a activo` +
        (r.difusion ? '' : ' · sin difusión UDP, solo semillas');
    } catch (e) {
      $('ag-estado').textContent = 'Error: ' + e.message;
    } finally {
      setTimeout(() => { b.disabled = false; }, 5000);
    }
  });

  $('ag-form-semillas').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const semillas = $('ag-semillas').value.split('\n').map((s) => s.trim()).filter(Boolean);
    try {
      await api('/api/red/semillas', { method: 'PUT', body: JSON.stringify({ semillas }) });
      $('ag-semillas-estado').textContent = 'Guardadas';
      cargar();
    } catch (e) {
      $('ag-semillas-estado').textContent = 'Error: ' + e.message;
    }
  });

  document.querySelectorAll('[data-vista="ajustes"]').forEach((b) => b.addEventListener('click', cargar));
  cargar();
})();
