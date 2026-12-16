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
    '<div class="tarjeta"><h2>Últimos registros</h2><table><tr><th>Fecha</th><th>Galpón</th><th>Huevos</th><th>Rotos</th></tr>' +
    (lista || []).map(r => '<tr><td>' + r.fecha + '</td><td>' + r.galpones.nombre + '</td><td>' + r.huevos_producidos + '</td><td>' + r.huevos_rotos + '</td></tr>').join('') +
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

iniciar();
