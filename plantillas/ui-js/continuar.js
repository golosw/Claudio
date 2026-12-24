'use strict';
// Continuación pendiente de la conversación abierta (límite, red, sudo) y ventana de contraseña en espera.
(() => {
  const caja = (id, rol) => {
    const d = document.createElement('div');
    d.id = id;
    d.className = 'aviso-turno';
    d.setAttribute('role', rol);
    d.hidden = true;
    $('#aviso-turno').before(d);
    return d;
  };
  const clave = caja('aviso-clave', 'alert'), cont = caja('aviso-continuar', 'status');
  let pintado = '', consultado = 0, ocupado = false;

  function pintarClave() {
    const lista = Object.entries(E.activas || {}).filter(([, a]) => a.clave);
    const texto = lista.map(([, a]) => a.clave === 'esperando'
      ? `«${a.titulo}»: hay una ventana de contraseña de administrador esperando en el escritorio. La contraseña se escribe allí, no aquí.`
      : `«${a.titulo}»: la ventana de contraseña caducó o se cerró. Al terminar el turno podrás reintentar.`).join(' ');
    if (clave.textContent === texto) return;
    clave.textContent = texto;
    clave.hidden = !texto;
    if (texto && document.hidden) avisarRespuestaLista({ texto });
  }

  function texto(c) {
    const que = { limite: 'Límite de uso alcanzado', red: `Sin conexión${c.codigo ? ` (${c.codigo})` : ''}`, sudo: 'Contraseña de sudo' }[c.tipo];
    if (!c.hora) return `${que}. ${c.motivo || ''}`;
    const s = Math.max(0, Math.round(c.hora - Date.now() / 1000));
    const cuando = new Date(c.hora * 1000).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    const falta = s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.floor(s % 3600 / 60)} min` : s >= 60 ? `${Math.floor(s / 60)} min` : `${s} s`;
    return `${que}. Se continúa solo a las ${cuando} (en ${falta}); intento ${c.intento} de ${c.max}.`;
  }

  async function accion(que) {
    const id = E.conv.id;
    const r = await api(`/api/conversaciones/${id}/continuacion`, { method: 'POST', body: JSON.stringify({ accion: que }) });
    if (E.conv?.id !== id) return;
    E.conv.continuacion = r.id ? r : null;
    pintarCont();
  }

  function pintarCont() {
    const c = E.enCurso ? null : E.conv?.continuacion;
    const firma = c ? `${E.conv.id}${c.id}${c.hora}` : '';
    if (firma !== pintado) {
      pintado = firma;
      cont.replaceChildren();
      cont.hidden = !c;
      if (!c) return;
      const t = document.createElement('span');
      cont.append(t);
      for (const [que, rotulo] of [['ahora', c.tipo === 'sudo' ? 'Reintentar' : 'Reintentar ahora'], ['cancelar', c.hora ? 'Cancelar' : 'Descartar']]) {
        const b = document.createElement('button');
        b.className = 'secundario';
        b.dataset.accion = que;
        b.textContent = rotulo;
        b.style.marginLeft = '8px';
        b.onclick = conError(() => accion(que));
        cont.append(b);
      }
    }
    if (c) cont.firstChild.textContent = `${texto(c)} `;
  }

  // El servidor lanza la continuación sin avisar a esta pestaña (puede haberse recargado o perdido la conexión):
  // cuando la pendiente cambia en disco, se recarga la conversación y engancha el turno.
  async function sincronizar() {
    const c = E.conv?.continuacion, id = E.conv?.id;
    if (!c || E.enCurso || E.abriendo || ocupado || Date.now() - consultado < 2000) return;
    consultado = Date.now();
    ocupado = true;
    try {
      const nueva = await api(`/api/conversaciones/${id}`);
      if (E.conv?.id !== id || E.enCurso) return;
      if (nueva.continuacion?.id !== c.id) await abrirConversacion(id, true);
      else E.conv.continuacion = nueva.continuacion;
    } finally {
      ocupado = false;
    }
  }

  setInterval(() => {
    pintarClave();
    pintarCont();
    sincronizar().catch(e => console.error('No se pudo consultar la continuación pendiente:', e));
  }, 500);
})();
