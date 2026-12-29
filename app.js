const $ = id => document.getElementById(id);
const hoy = () => new Date().toISOString().slice(0,10);
const Q = n => 'Q' + Number(n || 0).toFixed(2);

function aviso(texto, error) {
  return '<div class="msg ' + (error ? 'error' : '') + '">' + texto + '</div>';
}

async function entrar() {
  const { error } = await db.auth.signInWithPassword({ email: $('email').value, password: $('clave').value });
  if (error) { $('login-msg').innerHTML = aviso('Correo o contraseña incorrectos', true); return; }
  iniciar();
}

async function salir() { await db.auth.signOut(); location.reload(); }

async function iniciar() {
  const { data } = await db.auth.getSession();
  if (!data.session) return;
  $('pantalla-login').classList.add('oculto');
  $('app').classList.remove('oculto');
  ir('produccion');
}

function ir(vista, boton) {
  if (boton) {
    document.querySelectorAll('nav button').forEach(b => b.classList.remove('activo'));
    boton.classList.add('activo');
  }
  if (vista === 'produccion') vistaProduccion();
  if (vista === 'tickets') vistaTickets();
  if (vista === 'catalogos') vistaCatalogos();
  if (vista === 'planilla') vistaPlanilla();
  if (vista === 'gastos') vistaGastos();
  if (vista === 'concentrado') vistaConcentrado();
}

/* ---------- PRODUCCION ---------- */
async function vistaProduccion() {
  const { data: galpones } = await db.from('galpones').select('*').eq('activo', true).order('nombre');
  const { data: lista } = await db.from('produccion').select('*, galpones(nombre)').order('fecha', { ascending: false }).limit(15);
  const opciones = (galpones || []).map(g => '<option value="' + g.id + '">' + g.nombre + '</option>').join('');
  $('contenido').innerHTML =
    '<div class="tarjeta"><h2>Nuevo galpón</h2>' +
    '<label>Nombre</label><input id="g-nombre" placeholder="Galpón 1">' +
    '<label>Cantidad de gallinas</label><input id="g-gallinas" type="number">' +
    '<button class="btn sec" onclick="guardarGalpon()">Guardar galpón</button></div>' +
    '<div class="tarjeta"><h2>Producción del día</h2>' +
    '<label>Fecha</label><input id="p-fecha" type="date" value="' + hoy() + '">' +
    '<label>Galpón</label><select id="p-galpon">' + opciones + '</select>' +
    '<label>Huevos producidos</label><input id="p-huevos" type="number">' +
    '<label>Huevos rotos</label><input id="p-rotos" type="number" value="0">' +
    '<label>Gallinas muertas</label><input id="p-muertas" type="number" value="0">' +
    '<button class="btn" onclick="guardarProduccion()">Guardar producción</button><div id="p-msg"></div></div>' +
    '<div class="tarjeta"><h2>Últimos registros</h2><table><tr><th>Fecha</th><th>Galpón</th><th>Huevos</th><th>Rotos</th><th>Muertas</th></tr>' +
    (lista || []).map(r => '<tr><td>' + r.fecha + '</td><td>' + r.galpones.nombre + '</td><td>' + r.huevos_producidos + '</td><td>' + r.huevos_rotos + '</td><td>' + r.gallinas_muertas + '</td></tr>').join('') +
    '</table></div>';
}

async function guardarGalpon() {
  const { error } = await db.from('galpones').insert({ nombre: $('g-nombre').value, cantidad_gallinas: Number($('g-gallinas').value || 0) });
  if (error) alert(error.message); else vistaProduccion();
}

async function guardarProduccion() {
  const { error } = await db.from('produccion').upsert({
    fecha: $('p-fecha').value, galpon_id: $('p-galpon').value,
    huevos_producidos: Number($('p-huevos').value || 0),
    huevos_rotos: Number($('p-rotos').value || 0),
    gallinas_muertas: Number($('p-muertas').value || 0)
  }, { onConflict: 'fecha,galpon_id' });
  if (error) $('p-msg').innerHTML = aviso(error.message, true);
  else vistaProduccion();
}

