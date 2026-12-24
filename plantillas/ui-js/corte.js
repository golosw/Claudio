'use strict';
// Aviso de la conversación abierta por un corte automático y vuelta a la anterior.
(() => {
  const caja = document.createElement('div');
  caja.id = 'aviso-corte';
  caja.className = 'aviso-turno';
  caja.setAttribute('role', 'status');
  caja.hidden = true;
  $('#aviso-turno').before(caja);
  let pintado = '';

  const volver = conError(async boton => {
    const id = E.conv.id;
    boton.disabled = true;
    try {
      devolverCola(id);  // lo escrito mientras tanto no se queda en una cola que ya no saldrá
      const r = await api(`/api/conversaciones/${id}/corte/volver`, { method: 'POST', body: '{}' });
      if (E.conv?.id === id) E.conv.corte.devuelto = true;
      if (r.enviado) E.activas[r.anterior] ||= { estado: 'trabajando' };
      await abrirConversacion(r.anterior);
      if (!r.enviado) {
        const t = $('#texto');
        t.value = [r.texto, t.value].filter(x => x.trim()).join('\n\n');
        E.adjuntos = [...r.adjuntos.map(ruta => ({ ruta, nombre: ruta.split('/').pop() })), ...E.adjuntos];
        autoAltura();
        pintarAdjuntos();
        aviso(`No se ha relanzado porque ${r.motivo}: el mensaje está en el cuadro, envíalo si quieres repetirlo aquí.`, 'error');
      }
    } finally {
      boton.disabled = false;
    }
  });

  const pendiente = document.createElement('div');
  pendiente.id = 'aviso-sin-ejecutar';
  pendiente.className = 'aviso-turno';
  pendiente.setAttribute('role', 'status');
  pendiente.hidden = true;
  caja.after(pendiente);
  let reintento = '';

  // Reintento a mano del encargo que un reinicio dejó sin ejecutar.
  function pintarReintento() {
    const lista = E.conv?.mensajes || [], ult = lista.at(-1);
    const ver = !E.enCurso && !E.abriendo && !!ult?.sin_ejecutar && !E.activas[E.conv.id];
    const firma = ver ? `${E.conv.id}${ult.hora}` : '';
    if (firma === reintento) return;
    reintento = firma;
    pendiente.replaceChildren();
    pendiente.hidden = !ver;
    if (!ver) return;
    const texto = document.createElement('span');
    texto.textContent = 'Este encargo no llegó a ejecutarse. ';
    const b = document.createElement('button');
    b.className = 'secundario';
    b.textContent = 'Reintentar';
    b.onclick = conError(async () => {
      b.disabled = true;
      const u = E.conv.mensajes.findLast(m => m.rol === 'usuario');
      const ws = await conectar();
      if (!E.enCurso) mandar(ws, u.texto, (u.adjuntos || []).map(ruta => ({ ruta, nombre: ruta.split('/').pop() })));
    });
    pendiente.append(texto, b);
  }

  setInterval(() => {
    pintarReintento();
    const c = E.conv?.corte;
    const ver = c && !c.devuelto && (E.conv.mensajes || []).filter(m => m.rol === 'usuario').length <= 1;
    const firma = ver ? E.conv.id : '';
    if (firma === pintado) return;
    pintado = firma;
    caja.replaceChildren();
    caja.hidden = !ver;
    if (!ver) return;
    const texto = document.createElement('span');
    texto.textContent = `Conversación nueva: parecía un encargo distinto de «${c.titulo_anterior}», que ya era larga (${c.motivo}). `;
    const b = document.createElement('button');
    b.className = 'secundario';
    b.textContent = 'Seguir en la anterior';
    b.onclick = () => volver(b);
    caja.append(texto, b);
  }, 300);
})();
