
const MONEDA = "Q";
const PORCENTAJE_SERVICIO = 0.1;
const CARGO_EMPAQUE = 10; 

const config = window.CONFIG || {};

const supabaseClient =
  config.SUPABASE_URL && config.SUPABASE_ANON_KEY && window.supabase
    ? window.supabase.createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY)
    : null;

const estado = {
  menu: [],
  pedido: [], 
  categoria: "todas",
  busqueda: "",
  orden: "nombre",
  servicio: "local",
};

const dom = {
  grilla: document.getElementById("grilla"),
  categorias: document.getElementById("categorias"),
  busqueda: document.getElementById("busqueda"),
  orden: document.getElementById("orden"),
  servicio: document.getElementById("servicio"),
  verHistorial: document.getElementById("ver-historial"),
  ticketServicio: document.getElementById("ticket-servicio"),
  campoMesa: document.getElementById("campo-mesa"),
  mesa: document.getElementById("mesa"),
  cliente: document.getElementById("cliente"),
  alergias: document.getElementById("alergias"),
  lineas: document.getElementById("lineas"),
  vacio: document.getElementById("vacio"),
  totales: document.getElementById("totales"),
  subtotal: document.getElementById("subtotal"),
  cargo: document.getElementById("cargo"),
  cargoEtiqueta: document.getElementById("cargo-etiqueta"),
  total: document.getElementById("total"),
  confirmar: document.getElementById("confirmar"),
  panel: document.getElementById("panel"),
  abrirPedido: document.getElementById("abrir-pedido"),
  flotanteCantidad: document.getElementById("flotante-cantidad"),
  flotanteTotal: document.getElementById("flotante-total"),
  // Autenticación
  auth: document.getElementById("auth"),
  tabLogin: document.getElementById("tab-login"),
  tabRegistro: document.getElementById("tab-registro"),
  authCampoNombre: document.getElementById("auth-campo-nombre"),
  authNombre: document.getElementById("auth-nombre"),
  authEmail: document.getElementById("auth-email"),
  authPassword: document.getElementById("auth-password"),
  authError: document.getElementById("auth-error"),
  authEnviar: document.getElementById("auth-enviar"),
  usuario: document.getElementById("usuario"),
  usuarioEmail: document.getElementById("usuario-email"),
  cerrarSesion: document.getElementById("cerrar-sesion"),
};

// Sesión activa del usuario (null si no inició sesión).
let sesion = null;
// Modo de la pantalla de autenticación: "login" | "registro".
let modoAuth = "login";

// Acceso seguro a localStorage (algunos navegadores lo bloquean).
const almacen = {
  leer(clave) {
    try {
      return localStorage.getItem(clave);
    } catch (error) {
      return null;
    }
  },
  escribir(clave, valor) {
    try {
      localStorage.setItem(clave, valor);
    } catch (error) {
      // Si el almacenamiento no está disponible, se continúa sin persistir.
    }
  },
};

// ---------- Utilidades ----------
function formatearPrecio(valor) {
  return `${MONEDA}${valor.toFixed(2)}`;
}

function mostrarToast(titulo, icono = "success") {
  Swal.fire({
    toast: true,
    position: "top-end",
    timer: 1600,
    timerProgressBar: true,
    showConfirmButton: false,
    icon: icono,
    title: titulo,
  });
}