/* ---------- CLIENTES Y RUTEROS ---------- */
async function vistaCatalogos() {
  const { data: clientes } = await db.from('clientes').select('*').order('nombre');
  const { data: ruteros } = await db.from('ruteros').select('*').order('nombre');
  const { data: precios } = await db.from('precios_cliente').select('*').order('vigente_desde', { ascending: false });
  const precioDe = id => { const p = (precios || []).find(x => x.cliente_id === id); return p ? Q(p.precio_por_caja) : 'sin precio'; };
  const opcClientes = (clientes || []).map(c => '<option value="' + c.id + '">' + c.nombre + '</option>').join('');
  $('contenido').innerHTML =
    '<div class="tarjeta"><h2>Nuevo cliente</h2>' +
    '<label>Nombre</label><input id="c-nombre"><label>Teléfono</label><input id="c-tel"><label>Dirección</label><input id="c-dir">' +
    '<button class="btn" onclick="guardarCliente()">Guardar cliente</button></div>' +
    '<div class="tarjeta"><h2>Precio fijo por cliente</h2>' +
    '<label>Cliente</label><select id="pr-cliente">' + opcClientes + '</select>' +
    '<label>Precio por caja</label><input id="pr-precio" type="number" step="0.01">' +
    '<button class="btn" onclick="guardarPrecio()">Fijar precio</button></div>' +
    '<div class="tarjeta"><h2>Clientes</h2><table><tr><th>Cliente</th><th>Precio por caja</th></tr>' +
    (clientes || []).map(c => '<tr><td>' + c.nombre + '</td><td>' + precioDe(c.id) + '</td></tr>').join('') + '</table></div>' +
    '<div class="tarjeta"><h2>Nuevo rutero</h2><label>Nombre</label><input id="r-nombre"><label>Teléfono</label><input id="r-tel">' +
    '<button class="btn" onclick="guardarRutero()">Guardar rutero</button>' +
    '<table><tr><th>Ruteros</th></tr>' + (ruteros || []).map(r => '<tr><td>' + r.nombre + '</td></tr>').join('') + '</table></div>';
}

async function guardarCliente() {
  const { error } = await db.from('clientes').insert({ nombre: $('c-nombre').value, telefono: $('c-tel').value, direccion: $('c-dir').value });
  if (error) alert(error.message); else vistaCatalogos();
}
async function guardarPrecio() {
  const { error } = await db.from('precios_cliente').insert({ cliente_id: $('pr-cliente').value, precio_por_caja: Number($('pr-precio').value) });
  if (error) alert(error.message); else vistaCatalogos();
}
async function guardarRutero() {
  const { error } = await db.from('ruteros').insert({ nombre: $('r-nombre').value, telefono: $('r-tel').value });
  if (error) alert(error.message); else vistaCatalogos();
}

/* ---------- TICKETS ---------- */
async function vistaTickets() {
  const { data: clientes } = await db.from('clientes').select('*').eq('activo', true).order('nombre');
  const { data: ruteros } = await db.from('ruteros').select('*').eq('activo', true).order('nombre');
  const { data: tickets } = await db.from('tickets').select('*, clientes(nombre), ruteros(nombre)').order('numero', { ascending: false }).limit(20);
  const oc = (clientes || []).map(c => '<option value="' + c.id + '">' + c.nombre + '</option>').join('');
  const or = (ruteros || []).map(r => '<option value="' + r.id + '">' + r.nombre + '</option>').join('');
  $('contenido').innerHTML =
    '<div class="tarjeta"><h2>Nuevo ticket de entrega</h2>' +
    '<label>Rutero</label><select id="t-rutero">' + or + '</select>' +
    '<label>Cliente</label><select id="t-cliente">' + oc + '</select>' +
    '<label>Cajas</label><input id="t-cajas" type="number">' +
    '<button class="btn" onclick="crearTicket()">Generar ticket</button><div id="t-msg"></div></div>' +
    '<div class="tarjeta"><h2>Tickets recientes</h2><table><tr><th>No.</th><th>Fecha</th><th>Cliente</th><th>Rutero</th><th>Cajas</th><th>Total</th><th>Estado</th><th></th></tr>' +
    (tickets || []).map(t => '<tr><td>' + t.numero + '</td><td>' + t.fecha + '</td><td>' + t.clientes.nombre + '</td><td>' + t.ruteros.nombre + '</td><td>' + t.cajas + '</td><td>' + Q(t.total) + '</td><td>' + t.estado + '</td>' +
      '<td><button onclick="imprimirTicket(' + t.numero + ')">Imprimir</button> ' +
      (t.estado === 'emitido' || t.estado === 'entregado' ? '<button onclick="cobrarTicket(\'' + t.id + '\',' + t.total + ')">Cobrado</button> <button onclick="anularTicket(\'' + t.id + '\',' + t.numero + ')">Anular</button>' : '') + '</td></tr>').join('') +
    '</table></div>';
}

