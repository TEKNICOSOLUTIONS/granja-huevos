const SECCIONES = {
  'Inicio': [['inicio', 'Inicio']],
  'Producción': [['produccion', 'Producción diaria'], ['concentrado', 'Concentrado']],
  'Ventas': [['tickets', 'Tickets'], ['catalogos', 'Clientes y ruteros']],
  'Administrativo': [['planilla', 'Planilla'], ['gastos', 'Gastos']]
};

function botones(caja, lista, activo, alTocar) {
  caja.innerHTML = '';
  lista.forEach(([clave, texto]) => {
    const b = document.createElement('button');
    b.textContent = texto;
    if (clave === activo) b.className = 'activo';
    b.onclick = () => alTocar(clave);
    caja.appendChild(b);
  });
}

function ir(vista) {
  const seccion = Object.keys(SECCIONES).find(s => SECCIONES[s].some(v => v[0] === vista));
  botones($('secciones'), Object.keys(SECCIONES).map(s => [s, s]), seccion, s => ir(SECCIONES[s][0][0]));
  botones($('subnav'), SECCIONES[seccion].length > 1 ? SECCIONES[seccion] : [], vista, ir);
  ({ inicio: vistaInicio, produccion: vistaProduccion, concentrado: vistaConcentrado, tickets: vistaTickets,
     catalogos: vistaCatalogos, planilla: vistaPlanilla, gastos: vistaGastos })[vista]();
}

async function iniciar() {
  const { data } = await db.auth.getSession();
  if (!data.session) return;
  $('pantalla-login').classList.add('oculto');
  $('app').classList.remove('oculto');
  ir('inicio');
}

function fechaLocal(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function grafica(titulo, datos, color, formato) {
  const max = Math.max(1, ...datos.map(d => d[1]));
  return '<div class="tarjeta"><h2>' + titulo + '</h2>' + (datos.length ? datos.map(([n, v]) =>
    '<div class="fila"><span>' + n + '</span><div><i style="width:' + Math.max(0, v / max * 100) + '%;background:' + color + '"></i></div><b>' + formato(v) + '</b></div>'
  ).join('') : '<p>Sin datos todavía.</p>') + '</div>';
}
async function vistaInicio() {
  $('contenido').innerHTML = '<div class="tarjeta">Cargando...</div>';
  const ahora = new Date();
  const dias = [...Array(7)].map((_, i) => fechaLocal(new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - 6 + i)));
  const mes = fechaLocal(ahora).slice(0, 8) + '01';
  const desde = mes < dias[0] ? mes : dias[0];

  const res = await Promise.all([
    db.from('produccion').select('fecha, huevos_producidos').gte('fecha', dias[0]),
    db.from('tickets').select('fecha, total, estado').gte('fecha', desde).neq('estado', 'anulado'),
    db.from('tickets').select('total').in('estado', ['emitido', 'entregado']),
    db.from('gastos').select('monto').gte('fecha', mes),
    db.from('compras_materia_prima').select('total').gte('fecha', mes),
    db.from('planilla').select('total_pagado').gte('fecha_pago', mes),
    db.from('materias_primas').select('nombre, existencia, unidad').order('nombre')
  ]);
  if (res.some(r => r.error)) {
    $('contenido').innerHTML = '<div class="tarjeta">' + aviso(res.find(r => r.error).error.message, true) + '</div>';
    return;
  }
  const [prod, tickets, pendientes, gastos, compras, planilla, mats] = res.map(r => r.data || []);
  const suma = (lista, campo) => lista.reduce((s, x) => s + Number(x[campo] || 0), 0);
  const porDia = (lista, campo) => dias.map(f => [f.slice(8) + '/' + f.slice(5, 7), suma(lista.filter(x => x.fecha.slice(0, 10) === f), campo)]);
  const cifra = (t, v) => '<div class="cifra">' + t + '<b>' + v + '</b></div>';
  const egresos = [['Gastos', suma(gastos, 'monto')], ['Materia prima', suma(compras, 'total')], ['Planilla', suma(planilla, 'total_pagado')]];
  const ventas = suma(tickets.filter(t => t.fecha >= mes), 'total');

  $('contenido').innerHTML =
    '<div class="tarjeta"><h2>Resumen del mes</h2><div class="cifras">' +
    cifra('Ventas', Q(ventas)) + cifra('Egresos', Q(egresos.reduce((s, e) => s + e[1], 0))) +
    cifra('Por cobrar (total)', Q(suma(pendientes, 'total'))) + cifra('Huevos en 7 días', suma(prod, 'huevos_producidos')) +
    '</div></div>' +
    grafica('Huevos por día', porDia(prod, 'huevos_producidos'), '#f9a825', v => v) +
    grafica('Ventas por día', porDia(tickets, 'total'), '#2e7d32', Q) +
    grafica('Egresos del mes', egresos, '#ef6c00', Q) +
    grafica('Materia prima en bodega', mats.map(m => [m.nombre + ' (' + m.unidad + ')', Number(m.existencia)]), '#8d6e63', v => v.toFixed(2));
}

iniciar();