// Imagen de respaldo (SVG embebido) cuando no hay llave de Unsplash o falla la API.
function imagenPlaceholder(nombre) {
  const texto = nombre.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400">
    <rect width="600" height="400" fill="#241c17"/>
    <text x="300" y="190" fill="#e8852b" font-family="Georgia, serif" font-size="30" font-weight="600" text-anchor="middle">El Fogón</text>
    <text x="300" y="230" fill="#cdc1b2" font-family="sans-serif" font-size="18" text-anchor="middle">${texto}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// ---------- Imágenes (API de Unsplash + caché) ----------
async function buscarImagenUnsplash(query) {
  const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(
    query
  )}&per_page=1&orientation=landscape`;
  const respuesta = await fetch(url, {
    headers: { Authorization: `Client-ID ${config.UNSPLASH_ACCESS_KEY}` },
  });
  if (!respuesta.ok) throw new Error("Unsplash no respondió");
  const datos = await respuesta.json();
  return datos.results?.[0]?.urls?.small || null;
}

// Devuelve la URL de imagen de un platillo (caché → API → respaldo).
async function obtenerImagen(plato) {
  const clave = `fogon_img_${plato.id}`;
  const enCache = almacen.leer(clave);
  if (enCache) return enCache;

  if (!config.UNSPLASH_ACCESS_KEY) return imagenPlaceholder(plato.nombre);

  try {
    const url = await buscarImagenUnsplash(plato.imagenQuery);
    if (url) {
      almacen.escribir(clave, url);
      return url;
    }
  } catch (error) {
    // Si falla la API, se usa el respaldo.
  }
  return imagenPlaceholder(plato.nombre);
}

// Asigna la imagen a cada tarjeta ya renderizada.
async function pintarImagenes(platillos) {
  for (const plato of platillos) {
    const img = dom.grilla.querySelector(`img[data-img="${plato.id}"]`);
    if (img) img.src = await obtenerImagen(plato);
  }
}

// ---------- Carga de datos (fetch + async/await + try/catch) ----------
async function cargarMenu() {
  try {
    const respuesta = await fetch("data/menu.json");
    if (!respuesta.ok) throw new Error("No se pudo leer el menú");
    estado.menu = await respuesta.json();
    construirCategorias();
    renderMenu();
  } catch (error) {
    dom.grilla.innerHTML =
      '<p class="text-apagado text-center col-span-full py-10">No pudimos cargar el menú en este momento.</p>';
    Swal.fire({
      icon: "error",
      title: "Menú no disponible",
      text: "Revisá tu conexión e intentá recargar la página.",
      confirmButtonColor: "#e8852b",
    });
  }
}

// ---------- Categorías ----------
function construirCategorias() {
  const unicas = estado.menu.reduce((acumulador, plato) => {
    if (!acumulador.includes(plato.categoria)) acumulador.push(plato.categoria);
    return acumulador;
  }, []);

  const categorias = ["todas", ...unicas];

  dom.categorias.innerHTML = categorias
    .map((categoria) => {
      const activa = categoria === estado.categoria ? "is-activa" : "";
      const texto = categoria.charAt(0).toUpperCase() + categoria.slice(1);
      return `<button class="chip ${activa}" role="tab" data-categoria="${categoria}" type="button">${texto}</button>`;
    })
    .join("");
}

// ---------- Render del menú ----------
function obtenerPlatillosVisibles() {
  const termino = estado.busqueda.trim().toLowerCase();

  const filtrados = estado.menu
    .filter((plato) =>
      estado.categoria === "todas" ? true : plato.categoria === estado.categoria
    )
    .filter((plato) => plato.nombre.toLowerCase().includes(termino));

  return filtrados.sort((a, b) => {
    if (estado.orden === "precio-asc") return a.precio - b.precio;
    if (estado.orden === "precio-desc") return b.precio - a.precio;
    return a.nombre.localeCompare(b.nombre);
  });
}

function renderMenu() {
  const platillos = obtenerPlatillosVisibles();

  if (platillos.length === 0) {
    dom.grilla.innerHTML =
      '<p class="text-apagado text-center col-span-full py-10">No encontramos platillos con esa búsqueda.</p>';
    return;
  }

  dom.grilla.innerHTML = platillos
    .map((plato) => {
      const alergenos = plato.alergenos
        .map((a) => `<span class="tag">${a}</span>`)
        .join("");

      return `
        <article class="plato bg-blanco border border-borde rounded-xl overflow-hidden shadow-sm hover:-translate-y-0.5 hover:shadow-lg transition flex flex-col cursor-pointer" data-detalle="${plato.id}">
          <img data-img="${plato.id}" alt="${plato.nombre}" class="w-full h-36 object-cover bg-papel" />
          <div class="p-4 flex flex-col flex-1">
            <h3 class="font-display font-semibold text-lg leading-tight">${plato.nombre}</h3>
            <p class="recorte-2 text-sm text-apagado mt-1 flex-1">${plato.descripcion}</p>
            <div class="flex flex-wrap gap-1.5 mt-2">${alergenos}</div>
            <div class="flex items-center justify-between mt-3">
              <span class="font-ticket text-[1.05rem]">${formatearPrecio(plato.precio)}</span>
              <button class="bg-ambar hover:bg-ambar-oscuro hover:text-papel text-espresso font-bold text-sm px-3.5 py-2 rounded-lg transition" data-agregar="${plato.id}" type="button">Agregar</button>
            </div>
          </div>
        </article>`;
    })
    .join("");

  pintarImagenes(platillos);
}

// ---------- Ficha de detalle del platillo ----------
async function abrirFicha(id) {
  const plato = estado.menu.find((p) => p.id === id);
  if (!plato) return;

  const imagen = await obtenerImagen(plato);
  const alergenos = plato.alergenos.length
    ? plato.alergenos.join(", ")
    : "Sin alérgenos comunes";

  const resultado = await Swal.fire({
    title: `${plato.nombre} · ${formatearPrecio(plato.precio)}`,
    html: `
      <div class="ficha">
        <img class="ficha__imagen" src="${imagen}" alt="${plato.nombre}" />
        <p>${plato.descripcion}</p>
        <div class="ficha__seccion">
          <div class="ficha__titulo">Historia</div>
          <p>${plato.historia}</p>
        </div>
        <div class="ficha__seccion">
          <div class="ficha__titulo">Ingredientes</div>
          <p>${plato.ingredientes.join(", ")}</p>
        </div>
        <div class="ficha__seccion">
          <div class="ficha__titulo">Alérgenos</div>
          <p>${alergenos}</p>
        </div>
      </div>`,
    showCancelButton: true,
    confirmButtonText: "Agregar al pedido",
    cancelButtonText: "Cerrar",
    confirmButtonColor: "#e8852b",
    cancelButtonColor: "#8a7e70",
    width: 480,
  });

  if (resultado.isConfirmed) agregarAlPedido(id);
}

// ---------- Gestión del pedido ----------
function agregarAlPedido(id) {
  const existente = estado.pedido.find((item) => item.id === id);
  if (existente) {
    existente.cantidad += 1;
  } else {
    estado.pedido.push({ id, cantidad: 1 });
  }
  const plato = estado.menu.find((p) => p.id === id);
  mostrarToast(`${plato.nombre} agregado`);
  guardarCarrito();
  renderComanda();
}

function cambiarCantidad(id, delta) {
  const item = estado.pedido.find((linea) => linea.id === id);
  if (!item) return;

  item.cantidad += delta;
  if (item.cantidad <= 0) {
    estado.pedido = estado.pedido.filter((linea) => linea.id !== id);
  }
  guardarCarrito();
  renderComanda();
}

// Subtotal, cargo y total calculados con reduce.
function calcularTotales() {
  const subtotal = estado.pedido.reduce((suma, linea) => {
    const plato = estado.menu.find((p) => p.id === linea.id);
    return suma + plato.precio * linea.cantidad;
  }, 0);

  const cargo =
    estado.servicio === "local"
      ? subtotal * PORCENTAJE_SERVICIO
      : estado.pedido.length > 0
      ? CARGO_EMPAQUE
      : 0;

  return { subtotal, cargo, total: subtotal + cargo };
}

function renderComanda() {
  const hayItems = estado.pedido.length > 0;

  dom.vacio.hidden = hayItems;
  dom.totales.hidden = !hayItems;
  dom.confirmar.disabled = !hayItems;

  dom.lineas.innerHTML = estado.pedido
    .map((linea) => {
      const plato = estado.menu.find((p) => p.id === linea.id);
      const subtotalLinea = plato.precio * linea.cantidad;
      return `
        <div class="grid grid-cols-[auto_1fr_auto] gap-2.5 items-center py-3 border-b border-dashed border-borde">
          <div class="flex items-center gap-2">
            <button class="w-6 h-6 grid place-items-center border border-borde bg-papel rounded-md font-bold leading-none hover:bg-ambar hover:border-ambar transition" data-restar="${plato.id}" type="button" aria-label="Quitar uno">−</button>
            <span class="font-ticket min-w-[18px] text-center">${linea.cantidad}</span>
            <button class="w-6 h-6 grid place-items-center border border-borde bg-papel rounded-md font-bold leading-none hover:bg-ambar hover:border-ambar transition" data-sumar="${plato.id}" type="button" aria-label="Agregar uno">+</button>
          </div>
          <div class="min-w-0">
            <div class="font-semibold text-[0.92rem] truncate">${plato.nombre}</div>
            <div class="font-ticket text-xs text-apagado">${formatearPrecio(plato.precio)} c/u</div>
          </div>
          <div class="font-ticket font-medium text-right min-w-[64px]">${formatearPrecio(subtotalLinea)}</div>
        </div>`;
    })
    .join("");

  const { subtotal, cargo, total } = calcularTotales();
  dom.subtotal.textContent = formatearPrecio(subtotal);
  dom.cargo.textContent = formatearPrecio(cargo);
  dom.cargoEtiqueta.textContent =
    estado.servicio === "local" ? "Servicio (10%)" : "Empaque";
  dom.total.textContent = formatearPrecio(total);

  const totalUnidades = estado.pedido.reduce((suma, l) => suma + l.cantidad, 0);
  dom.abrirPedido.hidden = !hayItems;
  dom.flotanteCantidad.textContent = totalUnidades;
  dom.flotanteTotal.textContent = formatearPrecio(total);
}

// ---------- Tipo de servicio ----------
function cambiarServicio(tipo) {
  estado.servicio = tipo;

  dom.servicio.querySelectorAll(".servicio__opcion").forEach((boton) => {
    boton.classList.toggle("is-activa", boton.dataset.servicio === tipo);
  });

  dom.ticketServicio.textContent = tipo === "local" ? "En el local" : "Para llevar";
  dom.campoMesa.style.display = tipo === "local" ? "" : "none";
  guardarCarrito();
  renderComanda();
}

// ---------- Persistencia del carrito (localStorage) ----------
function guardarCarrito() {
  const datos = {
    pedido: estado.pedido,
    servicio: estado.servicio,
    cliente: dom.cliente.value,
    mesa: dom.mesa.value,
    alergias: dom.alergias.value,
  };
  almacen.escribir("fogon_carrito", JSON.stringify(datos));
}

function restaurarCarrito() {
  try {
    const datos = JSON.parse(almacen.leer("fogon_carrito"));
    if (!datos) return;
    estado.pedido = datos.pedido || [];
    if (datos.servicio) estado.servicio = datos.servicio;
    dom.cliente.value = datos.cliente || "";
    dom.mesa.value = datos.mesa || "";
    dom.alergias.value = datos.alergias || "";
  } catch (error) {
    // Si el carrito guardado está dañado, se empieza vacío.
  }
}

// ---------- Persistencia del historial (Supabase / localStorage) ----------
async function guardarPedido(pedido) {
  if (supabaseClient) {
    const { error } = await supabaseClient.from("pedidos").insert(pedido);
    if (error) throw error;
    return;
  }
  const historial = JSON.parse(almacen.leer("fogon_historial") || "[]");
  historial.unshift({ ...pedido, creado_en: new Date().toISOString() });
  almacen.escribir("fogon_historial", JSON.stringify(historial));
}

async function obtenerHistorial() {
  if (supabaseClient) {
    const { data, error } = await supabaseClient
      .from("pedidos")
      .select("*")
      .order("creado_en", { ascending: false })
      .limit(20);
    if (error) throw error;
    return data;
  }
  return JSON.parse(almacen.leer("fogon_historial") || "[]");
}

// ---------- Confirmación del pedido ----------
async function confirmarPedido() {
  if (estado.servicio === "local" && !dom.mesa.value) {
    Swal.fire({
      icon: "info",
      title: "Falta el número de mesa",
      text: "Indicá la mesa para enviar la orden a cocina.",
      confirmButtonColor: "#e8852b",
    });
    return;
  }
  if (!dom.cliente.value.trim()) {
    Swal.fire({
      icon: "info",
      title: "Falta un nombre",
      text: "Anotá a nombre de quién va el pedido.",
      confirmButtonColor: "#e8852b",
    });
    return;
  }

  const { subtotal, cargo, total } = calcularTotales();
  const unidades = estado.pedido.reduce((s, l) => s + l.cantidad, 0);

  const confirmacion = await Swal.fire({
    title: "¿Enviar a cocina?",
    html: `Vas a enviar <b>${unidades} platillos</b> por un total de <b>${formatearPrecio(
      total
    )}</b>.`,
    icon: "question",
    showCancelButton: true,
    confirmButtonText: "Sí, enviar",
    cancelButtonText: "Seguir pidiendo",
    confirmButtonColor: "#3f7a4e",
    cancelButtonColor: "#8a7e70",
  });

  if (confirmacion.isConfirmed) await emitirComanda({ subtotal, cargo, total });
}

async function emitirComanda({ subtotal, cargo, total }) {
  const pedido = {
    numero: `FG-${String(Date.now()).slice(-4)}`,
    cliente: dom.cliente.value.trim(),
    servicio: estado.servicio,
    mesa: estado.servicio === "local" ? Number(dom.mesa.value) : null,
    alergias: dom.alergias.value.trim() || null,
    items: estado.pedido.map((linea) => {
      const plato = estado.menu.find((p) => p.id === linea.id);
      return { nombre: plato.nombre, cantidad: linea.cantidad, precio: plato.precio };
    }),
    subtotal,
    cargo,
    total,
  };

  try {
    await guardarPedido(pedido);
  } catch (error) {
    Swal.fire({
      icon: "error",
      title: "No se pudo guardar el pedido",
      text: "Revisá la conexión con la base de datos e intentá de nuevo.",
      confirmButtonColor: "#e8852b",
    });
    return;
  }

  mostrarTicket(pedido);
}

function mostrarTicket(pedido) {
  const unidades = pedido.items.reduce((s, i) => s + i.cantidad, 0);
  const minutos = 12 + unidades * 3; // tiempo estimado simulado
  const destino = pedido.servicio === "local" ? `Mesa ${pedido.mesa}` : "Para llevar";
  const cargoEtiqueta = pedido.servicio === "local" ? "Servicio (10%)" : "Empaque";

  const filas = pedido.items
    .map(
      (i) =>
        `<div class="recibo__fila"><span>${i.cantidad}× ${i.nombre}</span><span>${formatearPrecio(
          i.precio * i.cantidad
        )}</span></div>`
    )
    .join("");

  const alergias = pedido.alergias
    ? `<div class="recibo__fila"><span>Notas</span><span>${pedido.alergias}</span></div>`
    : "";

  Swal.fire({
    icon: "success",
    title: "¡Orden enviada!",
    html: `
      <div class="recibo">
        <div class="recibo__fila"><span>Pedido</span><span>${pedido.numero}</span></div>
        <div class="recibo__fila"><span>${destino}</span><span>${pedido.cliente}</span></div>
        ${alergias}
        <hr class="recibo__sep" />
        ${filas}
        <hr class="recibo__sep" />
        <div class="recibo__fila"><span>Subtotal</span><span>${formatearPrecio(
          pedido.subtotal
        )}</span></div>
        <div class="recibo__fila"><span>${cargoEtiqueta}</span><span>${formatearPrecio(
          pedido.cargo
        )}</span></div>
        <div class="recibo__fila recibo__total"><span>Total</span><span>${formatearPrecio(
          pedido.total
        )}</span></div>
      </div>
      <p style="margin-top:12px;color:#8a7e70;font-size:0.85rem">Tiempo estimado: ${minutos} minutos</p>`,
    confirmButtonText: "Nuevo pedido",
    confirmButtonColor: "#3f7a4e",
  }).then(() => reiniciarPedido());
}

function reiniciarPedido() {
  estado.pedido = [];
  dom.mesa.value = "";
  dom.cliente.value = "";
  dom.alergias.value = "";
  dom.panel.classList.remove("is-abierta");
  guardarCarrito();
  renderComanda();
}

// ---------- Historial de pedidos ----------
async function verHistorial() {
  Swal.fire({
    title: "Cargando historial…",
    didOpen: () => Swal.showLoading(),
    allowOutsideClick: false,
  });

  try {
    const historial = await obtenerHistorial();

    if (!historial.length) {
      Swal.fire({
        icon: "info",
        title: "Sin pedidos todavía",
        text: "Cuando envíes un pedido aparecerá en el historial.",
        confirmButtonColor: "#e8852b",
      });
      return;
    }

    const fuente = supabaseClient ? "Supabase" : "este navegador";
    const filas = historial
      .map((p) => {
        const fecha = new Date(p.creado_en).toLocaleString("es-GT", {
          dateStyle: "short",
          timeStyle: "short",
        });
        const destino = p.servicio === "local" ? `Mesa ${p.mesa}` : "Para llevar";
        return `
          <div class="recibo" style="margin-bottom:10px">
            <div class="recibo__fila"><span><b>${p.numero}</b> · ${p.cliente}</span><span>${formatearPrecio(
          p.total
        )}</span></div>
            <div class="recibo__fila" style="color:#8a7e70;font-size:0.78rem"><span>${destino}</span><span>${fecha}</span></div>
          </div>`;
      })
      .join("");

    Swal.fire({
      title: "Historial de pedidos",
      html: `<div style="text-align:left">${filas}</div>
             <p style="color:#8a7e70;font-size:0.78rem;margin-top:8px">Datos desde ${fuente}.</p>`,
      width: 560,
      confirmButtonText: "Cerrar",
      confirmButtonColor: "#3f7a4e",
    });
  } catch (error) {
    Swal.fire({
      icon: "error",
      title: "No se pudo cargar el historial",
      text: "Revisá la conexión con la base de datos.",
      confirmButtonColor: "#e8852b",
    });
  }
}

// ---------- Autenticación (Supabase Auth) ----------

// Cambia entre el modo "Iniciar sesión" y "Crear cuenta".
function cambiarModoAuth(modo) {
  modoAuth = modo;
  const esRegistro = modo === "registro";

  dom.tabLogin.classList.toggle("bg-blanco", !esRegistro);
  dom.tabLogin.classList.toggle("shadow-sm", !esRegistro);
  dom.tabLogin.classList.toggle("text-apagado", esRegistro);

  dom.tabRegistro.classList.toggle("bg-blanco", esRegistro);
  dom.tabRegistro.classList.toggle("shadow-sm", esRegistro);
  dom.tabRegistro.classList.toggle("text-apagado", !esRegistro);

  dom.authCampoNombre.classList.toggle("hidden", !esRegistro);
  dom.authCampoNombre.classList.toggle("flex", esRegistro);

  dom.authEnviar.textContent = esRegistro ? "Crear cuenta" : "Iniciar sesión";
  dom.authError.hidden = true;
}

function mostrarErrorAuth(mensaje) {
  dom.authError.textContent = mensaje;
  dom.authError.hidden = false;
}

// Traduce los mensajes de error de Supabase a algo claro para la persona.
function traducirErrorAuth(mensaje = "") {
  if (/Invalid login credentials/i.test(mensaje)) return "Correo o contraseña incorrectos.";
  if (/already registered/i.test(mensaje)) return "Ese correo ya tiene una cuenta. Iniciá sesión.";
  if (/at least/i.test(mensaje)) return "La contraseña debe tener al menos 6 caracteres.";
  return "No se pudo completar. Intentá de nuevo.";
}

// Procesa el formulario según el modo (login o registro).
async function enviarAuth() {
  const email = dom.authEmail.value.trim();
  const password = dom.authPassword.value;
  const nombre = dom.authNombre.value.trim();

  if (!email || !password) {
    mostrarErrorAuth("Completá correo y contraseña.");
    return;
  }
  if (modoAuth === "registro" && !nombre) {
    mostrarErrorAuth("Ingresá tu nombre.");
    return;
  }

  dom.authEnviar.disabled = true;
  dom.authError.hidden = true;

  try {
    if (modoAuth === "registro") {
      const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: { data: { nombre } },
      });
      if (error) throw error;
      // Si la confirmación de correo está activada, todavía no hay sesión.
      if (!data.session) {
        mostrarErrorAuth("Te enviamos un correo para confirmar la cuenta. Confirmala e iniciá sesión.");
        cambiarModoAuth("login");
        return;
      }
    } else {
      const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) throw error;
    }
    // Cuando hay sesión, onAuthStateChange se encarga de mostrar la app.
  } catch (error) {
    mostrarErrorAuth(traducirErrorAuth(error.message));
  } finally {
    dom.authEnviar.disabled = false;
  }
}

async function cerrarSesion() {
  await supabaseClient.auth.signOut();
  // onAuthStateChange mostrará nuevamente la pantalla de login.
}

// Aplica el estado de sesión a la interfaz.
function aplicarSesion(nuevaSesion) {
  sesion = nuevaSesion;

  if (sesion) {
    const usuario = sesion.user;
    const nombre = usuario.user_metadata?.nombre;
    dom.usuarioEmail.textContent = usuario.email;
    dom.usuario.hidden = false;
    dom.auth.hidden = true;
    // Prellena el nombre del pedido si está vacío.
    if (!dom.cliente.value) {
      dom.cliente.value = nombre || usuario.email.split("@")[0];
      guardarCarrito();
    }
  } else {
    dom.usuario.hidden = true;
    dom.auth.hidden = false;
    dom.authEmail.value = "";
    dom.authPassword.value = "";
  }
}

// Arranca la autenticación: revisa la sesión y escucha sus cambios.
async function iniciarAuth() {
  cambiarModoAuth("login");
  const { data } = await supabaseClient.auth.getSession();
  aplicarSesion(data.session);
  supabaseClient.auth.onAuthStateChange((evento, nuevaSesion) => {
    aplicarSesion(nuevaSesion);
  });
}

// ---------- Eventos (con delegación) ----------
function registrarEventos() {
  // Tarjetas del menú: agregar o abrir ficha
  dom.grilla.addEventListener("click", (evento) => {
    const botonAgregar = evento.target.closest("[data-agregar]");
    if (botonAgregar) {
      agregarAlPedido(Number(botonAgregar.dataset.agregar));
      return;
    }
    const tarjeta = evento.target.closest("[data-detalle]");
    if (tarjeta) abrirFicha(Number(tarjeta.dataset.detalle));
  });

  dom.lineas.addEventListener("click", (evento) => {
    const sumar = evento.target.closest("[data-sumar]");
    const restar = evento.target.closest("[data-restar]");
    if (sumar) cambiarCantidad(Number(sumar.dataset.sumar), 1);
    if (restar) cambiarCantidad(Number(restar.dataset.restar), -1);
  });

  dom.categorias.addEventListener("click", (evento) => {
    const chip = evento.target.closest("[data-categoria]");
    if (!chip) return;
    estado.categoria = chip.dataset.categoria;
    construirCategorias();
    renderMenu();
  });

  // Búsqueda y orden
  dom.busqueda.addEventListener("input", (evento) => {
    estado.busqueda = evento.target.value;
    renderMenu();
  });
  dom.orden.addEventListener("change", (evento) => {
    estado.orden = evento.target.value;
    renderMenu();
  });

  // Tipo de servicio
  dom.servicio.addEventListener("click", (evento) => {
    const opcion = evento.target.closest("[data-servicio]");
    if (opcion) cambiarServicio(opcion.dataset.servicio);
  });

  // Guardar datos del cliente mientras escribe
  [dom.cliente, dom.mesa, dom.alergias].forEach((campo) => {
    campo.addEventListener("input", guardarCarrito);
  });

  // Confirmar e historial
  dom.confirmar.addEventListener("click", confirmarPedido);
  dom.verHistorial.addEventListener("click", verHistorial);

  // Abrir / cerrar la hoja del pedido en móvil
  dom.abrirPedido.addEventListener("click", () => {
    dom.panel.classList.toggle("is-abierta");
  });

  // Autenticación
  dom.tabLogin.addEventListener("click", () => cambiarModoAuth("login"));
  dom.tabRegistro.addEventListener("click", () => cambiarModoAuth("registro"));
  dom.authEnviar.addEventListener("click", enviarAuth);
  dom.cerrarSesion.addEventListener("click", cerrarSesion);
  // Permite enviar el formulario con la tecla Enter.
  [dom.authEmail, dom.authPassword, dom.authNombre].forEach((campo) => {
    campo.addEventListener("keydown", (evento) => {
      if (evento.key === "Enter") enviarAuth();
    });
  });
}

// ---------- Inicio ----------
function iniciar() {
  registrarEventos();
  restaurarCarrito();
  cambiarServicio(estado.servicio);
  cargarMenu();

  // Si Supabase está configurado, se exige inicio de sesión.
  // Si no, la app funciona sin login (las llaves van en config.js).
  if (supabaseClient) iniciarAuth();
}

document.addEventListener("DOMContentLoaded", iniciar);