async function crearTicket() {
  const cliente_id = $('t-cliente').value;
  const { data: precio } = await db.from('precios_cliente').select('precio_por_caja').eq('cliente_id', cliente_id).order('vigente_desde', { ascending: false }).limit(1);
  if (!precio || !precio.length) { $('t-msg').innerHTML = aviso('Este cliente no tiene precio fijado. Fíjalo primero en Clientes y ruteros.', true); return; }
  const { data, error } = await db.from('tickets').insert({
    rutero_id: $('t-rutero').value, cliente_id: cliente_id,
    cajas: Number($('t-cajas').value), precio_por_caja: precio[0].precio_por_caja
  }).select().single();
  if (error) { $('t-msg').innerHTML = aviso(error.message, true); return; }
  imprimirTicket(data.numero);
}

async function cobrarTicket(id, total) {
  await db.from('tickets').update({ estado: 'cobrado', monto_cobrado: total, fecha_cobro: new Date().toISOString() }).eq('id', id);
  vistaTickets();
}

async function anularTicket(id, numero) {
  if (!confirm('¿Anular el ticket número ' + numero + '? Quedará marcado como anulado.')) return;
  const { error } = await db.from('tickets').update({ estado: 'anulado' }).eq('id', id);
  if (error) alert(error.message); else vistaTickets();
}

async function imprimirTicket(numero) {
  const { data: t } = await db.from('tickets').select('*, clientes(nombre), ruteros(nombre)').eq('numero', numero).single();
  const w = window.open('', '_blank', 'width=320,height=500');
  w.document.write('<html><body style="font-family:monospace;width:58mm;font-size:13px">' +
    '<h3 style="text-align:center">GRANJA HUEVOS</h3><hr>' +
    'Ticket No. ' + t.numero + '<br>Fecha: ' + t.fecha + '<br>Cliente: ' + t.clientes.nombre + '<br>Rutero: ' + t.ruteros.nombre + '<hr>' +
    'Cajas: ' + t.cajas + '<br>Precio por caja: ' + Q(t.precio_por_caja) + '<br><b>TOTAL: ' + Q(t.total) + '</b><hr>' +
    '<p style="text-align:center">Cobre solo este monto</p></body></html>');
  w.document.close(); w.print();
}

/* ---------- PLANILLA Y ANTICIPOS ---------- */
async function vistaPlanilla() {
  const { data: empleados } = await db.from('empleados').select('*').eq('activo', true).order('nombre');
  const { data: anticipos } = await db.from('anticipos').select('*, empleados(nombre)').eq('descontado', false).order('fecha', { ascending: false });
  const { data: pagos } = await db.from('planilla').select('*, empleados(nombre)').order('creado_en', { ascending: false }).limit(15);
  const oe = (empleados || []).map(e => '<option value="' + e.id + '">' + e.nombre + '</option>').join('');
  $('contenido').innerHTML =
    '<div class="tarjeta"><h2>Nuevo empleado</h2>' +
    '<label>Nombre</label><input id="e-nombre"><label>Puesto</label><input id="e-puesto">' +
    '<label>Salario base por período</label><input id="e-salario" type="number" step="0.01">' +
    '<label>Frecuencia de pago</label><select id="e-frec"><option value="semanal">Semanal</option><option value="quincenal" selected>Quincenal</option><option value="mensual">Mensual</option></select>' +
    '<button class="btn sec" onclick="guardarEmpleado()">Guardar empleado</button></div>' +
    '<div class="tarjeta"><h2>Anticipo a empleado</h2>' +
    '<label>Empleado</label><select id="a-emp">' + oe + '</select>' +
    '<label>Monto</label><input id="a-monto" type="number" step="0.01">' +
    '<label>Motivo</label><input id="a-motivo">' +
    '<button class="btn" onclick="guardarAnticipo()">Guardar anticipo</button></div>' +
    '<div class="tarjeta"><h2>Anticipos pendientes de descontar</h2><table><tr><th>Fecha</th><th>Empleado</th><th>Monto</th><th>Motivo</th></tr>' +
    (anticipos || []).map(a => '<tr><td>' + a.fecha + '</td><td>' + a.empleados.nombre + '</td><td>' + Q(a.monto) + '</td><td>' + (a.motivo || '') + '</td></tr>').join('') + '</table></div>' +
    '<div class="tarjeta"><h2>Pagar planilla</h2>' +
    '<label>Empleado</label><select id="pl-emp">' + oe + '</select>' +
    '<label>Período desde</label><input id="pl-ini" type="date" value="' + hoy() + '">' +
    '<label>Período hasta</label><input id="pl-fin" type="date" value="' + hoy() + '">' +
    '<label>Bonos</label><input id="pl-bonos" type="number" step="0.01" value="0">' +
    '<label>Otros descuentos</label><input id="pl-otros" type="number" step="0.01" value="0">' +
    '<p style="font-size:13px;margin-top:8px">El salario base se toma del empleado y los anticipos pendientes se descuentan solos.</p>' +
    '<button class="btn" onclick="pagarPlanilla()">Registrar pago</button><div id="pl-msg"></div></div>' +
    '<div class="tarjeta"><h2>Pagos recientes</h2><table><tr><th>Fecha</th><th>Empleado</th><th>Salario</th><th>Anticipos</th><th>Total pagado</th></tr>' +
    (pagos || []).map(p => '<tr><td>' + p.periodo_fin + '</td><td>' + p.empleados.nombre + '</td><td>' + Q(p.salario) + '</td><td>' + Q(p.descuento_anticipos) + '</td><td>' + Q(p.total_pagado) + '</td></tr>').join('') + '</table></div>';
}

async function guardarEmpleado() {
  const { error } = await db.from('empleados').insert({
    nombre: $('e-nombre').value, puesto: $('e-puesto').value,
    salario_base: Number($('e-salario').value || 0), frecuencia_pago: $('e-frec').value
  });
  if (error) alert(error.message); else vistaPlanilla();
}

async function guardarAnticipo() {
  const { error } = await db.from('anticipos').insert({
    empleado_id: $('a-emp').value, monto: Number($('a-monto').value), motivo: $('a-motivo').value
  });
  if (error) alert(error.message); else vistaPlanilla();
}

async function pagarPlanilla() {
  const empleado_id = $('pl-emp').value;
  const { data: emp } = await db.from('empleados').select('salario_base').eq('id', empleado_id).single();
  const { data: pend } = await db.from('anticipos').select('id, monto').eq('empleado_id', empleado_id).eq('descontado', false);
  const totalAnticipos = (pend || []).reduce((s, a) => s + Number(a.monto), 0);
  const { error } = await db.from('planilla').insert({
    empleado_id: empleado_id,
    periodo_inicio: $('pl-ini').value, periodo_fin: $('pl-fin').value,
    salario: emp.salario_base,
    bonos: Number($('pl-bonos').value || 0),
    descuento_anticipos: totalAnticipos,
    otros_descuentos: Number($('pl-otros').value || 0),
    fecha_pago: hoy()
  });
  if (error) { $('pl-msg').innerHTML = aviso(error.message, true); return; }
  if (pend && pend.length) {
    await db.from('anticipos').update({ descontado: true }).in('id', pend.map(a => a.id));
  }
  vistaPlanilla();
}

/* ---------- GASTOS EXTRAS ---------- */
async function vistaGastos() {
  const { data: gastos } = await db.from('gastos').select('*').order('fecha', { ascending: false }).limit(25);
  const total = (gastos || []).reduce((s, g) => s + Number(g.monto), 0);
  $('contenido').innerHTML =
    '<div class="tarjeta"><h2>Nuevo gasto</h2>' +
    '<label>Fecha</label><input id="ga-fecha" type="date" value="' + hoy() + '">' +
    '<label>Categoría</label><select id="ga-cat"><option value="equipo">Equipo</option><option value="material">Material</option><option value="mantenimiento">Mantenimiento</option><option value="transporte">Transporte</option><option value="servicios">Servicios</option><option value="otros">Otros</option></select>' +
    '<label>Descripción</label><input id="ga-desc">' +
    '<label>Monto</label><input id="ga-monto" type="number" step="0.01">' +
    '<label>Proveedor</label><input id="ga-prov">' +
    '<button class="btn" onclick="guardarGasto()">Guardar gasto</button><div id="ga-msg"></div></div>' +
    '<div class="tarjeta"><h2>Últimos gastos (suman ' + Q(total) + ')</h2><table><tr><th>Fecha</th><th>Categoría</th><th>Descripción</th><th>Proveedor</th><th>Monto</th></tr>' +
    (gastos || []).map(g => '<tr><td>' + g.fecha + '</td><td>' + g.categoria + '</td><td>' + g.descripcion + '</td><td>' + (g.proveedor || '') + '</td><td>' + Q(g.monto) + '</td></tr>').join('') + '</table></div>';
}

async function guardarGasto() {
  const { error } = await db.from('gastos').insert({
    fecha: $('ga-fecha').value, categoria: $('ga-cat').value,
    descripcion: $('ga-desc').value, monto: Number($('ga-monto').value),
    proveedor: $('ga-prov').value
  });
  if (error) $('ga-msg').innerHTML = aviso(error.message, true);
  else vistaGastos();
}

/* ---------- CONCENTRADO ---------- */
async function vistaConcentrado() {
  const { data: mats } = await db.from('materias_primas').select('*').order('nombre');
  const { data: galpones } = await db.from('galpones').select('*').eq('activo', true).order('nombre');
  const { data: compras } = await db.from('compras_materia_prima').select('*, materias_primas(nombre, unidad)').order('fecha', { ascending: false }).limit(10);
  const { data: lotes } = await db.from('lotes_concentrado').select('*').order('fecha', { ascending: false }).limit(10);
  const { data: consumo } = await db.from('consumo_concentrado').select('*, galpones(nombre)').order('fecha', { ascending: false }).limit(10);
  const om = (mats || []).map(m => '<option value="' + m.id + '">' + m.nombre + ' (' + m.unidad + ')</option>').join('');
  const og = (galpones || []).map(g => '<option value="' + g.id + '">' + g.nombre + '</option>').join('');
  const filasIngredientes = (mats || []).map(m =>
    '<tr><td>' + m.nombre + '</td><td><input type="number" step="0.01" class="ing" data-id="' + m.id + '" placeholder="0"></td></tr>').join('');
  $('contenido').innerHTML =
    '<div class="tarjeta"><h2>Materias primas en bodega</h2><table><tr><th>Materia prima</th><th>Existencia</th><th>Costo unitario</th></tr>' +
    (mats || []).map(m => '<tr><td>' + m.nombre + '</td><td>' + Number(m.existencia).toFixed(2) + ' ' + m.unidad + '</td><td>' + Q(m.costo_unitario) + '</td></tr>').join('') + '</table>' +
    '<label>Nueva materia prima</label><input id="m-nombre" placeholder="Maíz, soya, sal...">' +
    '<label>Unidad</label><input id="m-unidad" value="qq">' +
    '<button class="btn sec" onclick="guardarMateria()">Guardar materia prima</button></div>' +
    '<div class="tarjeta"><h2>Compra de materia prima</h2>' +
    '<label>Fecha</label><input id="co-fecha" type="date" value="' + hoy() + '">' +
    '<label>Materia prima</label><select id="co-mat">' + om + '</select>' +
    '<label>Cantidad</label><input id="co-cant" type="number" step="0.01">' +
    '<label>Costo por unidad</label><input id="co-costo" type="number" step="0.01">' +
    '<label>Proveedor</label><input id="co-prov">' +
    '<button class="btn" onclick="guardarCompra()">Guardar compra</button><div id="co-msg"></div>' +
    '<table><tr><th>Fecha</th><th>Materia</th><th>Cantidad</th><th>Total</th></tr>' +
    (compras || []).map(c => '<tr><td>' + c.fecha + '</td><td>' + c.materias_primas.nombre + '</td><td>' + c.cantidad + '</td><td>' + Q(c.total) + '</td></tr>').join('') + '</table></div>' +
    '<div class="tarjeta"><h2>Preparar lote de concentrado</h2>' +
    '<label>Fecha</label><input id="lo-fecha" type="date" value="' + hoy() + '">' +
    '<label>Quintales producidos</label><input id="lo-qq" type="number" step="0.01">' +
    '<p style="font-size:13px;margin-top:8px">Escribe cuánto se usó de cada materia prima. Se descuenta de la bodega.</p>' +
    '<table><tr><th>Materia prima</th><th>Cantidad usada</th></tr>' + filasIngredientes + '</table>' +
    '<button class="btn" onclick="guardarLote()">Guardar lote</button><div id="lo-msg"></div>' +
    '<table><tr><th>Fecha</th><th>Quintales producidos</th></tr>' +
    (lotes || []).map(l => '<tr><td>' + l.fecha + '</td><td>' + l.quintales_producidos + '</td></tr>').join('') + '</table></div>' +
    '<div class="tarjeta"><h2>Consumo diario por galpón</h2>' +
    '<label>Fecha</label><input id="cn-fecha" type="date" value="' + hoy() + '">' +
    '<label>Galpón</label><select id="cn-galpon">' + og + '</select>' +
    '<label>Quintales consumidos</label><input id="cn-qq" type="number" step="0.01">' +
    '<button class="btn" onclick="guardarConsumo()">Guardar consumo</button><div id="cn-msg"></div>' +
    '<table><tr><th>Fecha</th><th>Galpón</th><th>Quintales</th></tr>' +
    (consumo || []).map(c => '<tr><td>' + c.fecha + '</td><td>' + c.galpones.nombre + '</td><td>' + c.quintales_consumidos + '</td></tr>').join('') + '</table></div>';
}

async function guardarMateria() {
  const { error } = await db.from('materias_primas').insert({ nombre: $('m-nombre').value, unidad: $('m-unidad').value || 'qq' });
  if (error) alert(error.message); else vistaConcentrado();
}

async function guardarCompra() {
  const materia_prima_id = $('co-mat').value;
  const cantidad = Number($('co-cant').value);
  const costo = Number($('co-costo').value);
  const { error } = await db.from('compras_materia_prima').insert({
    fecha: $('co-fecha').value, materia_prima_id: materia_prima_id,
    cantidad: cantidad, costo_unitario: costo, proveedor: $('co-prov').value
  });
  if (error) { $('co-msg').innerHTML = aviso(error.message, true); return; }
  const { data: m } = await db.from('materias_primas').select('existencia').eq('id', materia_prima_id).single();
  await db.from('materias_primas').update({ existencia: Number(m.existencia) + cantidad, costo_unitario: costo }).eq('id', materia_prima_id);
  vistaConcentrado();
}

async function guardarLote() {
  const qq = Number($('lo-qq').value);
  if (!qq) { $('lo-msg').innerHTML = aviso('Escribe los quintales producidos.', true); return; }
  const usados = [];
  document.querySelectorAll('.ing').forEach(i => { const c = Number(i.value); if (c > 0) usados.push({ id: i.dataset.id, cantidad: c }); });
  if (!usados.length) { $('lo-msg').innerHTML = aviso('Escribe la cantidad usada de al menos una materia prima.', true); return; }
  const { data: lote, error } = await db.from('lotes_concentrado').insert({ fecha: $('lo-fecha').value, quintales_producidos: qq }).select().single();
  if (error) { $('lo-msg').innerHTML = aviso(error.message, true); return; }
  for (const u of usados) {
    await db.from('lote_ingredientes').insert({ lote_id: lote.id, materia_prima_id: u.id, cantidad: u.cantidad });
    const { data: m } = await db.from('materias_primas').select('existencia').eq('id', u.id).single();
    await db.from('materias_primas').update({ existencia: Number(m.existencia) - u.cantidad }).eq('id', u.id);
  }
  vistaConcentrado();
}

async function guardarConsumo() {
  const { error } = await db.from('consumo_concentrado').upsert({
    fecha: $('cn-fecha').value, galpon_id: $('cn-galpon').value,
    quintales_consumidos: Number($('cn-qq').value || 0)
  }, { onConflict: 'fecha,galpon_id' });
  if (error) $('cn-msg').innerHTML = aviso(error.message, true);
  else vistaConcentrado();
}

iniciar();
