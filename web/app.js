// Al Toque Corrientes — prototipo navegable (sin servidor, sin librerías).
// Las publicaciones se guardan en Firestore (db.js). En modo prueba, solo en este navegador.
(function () {
  "use strict";

  var D = window.DATA;
  var app = document.getElementById("app");
  var toastEl = document.getElementById("toast");
  var toastTimer;
  var MAX_FOTOS = 4;

  // ---------- utilidades ----------
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function ars(n) { return "$ " + Number(n).toLocaleString("es-AR"); }
  function norm(s) { return String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 2800);
  }
  function $(id) { return document.getElementById(id); }

  // ---------- publicaciones ----------
  var listaCache = [];       // publicaciones activas ya cargadas
  var loading = false, loadError = "";
  var lastCreated = null;    // la última que publicó esta persona
  var routeId = 0;           // para ignorar respuestas de pantallas que ya se dejaron

  function allProductos() {
    return listaCache.filter(function (p) { return p.tipo === "producto" && !Mod.hay(p.uid); }).concat(DB.real() ? [] : D.productos);
  }
  function allServicios() {
    return listaCache.filter(function (p) { return p.tipo === "servicio" && !Mod.hay(p.uid); }).concat(DB.real() ? [] : D.servicios);
  }
  function cargarLista(render) {
    var my = routeId;
    loading = true; loadError = "";
    render();
    Promise.all([DB.activas(), Mod.cargar().catch(function () {}), Fav.cargar().catch(function () {})]).then(function (r) {
      var l = r[0];
      if (my !== routeId) return;
      listaCache = l; loading = false; render();
    }).catch(function (e) {
      if (my !== routeId) return;
      loading = false; loadError = Auth.errorMessage(e) || "No pudimos cargar las publicaciones."; render();
    });
  }
  // Animación de carga: el ícono de la marca late mientras se espera.
  function loader(txt) {
    return '<div class="loader" role="status" aria-live="polite"><img src="assets/icono.svg" alt="" width="72" height="69">' +
      '<div class="loader-bar"><i></i></div><span>' + (txt || "Cargando…") + "</span></div>";
  }
  function esqueletos(n) {
    var h = "";
    for (var i = 0; i < n; i++) h += '<div class="card sk" aria-hidden="true"><div class="photo"></div><div class="sk-l w60"></div><div class="sk-l w90"></div></div>';
    return h;
  }
  function estadoLista(total, vacioTxt) {
    if (loading) return '<div class="loading-list" role="status" aria-label="Cargando">' + (document.querySelector(".grid") ? esqueletos(6) : loader("Buscando publicaciones…")) + "</div>";
    if (loadError) return '<p class="empty">' + esc(loadError) + "</p>";
    return total ? "" : '<p class="empty">' + vacioTxt + "</p>";
  }

  // ---------- íconos ----------
  var I = {
    search: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0B1F3A" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
    back: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#0B1F3A" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    pin: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#5A6577" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    img: function (s) { return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M4 18l5-5 4 4 3-3 4 4"/></svg>'; },
    bag: '<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#0B1F3A" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8h12l1 12H5L6 8z"/><path d="M9 8a3 3 0 0 1 6 0"/></svg>',
    wrench: '<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#FF5A1F" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.1L3.5 17.2a1.5 1.5 0 0 0 2.1 2.1l5.8-5.8a4 4 0 0 0 5.1-5.4l-2.5 2.5-2.1-.6-.6-2.1 2.4-2.6z"/></svg>',
    plus: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#0B1F3A" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    mail: '<svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="#0B1F3A" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M4 8l8 6 8-6"/></svg>',
    tick: '<svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="#0B1F3A" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
  };
  var BADGE = '<span class="badge"><svg width="10" height="12" viewBox="0 0 10 12" aria-hidden="true"><polygon points="6,0 0,7 4,7 3,12 10,4.5 6,4.5" fill="#FF5A1F"/></svg>Fundador</span>';

  // ---------- búsqueda y filtros ----------
  var state = { q: "", cat: "", zona: "", rubro: "" };

  function matchProducto(p) {
    return (!state.q || norm(p.titulo + " " + p.categoria + " " + p.zona).indexOf(norm(state.q)) > -1) &&
      (!state.cat || p.categoria === state.cat) &&
      (!state.zona || p.zona === state.zona);
  }
  function matchServicio(s) {
    return (!state.q || norm(s.rubro + " " + s.nombre + " " + s.zonas.join(" ")).indexOf(norm(state.q)) > -1) &&
      (!state.rubro || s.rubro === state.rubro) &&
      (!state.zona || s.zonas.indexOf(state.zona) > -1);
  }

  // ---------- piezas comunes ----------
  function top(title, back) {
    return '<div class="top"><a class="back" href="' + (back || "#/") + '" aria-label="Volver">' + I.back + "</a>" +
      "<h1>" + title + '</h1><img src="assets/icono.svg" alt="Al Toque Corrientes" width="42" height="40"></div>';
  }
  function select(id, label, options, value, cls) {
    var o = '<option value="">' + label + "</option>";
    options.forEach(function (x) {
      o += '<option value="' + esc(x) + '"' + (x === value ? " selected" : "") + ">" + esc(x) + "</option>";
    });
    return '<select id="' + id + '" class="' + (cls || "") + '" aria-label="' + label + '">' + o + "</select>";
  }
  function photoInner(p, size) {
    return p.fotos && p.fotos[0] ? '<img src="' + esc(p.fotos[0]) + '" alt="">' : I.img(size);
  }

  // ---------- cuenta ----------
  var pendingRoute = "#/";
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var TIPOS = [["vecino", "Vecino/a"], ["emprendimiento", "Emprendimiento o comercio"], ["prestador", "Prestador de servicios"]];

  function accountLinks() {
    if (!Auth.current()) return '<a class="link-small" href="#/ingresar">Ingresar</a>';
    return "";
  }
  // Devuelve true si puede seguir. Si no, manda a ingresar o a completar el perfil.
  function gate(target) {
    var u = Auth.current();
    if (!u) { pendingRoute = target; location.hash = "#/ingresar"; return false; }
    if (!u.perfil) { pendingRoute = target; location.hash = "#/perfil-nuevo"; return false; }
    return true;
  }
  function afterLogin() {
    var u = Auth.current();
    location.hash = u && u.perfil ? pendingRoute : "#/perfil-nuevo";
  }
  // ---------- inicio ----------
  function viewHome() {
    return '<main class="screen home">' +
      '<div class="home-top"><form class="search pill" id="home-search" role="search">' + I.search +
      '<input id="home-q" type="search" aria-label="Buscar" placeholder="Buscar en Corrientes" autocomplete="off"></form>' +
      '<img src="assets/icono.svg" alt="Al Toque Corrientes" width="48" height="46"></div>' +
      '<section class="hero" aria-label="Novedades"><div class="car" id="car">' +
        slide("a", "Comprá y vendé en Corrientes, al toque.", "Publicar gratis", "#/publicar", '<img src="assets/banner-compra-venta.jpg" alt="" loading="eager">') +
        slide("b", "¿Necesitás un electricista, un plomero o un flete?", "Ver servicios", "#/servicios", '<img src="assets/banner-servicios.jpg" alt="" loading="eager">') +
        slide("c", "Sumate entre los primeros y llevate la insignia de Fundador.", "Quiero ser Fundador", "#/publicar", '<img src="assets/banner-fundador.jpg" alt="" loading="eager">') +
      '</div><div class="dots" id="dots"><i class="on"></i><i></i><i></i></div></section>' +
      '<nav class="choices-row" aria-label="Secciones">' +
      '<a class="choice-s choice-prod" href="#/productos">' + I.bag + "<strong>Productos</strong></a>" +
      '<a class="choice-s choice-serv" href="#/servicios">' + I.wrench + "<strong>Servicios</strong></a></nav>" +
      '<section id="recientes" aria-label="Publicado hace poco"></section>' +
      accountLinks() +
      "</main>";
  }
  function slide(k, texto, boton, href, icono) {
    return '<div class="slide s-' + k + '"><div class="slide-art">' + icono + '</div><div class="slide-txt"><h2>' + texto + '</h2>' +
      '<a class="slide-btn" href="' + href + '">' + boton + "</a></div></div>";
  }
  function pintarRecientes() {
    var box = $("recientes");
    if (!box) return;
    var l = allProductos().slice(0, 4);
    if (!l.length) { box.innerHTML = ""; return; }
    box.innerHTML = '<div class="sec-head"><h2>Publicado hace poco</h2><a href="#/productos">Ver todo</a></div><div class="grid">' + l.map(cardProducto).join("") + "</div>";
  }

  // ---------- listas ----------
  function viewProductos() {
    return '<main class="screen list">' + top("Productos") +
      '<div class="search">' + I.search + '<input id="q" type="search" aria-label="Buscar productos" placeholder="Buscar productos" value="' + esc(state.q) + '" autocomplete="off"></div>' +
      '<div class="filters">' + select("f-cat", "Categoría", D.categorias, state.cat) + select("f-zona", "Zona", D.zonas, state.zona) + "</div>" +
      '<div class="grid" id="results"></div>' +
      (DB.real() ? "" : '<p class="note">Los productos de ejemplo son de prueba. Lo que publiques vos aparece primero.</p>') + "</main>";
  }
  function renderProductos() {
    if (!$("results")) return;
    var todos = allProductos(), list = todos.filter(matchProducto);
    var msg = estadoLista(list.length, todos.length ? "No encontramos productos con esa búsqueda." : "Todavía no hay productos publicados. ¡Publicá el primero!");
    if (msg || !list.length) {
      $("results").innerHTML = msg + (!loading && !loadError && !todos.length ? '<a class="btn-outline" style="grid-column:1/-1" href="#/publicar">Publicar gratis</a>' : "");
      return;
    }
    $("results").innerHTML = list.length ? list.map(cardProducto).join("") : "";
  }
  function heart(id) {
    var on = Fav.hay(String(id));
    return '<button type="button" class="heart' + (on ? " on" : "") + '" data-fav="' + esc(id) + '" aria-pressed="' + on + '" aria-label="Guardar en favoritos">' +
      '<svg width="22" height="22" viewBox="0 0 24 24" fill="' + (on ? "#FF5A1F" : "none") + '" stroke="' + (on ? "#FF5A1F" : "#0B1F3A") + '" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.2-9.4C1.7 7.8 3.6 5 6.6 5c2 0 3.5 1.2 4.4 2.6h2C13.900 6.200 15.400 5 17.400 5c3 0 4.900 2.800 3.800 6.100C19.500 15.900 12 20.500 12 20.500z"/></svg></button>';
  }
  function pintarCorazon(btn, on) {
    btn.classList.toggle("on", on); btn.setAttribute("aria-pressed", on);
    var s = btn.querySelector("svg"); s.setAttribute("fill", on ? "#FF5A1F" : "none"); s.setAttribute("stroke", on ? "#FF5A1F" : "#0B1F3A");
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest(".heart");
    if (!b) return;
    e.stopPropagation(); e.preventDefault();
    if (!gate(location.hash)) return;
    var id = b.getAttribute("data-fav");
    Fav.alternar(id).then(function (on) {
      Array.prototype.forEach.call(document.querySelectorAll('.heart[data-fav="' + id + '"]'), function (x) { pintarCorazon(x, on); });
      if (!on && location.hash === "#/favoritos") { var c = b.closest("[data-ver]"); if (c) c.remove(); }
    }).catch(function (err) { toast(Auth.errorMessage(err) || "No pudimos guardar el favorito."); });
  }, true);

  function cardProducto(p) {
      return '<article class="card" role="link" tabindex="0" data-ver="' + esc(p.id) + '" aria-label="' + esc(p.titulo) + '"><div class="photo">' + photoInner(p, 40) + (p.fundador ? BADGE : "") + heart(p.id) + "</div>" +
        '<div class="price">' + ars(p.precio) + '</div><div class="title">' + esc(p.titulo) + "</div>" +
        '<div class="meta">' + I.pin + "<span>" + esc(p.zona) + " · " + esc(p.estado) + "</span></div></article>";
  }

  function viewServicios() {
    return '<main class="screen list">' + top("Servicios") +
      '<div class="search">' + I.search + '<input id="q" type="search" aria-label="Buscar servicios" placeholder="Buscar servicios" value="' + esc(state.q) + '" autocomplete="off"></div>' +
      '<div class="filters">' + select("f-rubro", "Rubro", D.rubros, state.rubro) + select("f-zona", "Zona", D.zonas, state.zona) + "</div>" +
      '<div class="stack" id="results"></div>' +
      (DB.real() ? "" : '<p class="note">Los prestadores de ejemplo son de prueba. Lo que publiques vos aparece primero.</p>') + "</main>";
  }
  function renderServicios() {
    if (!$("results")) return;
    var todos = allServicios(), list = todos.filter(matchServicio);
    var msg = estadoLista(list.length, todos.length ? "No encontramos servicios con esa búsqueda." : "Todavía no hay servicios publicados. ¡Publicá el primero!");
    if (msg || !list.length) {
      $("results").innerHTML = msg + (!loading && !loadError && !todos.length ? '<a class="btn-outline" href="#/publicar">Publicar gratis</a>' : "");
      return;
    }
    $("results").innerHTML = list.map(cardServicio).join("");
  }
  function cardServicio(s) {
      return '<article class="svc" role="link" tabindex="0" data-ver="' + esc(s.id) + '" aria-label="' + esc(s.rubro + " " + s.nombre) + '">' + heart(s.id) + '<div class="svc-head"><div class="svc-photo">' + photoInner(s, 30) + "</div>" +
        '<div class="svc-info"><h2>' + esc(s.rubro) + "</h2><p>" + esc(s.nombre) + "</p>" +
        '<div class="meta">' + I.pin + "<span>" + esc(s.zonas.join(", ")) + "</span></div>" + (s.fundador ? BADGE : "") + "</div></div>" +
        '<div class="svc-foot"><span class="avail' + (s.hoy ? "" : " later") + '"><i></i>' + esc(s.disponible) + '</span><span class="rate">' + esc(s.tarifa) + "</span></div>" +
        '<span class="btn-navy btn-fake">Pedir presupuesto</span></article>';
  }

  // ---------- publicar: paso 1, elegir ----------
  function viewPublicar() {
    return '<main class="screen list">' + top("Publicar") +
      '<p class="lead">Publicar es gratis. ¿Qué querés publicar?</p>' +
      '<nav class="type-pick" aria-label="Tipo de publicación">' +
      '<a class="choice choice-prod" href="#/publicar/producto">' + I.bag + "<div><strong>Un producto</strong><span>Algo para vender, nuevo o usado</span></div></a>" +
      '<a class="choice choice-serv" href="#/publicar/servicio">' + I.wrench + "<div><strong>Un servicio</strong><span>Tu oficio o trabajo</span></div></a>" +
      "</nav>" +
      accountLinks() +
      "</main>";
  }

  // ---------- publicar: paso 2, formulario ----------
  var draft = { fotos: [] };

  function chipsRadio(name, items, checked) {
    return '<div class="chips" role="radiogroup">' + items.map(function (it) {
      return '<label class="chip"><input type="radio" name="' + name + '" value="' + esc(it[0]) + '"' + (it[0] === checked ? " checked" : "") + "><span>" + esc(it[1]) + "</span></label>";
    }).join("") + "</div>";
  }
  function chipsCheck(name, items, checkedList) {
    return '<div class="chips">' + items.map(function (it) {
      var v = Array.isArray(it) ? it[0] : it, t = Array.isArray(it) ? it[1] : it;
      return '<label class="chip"><input type="checkbox" name="' + name + '" value="' + esc(v) + '"' + (checkedList.indexOf(v) > -1 ? " checked" : "") + "><span>" + esc(t) + "</span></label>";
    }).join("") + "</div>";
  }
  function field(id, label, control, hint) {
    return '<div class="field"><label class="lbl" for="' + id + '">' + label + "</label>" + control +
      (hint ? '<p class="hint">' + hint + "</p>" : "") + '<p class="err" id="e-' + id + '" role="alert" hidden></p></div>';
  }
  function fieldGroup(id, label, control) {
    return '<fieldset class="field" aria-describedby="e-' + id + '"><legend class="lbl">' + label + "</legend>" + control +
      '<p class="err" id="e-' + id + '" role="alert" hidden></p></fieldset>';
  }

  function photosField(required) {
    return '<div class="field"><span class="lbl" id="l-fotos">Fotos ' + (required ? "" : "<em>(opcional)</em>") + "</span>" +
      '<div class="photos" id="photos" aria-labelledby="l-fotos"></div>' +
      '<input class="visually-hidden" id="file" type="file" accept="image/*" multiple tabindex="-1">' +
      '<p class="hint">Hasta ' + MAX_FOTOS + ' fotos. Se achican solas para que carguen rápido.</p>' +
      '<p class="err" id="e-fotos" role="alert" hidden></p></div>';
  }
  function renderPhotos() {
    var h = draft.fotos.map(function (src, i) {
      return '<div class="thumb"><img src="' + esc(src) + '" alt="Foto ' + (i + 1) + '"><button type="button" data-quitar="' + i + '" aria-label="Quitar foto ' + (i + 1) + '">×</button></div>';
    }).join("");
    h += '<button type="button" class="add-photo" id="add-photo"' + (draft.fotos.length >= MAX_FOTOS ? " hidden" : "") + ">" + I.plus + "<span>Agregar</span></button>";
    $("photos").innerHTML = h;
  }

  function viewForm(tipo) {
    var esProd = tipo === "producto";
    var perfil = Auth.current().perfil;
    var f = '<main class="screen list">' + top(esProd ? "Publicar producto" : "Publicar servicio", "#/publicar") +
      '<p class="hint" style="font-size:14px">Publicás como <strong>' + esc(perfil.nombre) + '</strong>. <a href="#/perfil" style="text-decoration:underline">Cambiar</a></p>' +
      '<form class="form" id="form" novalidate>' + photosField(esProd);

    if (esProd) {
      f += field("titulo", "¿Qué vendés?", '<input class="input" id="titulo" maxlength="60" autocomplete="off" placeholder="Ej: Bicicleta rodado 26">') +
        field("precio", "Precio en pesos", '<input class="input" id="precio" inputmode="numeric" autocomplete="off" placeholder="$ 0">') +
        fieldGroup("estado", "Estado", chipsRadio("estado", [["Nuevo", "Nuevo"], ["Usado", "Usado"]], "")) +
        field("categoria", "Categoría", select("categoria", "Elegí una categoría", D.categorias, "", "input")) +
        field("zona", "Barrio o zona", select("zona", "Elegí tu zona", D.zonas, perfil.zona, "input")) +
        '<details class="more"><summary>Más detalles (opcional)</summary><div class="form">' +
        fieldGroup("entrega", "Retiro o entrega", chipsCheck("entrega", ["Retiro en mi zona", "Entrega local"], ["Retiro en mi zona"])) +
        field("descripcion", "Descripción", '<textarea class="input" id="descripcion" maxlength="400" placeholder="Medidas, marca, detalles…"></textarea>') +
        "</div></details>";
    } else {
      f += field("rubro", "Rubro", select("rubro", "Elegí tu rubro", D.rubros, "", "input")) +
        fieldGroup("zonas", "¿En qué zonas trabajás?", chipsCheck("zonas", D.zonas, [])) +
        fieldGroup("disp", "Disponibilidad", chipsRadio("disp", [["hoy", "Hoy"], ["manana", "Mañana"], ["consultar", "A consultar"]], "hoy")) +
        field("tarifa", "Tarifa orientativa <em>(opcional)</em>", '<input class="input" id="tarifa" inputmode="numeric" autocomplete="off" placeholder="Desde $ 0">', "Si lo dejás vacío, figura “A convenir”.") +
        '<details class="more"><summary>Más detalles (opcional)</summary><div class="form">' +
        field("descripcion", "Descripción", '<textarea class="input" id="descripcion" maxlength="400" placeholder="Qué trabajos hacés, urgencias, herramientas…"></textarea>') +
        "</div></details>";
    }
    f += '<button class="btn-pub" type="submit">Publicar</button></form></main>';
    return f;
  }

  function showErr(id, msg) {
    var e = $("e-" + id);
    if (!e) return;
    e.textContent = msg; e.hidden = false;
    var el = $(id);
    if (el) el.setAttribute("aria-invalid", "true");
  }
  function clearErr(id) {
    var e = $("e-" + id);
    if (e) { e.hidden = true; e.textContent = ""; }
    var el = $(id);
    if (el) el.removeAttribute("aria-invalid");
  }

  function readImage(file) {
    return new Promise(function (resolve) {
      var fr = new FileReader();
      fr.onerror = function () { resolve(null); };
      fr.onload = function () {
        var im = new Image();
        im.onerror = function () { resolve(null); };
        im.onload = function () {
          var max = 600, s = Math.min(1, max / Math.max(im.width, im.height));
          var c = document.createElement("canvas");
          c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
          c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
          resolve(c.toDataURL("image/jpeg", 0.6));
        };
        im.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  function bindForm(tipo) {
    var esProd = tipo === "producto";
    draft = { fotos: [] };
    renderPhotos();

    $("photos").addEventListener("click", function (e) {
      var q = e.target.closest("[data-quitar]");
      if (q) { draft.fotos.splice(Number(q.getAttribute("data-quitar")), 1); renderPhotos(); return; }
      if (e.target.closest("#add-photo")) $("file").click();
    });
    $("file").addEventListener("change", function () {
      var files = Array.prototype.slice.call($("file").files, 0, MAX_FOTOS - draft.fotos.length);
      $("file").value = "";
      Promise.all(files.map(readImage)).then(function (res) {
        var ok = res.filter(Boolean);
        if (ok.length < files.length) toast("Una de las fotos no se pudo leer.");
        draft.fotos = draft.fotos.concat(ok).slice(0, MAX_FOTOS);
        if (ok.length) clearErr("fotos");
        renderPhotos();
      });
    });

    ["precio", "tarifa"].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.addEventListener("input", function () {
        var d = el.value.replace(/\D/g, "").slice(0, 9);
        el.value = d ? Number(d).toLocaleString("es-AR") : "";
        clearErr(id);
      });
    });
    ["titulo", "nombre", "categoria", "zona", "rubro"].forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener("input", function () { clearErr(id); });
    });
    $("form").addEventListener("change", function (e) {
      if (e.target.name) clearErr(e.target.name);
    });

    $("form").addEventListener("submit", function (e) {
      e.preventDefault();
      var errors = [];
      function bad(id, msg) { errors.push(id); showErr(id, msg); }
      function ok(id) { clearErr(id); }
      function val(id) { return $(id).value.trim(); }
      function radio(name) { var r = document.querySelector('input[name="' + name + '"]:checked'); return r ? r.value : ""; }
      function checks(name) { return Array.prototype.map.call(document.querySelectorAll('input[name="' + name + '"]:checked'), function (c) { return c.value; }); }

      var pub = { id: "u" + Date.now(), tipo: tipo, estadoPub: "activa", fotos: draft.fotos.slice(), descripcion: val("descripcion"), creada: Date.now(), fundador: false, uid: Auth.current().id, vendedor: Auth.current().perfil.nombre };

      if (esProd) {
        if (!draft.fotos.length) bad("fotos", "Agregá al menos una foto."); else ok("fotos");
        if (val("titulo").length < 3) bad("titulo", "Escribí qué vendés."); else { ok("titulo"); pub.titulo = val("titulo"); }
        var precio = Number(val("precio").replace(/\D/g, ""));
        if (!precio) bad("precio", "Poné el precio en pesos."); else { ok("precio"); pub.precio = precio; }
        if (!radio("estado")) bad("estado", "Elegí si es nuevo o usado."); else { ok("estado"); pub.estado = radio("estado"); }
        if (!val("categoria")) bad("categoria", "Elegí una categoría."); else { ok("categoria"); pub.categoria = val("categoria"); }
        if (!val("zona")) bad("zona", "Elegí tu barrio o zona."); else { ok("zona"); pub.zona = val("zona"); }
        pub.entrega = checks("entrega");
      } else {
        pub.nombre = Auth.current().perfil.nombre;
        if (!val("rubro")) bad("rubro", "Elegí tu rubro."); else { ok("rubro"); pub.rubro = val("rubro"); }
        var zs = checks("zonas");
        if (!zs.length) bad("zonas", "Elegí al menos una zona."); else { ok("zonas"); pub.zonas = zs; }
        var disp = radio("disp");
        pub.disponible = disp === "hoy" ? "Disponible hoy" : disp === "manana" ? "Disponible mañana" : "A consultar";
        pub.hoy = disp === "hoy";
        var t = Number(val("tarifa").replace(/\D/g, ""));
        pub.tarifa = t ? "Desde " + ars(t) : "A convenir";
      }

      if (errors.length) {
        var first = errors[0];
        var target = $(first) || document.querySelector('[name="' + first + '"]') || $("photos");
        if (target && target.scrollIntoView) target.scrollIntoView({ block: "center" });
        if (target && target.focus && first !== "fotos") target.focus();
        return;
      }

      var btn = document.querySelector("#form .btn-pub");
      btn.disabled = true; btn.textContent = "Publicando…";
      DB.crear(pub).then(function (saved) {
        lastCreated = saved;
        draft = { fotos: [] };
        location.hash = "#/publicado/" + saved.id;
      }).catch(function (err) {
        toast(Auth.errorMessage(err) || "No pudimos publicar. Intentá de nuevo.");
        btn.disabled = false; btn.textContent = "Publicar";
      });
    });
  }

  // ---------- detalle de una publicación ----------
  function buscarLocal(id) {
    var todas = listaCache.concat(DB.real() ? [] : D.productos.concat(D.servicios));
    return todas.filter(function (p) { return String(p.id) === id; })[0] || null;
  }
  function hace(t) {
    if (!t) return "";
    var m = Math.floor((Date.now() - t) / 60000);
    if (m < 1) return "Publicado recién";
    if (m < 60) return "Publicado hace " + m + (m === 1 ? " minuto" : " minutos");
    var h = Math.floor(m / 60);
    if (h < 24) return "Publicado hace " + h + (h === 1 ? " hora" : " horas");
    var d = Math.floor(h / 24);
    if (d < 30) return "Publicado hace " + d + (d === 1 ? " día" : " días");
    var mes = Math.floor(d / 30);
    return "Publicado hace " + mes + (mes === 1 ? " mes" : " meses");
  }
  function fila(k, v) { return v ? '<div class="spec"><span>' + esc(k) + "</span><strong>" + esc(v) + "</strong></div>" : ""; }
  function chip(t) { return t ? '<span class="tag">' + esc(t) + "</span>" : ""; }

  function verHtml(p) {
    var esProd = p.tipo === "producto";
    var u = Auth.current();
    var suya = !!(u && p.uid && p.uid === u.id);
    var fotos = p.fotos && p.fotos.length ? p.fotos : [];
    var galeria = fotos.length
      ? '<div class="gal" id="gal">' + fotos.map(function (f) { return '<img src="' + esc(f) + '" alt="">'; }).join("") + "</div>" +
        (fotos.length > 1 ? '<div class="gal-count" id="gal-count">1 / ' + fotos.length + "</div>" : "")
      : '<div class="gal-empty">' + I.img(56) + "</div>";
    var cerrada = p.estadoPub && p.estadoPub !== "activa";
    var vend = (esProd ? p.vendedor : p.nombre) || p.vendedor || p.nombre || "Vecino/a de Corrientes";
    var puedeContactar = !suya && !cerrada;
    var accion = suya ? '<a class="btn-pub bar-btn" href="#/mis-publicaciones">Es tu publicación · Administrar</a>'
      : cerrada ? '<span class="btn-pub bar-btn off">' + (p.estadoPub === "vendida" ? "Ya no está disponible" : "Publicación pausada") + "</span>"
      : (esProd ? '<button class="btn-outline bar-btn bar-half" id="ofertar" type="button">Hacer oferta</button>' : "") +
        '<button class="btn-pub bar-btn' + (esProd ? " bar-half" : "") + '" id="contactar" type="button">' + (esProd ? "Consultar" : "Pedir presupuesto") + "</button>";
    var specs = esProd
      ? fila("Estado", p.estado) + fila("Categoría", p.categoria) + fila("Zona", p.zona) + fila("Retiro o entrega", (p.entrega || []).join(", "))
      : fila("Rubro", p.rubro) + fila("Zonas", (p.zonas || []).join(", ")) + fila("Disponibilidad", p.disponible) + fila("Tarifa", p.tarifa);
    return '<main class="screen detail">' + top(esProd ? "Producto" : "Servicio", esProd ? "#/productos" : "#/servicios") +
      '<div class="gal-wrap">' + galeria + heart(p.id) + "</div>" +
      '<div class="d-head"><h2 class="d-title">' + esc(esProd ? p.titulo : p.rubro) + "</h2>" +
      '<div class="d-sub">' + esc(esProd ? [p.estado, p.categoria].filter(Boolean).join(" · ") : (p.disponible || "")) + "</div>" +
      '<div class="d-price">' + esc(esProd ? ars(p.precio) : (p.tarifa || "")) + "</div></div>" +
      '<div class="seller-card"><div class="avatar">' + esc(vend.charAt(0).toUpperCase()) + "</div>" +
      '<div class="seller-info"><strong>' + esc(vend) + "</strong>" + (p.fundador ? BADGE : '<span class="seller-zona">' + esc(esProd ? p.zona : (p.zonas || [])[0] || "") + "</span>") + "</div>" +
      (puedeContactar ? '<button class="chat-mini" id="contactar2" type="button">Chat</button>' : "") + "</div>" +
      '<div class="tags">' + (esProd ? chip(p.zona) + chip(p.categoria) + chip(p.estado) : (p.zonas || []).map(chip).join("")) + "</div>" +
      '<section class="info-card">' +
      (p.descripcion ? "<h3>Descripción</h3><p class=\"d-desc\">" + esc(p.descripcion) + "</p><hr>" : "") +
      "<h3>Características</h3>" + specs +
      '<div class="info-foot">' + esc(hace(p.creada)) + "</div></section>" +
      '<div class="links-share">' +
      (suya ? "" : '<a class="share" href="#/reportar/' + encodeURIComponent(p.id) + '">Reportar esta publicación</a>') +
      '<a class="share" href="https://wa.me/?text=' + encodeURIComponent((esProd ? p.titulo : p.rubro + " en Corrientes") + " en Al Toque Corrientes: " + location.origin + location.pathname + "#/ver/" + encodeURIComponent(p.id)) + '" target="_blank" rel="noopener">Compartir por WhatsApp</a></div>' +
      '<div class="bar">' + accion + "</div></main>";
  }
  var chatPrefill = "";
  function bindVer(p) {
    var g = $("gal"), c = $("gal-count");
    if (g && c) g.addEventListener("scroll", function () {
      var n = Math.round(g.scrollLeft / g.clientWidth) + 1;
      c.textContent = n + " / " + g.children.length;
    });
    function ir(prefill) {
      if (!gate(location.hash)) return;
      chatPrefill = prefill || "";
      location.hash = "#/chat/" + encodeURIComponent(Chat.idDe(p.id, Auth.current().id));
    }
    ["contactar", "contactar2"].forEach(function (id) { var b = $(id); if (b) b.addEventListener("click", function () { ir(""); }); });
    var o = $("ofertar");
    if (o) o.addEventListener("click", function () { ir("Hola, te ofrezco $ "); });
  }
  function viewVer(id) {
    var my = routeId;
    function pintar(p) {
      if (my !== routeId) return;
      if (!p) {
        app.innerHTML = '<main class="screen list">' + top("Publicación", "#/") +
          '<p class="empty">No encontramos esta publicación. Puede que ya no esté.</p><a class="btn-outline" href="#/productos">Ver productos</a></main>';
        return;
      }
      Fav.cargar().catch(function () {}).then(function () {
        if (my !== routeId) return;
        app.innerHTML = verHtml(p); bindVer(p);
      });
    }
    var p = buscarLocal(id);
    if (p) return pintar(p);
    app.innerHTML = '<main class="screen list">' + top("Publicación", "#/") + loader() + '</main>';
    DB.obtener(id).then(pintar).catch(function (e) {
      if (my !== routeId) return;
      app.innerHTML = '<main class="screen list">' + top("Publicación", "#/") + '<p class="empty">' + esc(Auth.errorMessage(e) || "No pudimos cargarla.") + "</p></main>";
    });
  }

  // ---------- mensajes ----------
  var unsubChat = null;
  function avisoMensajes() {
    var u = Auth.current(), dot = $("msg-dot");
    if (!u || !dot) return;
    Chat.sinLeer(u.id).then(function (n) { var d = $("msg-dot"); if (d) d.hidden = !n; }).catch(function () {});
  }
  function hora(t) {
    var d = new Date(t), hoy = new Date();
    var hm = ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
    return d.toDateString() === hoy.toDateString() ? hm : d.getDate() + "/" + (d.getMonth() + 1) + " " + hm;
  }
  function otroDe(c, yo) {
    return yo === c.compradorUid ? { uid: c.vendedorUid, nombre: c.vendedorNombre } : { uid: c.compradorUid, nombre: c.compradorNombre };
  }

  function cargarMensajes() {
    var my = routeId, u = Auth.current();
    app.innerHTML = '<main class="screen list">' + top("Mensajes", "#/") + loader() + '</main>';
    Chat.misChats(u.id).then(function (lista) {
      if (my !== routeId) return;
      var h = '<main class="screen list">' + top("Mensajes", "#/");
      if (!lista.length) {
        h += '<p class="empty">Todavía no tenés conversaciones. Cuando consultes por una publicación o alguien te escriba, va a aparecer acá.</p>' +
          '<a class="btn-outline" href="#/productos">Ver productos</a>';
      } else {
        h += '<div class="stack">' + lista.map(function (c) {
          var o = otroDe(c, u.id), nuevo = c.noLeidoPor === u.id;
          return '<a class="conv' + (nuevo ? " new" : "") + '" href="#/chat/' + encodeURIComponent(c.id) + '">' +
            '<div class="avatar">' + esc((o.nombre || "?").charAt(0).toUpperCase()) + "</div>" +
            '<div class="conv-info"><strong>' + esc(o.nombre || "Vecino/a") + "</strong>" +
            '<span class="conv-pub">' + esc(c.pubTitulo || "") + "</span>" +
            '<span class="conv-last">' + (c.ultimoDe === u.id ? "Vos: " : "") + esc(c.ultimoMensaje || "") + "</span></div>" +
            '<div class="conv-meta"><span>' + (c.ultimoAt ? hora(c.ultimoAt) : "") + "</span>" + (nuevo ? '<i class="dot"></i>' : "") + "</div></a>";
        }).join("") + "</div>";
      }
      app.innerHTML = h + "</main>";
    }).catch(function (e) {
      if (my !== routeId) return;
      app.innerHTML = '<main class="screen list">' + top("Mensajes", "#/") + '<p class="empty">' + esc(Auth.errorMessage(e) || "No pudimos cargar tus mensajes.") + "</p></main>";
    });
  }

  function viewChat(id) {
    var my = routeId, u = Auth.current();
    var corte = id.indexOf("_");
    var pubId = id.slice(0, corte), compradorUid = id.slice(corte + 1);
    function error(msg) {
      app.innerHTML = '<main class="screen list">' + top("Mensajes", "#/mensajes") + '<p class="empty">' + esc(msg) + "</p></main>";
    }
    app.innerHTML = '<main class="screen list">' + top("Mensajes", "#/mensajes") + loader() + '</main>';
    Mod.cargar().catch(function () {}).then(function () { return Chat.obtener(id); }).then(function (chat) {
      if (my !== routeId) return;
      if (chat) return chat;
      // Todavía no existe: solo puede abrirlo quien consulta, a partir de la publicación.
      if (u.id !== compradorUid) return null;
      return DB.obtener(pubId).then(function (p) {
        if (!p || !p.uid || p.uid === u.id) return null;
        var esProd = p.tipo === "producto";
        return {
          id: id, nuevo: true, pubId: p.id, pubTipo: p.tipo,
          pubTitulo: esProd ? p.titulo : p.rubro, pubDetalle: esProd ? ars(p.precio) : p.tarifa,
          compradorUid: u.id, compradorNombre: u.perfil.nombre,
          vendedorUid: p.uid, vendedorNombre: (esProd ? p.vendedor : p.nombre) || p.vendedor || p.nombre || "Vecino/a"
        };
      });
    }).then(function (chat) {
      if (my !== routeId) return;
      if (!chat || (chat.participantes && chat.participantes.indexOf(u.id) < 0)) return error("No encontramos esta conversación.");
      pintarChat(chat);
    }).catch(function (e) { if (my === routeId) error(Auth.errorMessage(e) || "No pudimos abrir el chat."); });

    function pintarChat(chat) {
      var o = otroDe(chat, u.id), esProd = chat.pubTipo === "producto";
      app.innerHTML = '<main class="screen chat">' + top(esc(o.nombre || "Vecino/a"), chat.nuevo ? "#/ver/" + encodeURIComponent(chat.pubId) : "#/mensajes") +
        '<a class="pubstrip" href="#/ver/' + encodeURIComponent(chat.pubId) + '"><strong>' + esc(chat.pubTitulo || "") + "</strong><span>" + esc(chat.pubDetalle || "") + "</span></a>" +
        '<div class="chat-tools"><a href="#/reportar/' + encodeURIComponent(chat.pubId) + "/" + encodeURIComponent(o.uid) + '">Reportar</a>' +
        '<button type="button" id="bloquear">' + (Mod.hay(o.uid) ? "Desbloquear" : "Bloquear") + "</button></div>" +
        '<div class="msgs" id="msgs" aria-live="polite"></div>' +
        '<form class="composer" id="composer"><input id="texto" type="text" maxlength="1000" autocomplete="off" aria-label="Mensaje" placeholder="Escribí un mensaje">' +
        '<button class="send" type="submit">Enviar</button></form></main>';
      var texto = $("texto"), box = $("msgs"), enviando = false, vistos = -1, armado = false;
      function estadoBloqueo() {
        var b = Mod.hay(o.uid);
        $("bloquear").textContent = b ? "Desbloquear" : "Bloquear";
        $("bloquear").classList.remove("armed");
        armado = false;
        texto.disabled = b; document.querySelector("#composer .send").disabled = b;
        texto.placeholder = b ? "Bloqueaste a esta persona" : "Escribí un mensaje";
      }
      estadoBloqueo();
      $("bloquear").addEventListener("click", function () {
        var btn = this;
        if (Mod.hay(o.uid)) {
          Mod.desbloquear(o.uid).then(function () { estadoBloqueo(); toast("Persona desbloqueada."); })
            .catch(function (err) { toast(Auth.errorMessage(err) || "No pudimos desbloquear."); });
          return;
        }
        if (!armado) { armado = true; btn.textContent = "Tocá otra vez para bloquear"; btn.classList.add("armed"); return; }
        Mod.bloquear(o.uid, o.nombre).then(function () { estadoBloqueo(); toast("Bloqueaste a " + (o.nombre || "esta persona") + "."); })
          .catch(function (err) { estadoBloqueo(); toast(Auth.errorMessage(err) || "No pudimos bloquear."); });
      });
      if (chat.nuevo) {
        texto.value = esProd ? "¿Sigue disponible?" : "Hola, ¿podés pasarme un presupuesto?";
        box.innerHTML = '<p class="chat-hint">Mandá el mensaje para empezar la conversación con ' + esc(o.nombre || "el vendedor") + ".</p>";
        texto.focus(); texto.select();
      }
      if (chatPrefill) {
        texto.value = chatPrefill; chatPrefill = "";
        texto.focus(); texto.setSelectionRange(texto.value.length, texto.value.length);
      }
      function pintar(lista) {
        if (my !== routeId || !$("msgs")) return;
        if (!lista.length && chat.nuevo) return;
        var pegado = box.scrollHeight - box.scrollTop - box.clientHeight < 80 || vistos < 0;
        box.innerHTML = lista.map(function (m) {
          return '<div class="bubble ' + (m.de === u.id ? "mine" : "theirs") + '"><span>' + esc(m.texto) + "</span><time>" + hora(m.creado) + "</time></div>";
        }).join("");
        if (lista.length !== vistos) {
          var ultimo = lista[lista.length - 1];
          if (ultimo && ultimo.de !== u.id) Chat.marcarLeido(chat.id, u.id).catch(function () {});
          vistos = lista.length;
          window.scrollTo(0, document.body.scrollHeight);
        }
      }
      function escuchar() {
        if (unsubChat) return;
        unsubChat = Chat.escuchar(chat.id, pintar, function (e) { toast(Auth.errorMessage(e) || "Se cortó la conexión del chat."); });
      }
      if (!chat.nuevo) escuchar();
      $("composer").addEventListener("submit", function (e) {
        e.preventDefault();
        var t = texto.value.trim();
        if (!t || enviando) return;
        enviando = true;
        if (Mod.hay(o.uid)) return;
        Chat.enviar(chat, t, u.id).then(function () {
          texto.value = ""; enviando = false;
          if (chat.nuevo) { chat.nuevo = false; escuchar(); }
          texto.focus();
        }).catch(function (err) {
          enviando = false;
          toast(err && err.code === "permission-denied" ? "No se pudo enviar. Puede que esta persona no reciba mensajes tuyos." : (Auth.errorMessage(err) || "No se pudo enviar. Intentá de nuevo."));
        });
      });
    }
  }

  // ---------- favoritos ----------
  function viewFavoritos() {
    var my = routeId;
    app.innerHTML = '<main class="screen list">' + top("Favoritos", "#/") + loader() + "</main>";
    Promise.all([Fav.cargar(), Mod.cargar().catch(function () {})]).then(function () {
      var ids = Fav.ids().slice(0, 40);
      return Promise.all(ids.map(function (id) { return buscarLocal(id) || DB.obtener(id).catch(function () { return null; }); }));
    }).then(function (pubs) {
      if (my !== routeId) return;
      pubs = pubs.filter(function (p) { return p && (!p.estadoPub || p.estadoPub === "activa") && !Mod.hay(p.uid); });
      var prods = pubs.filter(function (p) { return p.tipo === "producto"; }), servs = pubs.filter(function (p) { return p.tipo === "servicio"; });
      var h = '<main class="screen list">' + top("Favoritos", "#/");
      if (!pubs.length) h += '<p class="empty">Todavía no guardaste nada. Tocá el corazón de una publicación para encontrarla acá.</p><a class="btn-outline" href="#/productos">Ver productos</a>';
      if (prods.length) h += '<div class="grid">' + prods.map(cardProducto).join("") + "</div>";
      if (servs.length) h += '<div class="stack">' + servs.map(cardServicio).join("") + "</div>";
      app.innerHTML = h + "</main>";
      function abrir(e) { var c = e.target.closest("[data-ver]"); if (c) location.hash = "#/ver/" + encodeURIComponent(c.getAttribute("data-ver")); }
      app.querySelector("main").addEventListener("click", abrir);
      app.querySelector("main").addEventListener("keydown", function (e) { if (e.key === "Enter") abrir(e); });
    }).catch(function (e) {
      if (my === routeId) app.innerHTML = '<main class="screen list">' + top("Favoritos", "#/") + '<p class="empty">' + esc(Auth.errorMessage(e) || "No pudimos cargar tus favoritos.") + "</p></main>";
    });
  }

  // ---------- menú de abajo ----------
  var TAB_ICON = {
    inicio: '<path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z"/>',
    fav: '<path d="M12 20.500s-7.500-4.600-9.200-9.400C1.700 7.800 3.600 5 6.600 5c2 0 3.500 1.200 4.400 2.600h2C13.900 6.200 15.400 5 17.400 5c3 0 4.900 2.800 3.800 6.100C19.500 15.900 12 20.500 12 20.500z"/>',
    mas: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    msg: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M4 8l8 6 8-6"/>',
    tu: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.400 3.600-7 8-7s8 2.600 8 7"/>'
  };
  var TABS = [
    ["inicio", "Inicio", "#/", ["", "productos", "servicios"]],
    ["fav", "Favoritos", "#/favoritos", ["favoritos"]],
    ["mas", "Publicar", "#/publicar", ["publicar"]],
    ["msg", "Mensajes", "#/mensajes", ["mensajes"]],
    ["tu", "Perfil", "#/perfil", ["perfil", "mis-publicaciones", "bloqueados"]]
  ];
  var CON_MENU = ["", "productos", "servicios", "favoritos", "mensajes", "perfil", "mis-publicaciones", "publicar"];
  function menuAbajo(r, sub) {
    var nav = $("tabs");
    var ver = CON_MENU.indexOf(r) > -1 && !(r === "publicar" && sub);
    nav.hidden = !ver;
    document.body.classList.toggle("has-tabs", ver);
    if (!ver) return;
    nav.innerHTML = TABS.map(function (t) {
      var on = t[3].indexOf(r) > -1;
      return '<a href="' + t[2] + '"' + (on ? ' class="on" aria-current="page"' : "") + '><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + TAB_ICON[t[0]] + "</svg><span>" + t[1] + "</span>" +
        (t[0] === "msg" ? '<i class="dot" id="tab-dot" hidden></i>' : "") + "</a>";
    }).join("");
    var u = Auth.current();
    if (u) Chat.sinLeer(u.id).then(function (n) { var d = $("tab-dot"); if (d) d.hidden = !n; }).catch(function () {});
  }

  // ---------- reportar y bloquear ----------
  var MOTIVOS_PUB = ["Parece una estafa", "Producto o servicio prohibido", "Contenido ofensivo o inapropiado", "Información falsa o engañosa", "Es spam", "Otro motivo"];
  var MOTIVOS_USER = ["Me insulta o me acosa", "Parece una estafa", "Es spam", "Se hace pasar por otra persona", "Otro motivo"];

  function viewReportar(pubId, otroUid) {
    var my = routeId, u = Auth.current();
    var aPersona = !!otroUid;
    var volver = aPersona ? "#/mensajes" : "#/ver/" + encodeURIComponent(pubId);
    app.innerHTML = '<main class="screen list">' + top("Reportar", volver) + loader() + "</main>";
    DB.obtener(pubId).then(function (p) {
      if (my !== routeId) return;
      var reportado = otroUid || (p && p.uid) || "";
      if (!reportado || reportado === u.id) {
        app.innerHTML = '<main class="screen list">' + top("Reportar", volver) + '<p class="empty">No se puede reportar esto.</p></main>';
        return;
      }
      var motivos = (aPersona ? MOTIVOS_USER : MOTIVOS_PUB).map(function (m) { return [m, m]; });
      app.innerHTML = '<main class="screen list">' + top("Reportar", volver) +
        '<p class="lead">' + (aPersona ? "Contanos qué pasó con esta persona." : "¿Qué problema tiene esta publicación?") + " Lo revisamos y no le avisamos a quien reportás.</p>" +
        '<form class="form" id="rep-form" novalidate>' +
        fieldGroup("motivo", "Motivo", chipsRadio("motivo", motivos, "")) +
        field("detalle", "Más detalles (opcional)", '<textarea class="input" id="detalle" maxlength="400" placeholder="Contanos qué pasó"></textarea>') +
        '<button class="btn-pub" type="submit">Enviar reporte</button></form></main>';
      $("rep-form").addEventListener("change", function () { clearErr("motivo"); });
      $("rep-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var r = document.querySelector('input[name="motivo"]:checked');
        if (!r) { showErr("motivo", "Elegí un motivo."); return; }
        var btn = document.querySelector("#rep-form .btn-pub");
        btn.disabled = true; btn.textContent = "Enviando…";
        Mod.reportar({ tipo: aPersona ? "usuario" : "publicacion", pubId: pubId, reportadoUid: reportado, motivo: r.value, detalle: $("detalle").value.trim() }).then(function () {
          if (my !== routeId) return;
          app.innerHTML = '<main class="screen done"><div class="tick">' + I.tick + "</div><h1>Gracias por avisar</h1>" +
            '<p class="lead">Vamos a revisar el reporte.</p>' +
            (Mod.hay(reportado) ? "" : '<button class="btn-outline" id="bloq-ahora" type="button">Bloquear a esta persona</button>') +
            '<a class="btn-pub" style="display:flex;align-items:center;justify-content:center" href="#/">Volver al inicio</a></main>';
          var bb = $("bloq-ahora");
          if (bb) bb.addEventListener("click", function () {
            bb.disabled = true;
            Mod.bloquear(reportado, (p && (p.vendedor || p.nombre)) || "").then(function () { bb.textContent = "Persona bloqueada"; })
              .catch(function (err) { bb.disabled = false; toast(Auth.errorMessage(err) || "No pudimos bloquearla."); });
          });
        }).catch(function (err) {
          btn.disabled = false; btn.textContent = "Enviar reporte";
          toast(Auth.errorMessage(err) || "No pudimos enviar el reporte. Intentá de nuevo.");
        });
      });
    }).catch(function (e) {
      if (my === routeId) app.innerHTML = '<main class="screen list">' + top("Reportar", volver) + '<p class="empty">' + esc(Auth.errorMessage(e) || "No pudimos cargar.") + "</p></main>";
    });
  }

  function viewBloqueados() {
    var my = routeId;
    app.innerHTML = '<main class="screen list">' + top("Personas bloqueadas", "#/perfil") + loader() + "</main>";
    Mod.cargar().then(function () {
      if (my !== routeId) return;
      var l = Mod.lista();
      app.innerHTML = '<main class="screen list">' + top("Personas bloqueadas", "#/perfil") +
        (l.length ? '<p class="lead">No ves sus publicaciones y no te pueden escribir.</p><div class="stack">' + l.map(function (b) {
          return '<div class="conv"><div class="avatar">' + esc((b.nombre || "?").charAt(0).toUpperCase()) + '</div><div class="conv-info"><strong>' + esc(b.nombre || "Vecino/a") + '</strong></div>' +
            '<button class="btn-small" type="button" data-desb="' + esc(b.uid) + '">Desbloquear</button></div>';
        }).join("") + "</div>" : '<p class="empty">No bloqueaste a nadie.</p>') + "</main>";
      app.querySelector("main").addEventListener("click", function (e) {
        var b = e.target.closest("[data-desb]");
        if (!b) return;
        b.disabled = true;
        Mod.desbloquear(b.getAttribute("data-desb")).then(function () { listaCache = listaCache.slice(); viewBloqueados(); })
          .catch(function (err) { b.disabled = false; toast(Auth.errorMessage(err) || "No pudimos desbloquear."); });
      });
    }).catch(function (e) {
      if (my === routeId) app.innerHTML = '<main class="screen list">' + top("Personas bloqueadas", "#/perfil") + '<p class="empty">' + esc(Auth.errorMessage(e) || "No pudimos cargar.") + "</p></main>";
    });
  }

  // ---------- publicado ----------
  function viewPublicado(id) {
    var p = lastCreated && lastCreated.id === id ? lastCreated : null;
    var esProd = !p || p.tipo === "producto";
    var donde = esProd ? "#/productos" : "#/servicios";
    var nombre = esProd ? "Productos" : "Servicios";
    return '<main class="screen done">' +
      '<div class="tick">' + I.tick + "</div>" +
      "<h1>¡Listo! Tu publicación ya está en Al Toque</h1>" +
      (p ? '<p class="lead">' + esc(p.tipo === "producto" ? p.titulo : p.rubro) + "</p>" : "") +
      '<a class="btn-pub" style="display:flex;align-items:center;justify-content:center" href="' + donde + '">Verla en ' + nombre + "</a>" +
      '<a class="btn-outline" href="#/publicar">Publicar otra</a>' +
      '<a class="link-small" href="#/mis-publicaciones">Mis publicaciones</a>' +
      (DB.real() ? "" : '<p class="note">Prueba: por ahora se guarda solo en este navegador.</p>') + "</main>";
  }

  // ---------- mis publicaciones ----------
  var miasLista = [];
  function viewMias(lista) {
    var h = '<main class="screen list">' + top("Mis publicaciones", "#/");
    if (!lista.length) {
      h += '<p class="empty">Todavía no publicaste nada.</p><a class="btn-pub" style="display:flex;align-items:center;justify-content:center" href="#/publicar">Publicar gratis</a>';
    } else {
      h += '<div class="stack">' + lista.map(function (p) {
        var esProd = p.tipo === "producto";
        var titulo = esProd ? p.titulo : p.rubro;
        var sub = esProd ? ars(p.precio) + " · " + p.zona : p.zonas.join(", ");
        var pill = p.estadoPub === "activa" ? '<span class="pill on">Activa</span>' :
          p.estadoPub === "pausada" ? '<span class="pill">Pausada</span>' :
          '<span class="pill">' + (esProd ? "Vendido" : "No disponible") + "</span>";
        var cerrada = p.estadoPub === "vendida";
        return '<article class="mine"><div class="mine-head"><div class="svc-photo">' + photoInner(p, 28) + "</div>" +
          '<div class="mine-info"><strong>' + esc(titulo) + "</strong><span>" + esc(sub) + "</span>" + pill + "</div></div>" +
          '<div class="mine-actions">' +
          (cerrada ? '<button type="button" data-act="activar" data-id="' + esc(p.id) + '">Volver a publicar</button>' :
            '<button type="button" data-act="' + (p.estadoPub === "activa" ? "pausar" : "activar") + '" data-id="' + esc(p.id) + '">' + (p.estadoPub === "activa" ? "Pausar" : "Reactivar") + "</button>" +
            '<button type="button" data-act="cerrar" data-id="' + esc(p.id) + '">' + (esProd ? "Marcar vendido" : "No disponible") + "</button>") +
          '<button type="button" class="danger" data-act="borrar" data-id="' + esc(p.id) + '">Borrar</button></div></article>';
      }).join("") + "</div>";
    }
    return h + "</main>";
  }
  function cargarMias() {
    var my = routeId, u = Auth.current();
    app.innerHTML = '<main class="screen list">' + top("Mis publicaciones", "#/") + loader() + '</main>';
    DB.mias(u.id).then(function (lista) {
      if (my !== routeId) return;
      miasLista = lista;
      app.innerHTML = viewMias(lista); bindMias();
    }).catch(function (e) {
      if (my !== routeId) return;
      app.innerHTML = '<main class="screen list">' + top("Mis publicaciones", "#/") +
        '<p class="empty">' + esc(Auth.errorMessage(e) || "No pudimos cargar tus publicaciones.") + "</p></main>";
    });
  }
  function bindMias() {
    var armed = null;
    app.querySelector("main").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-act]");
      if (!b) return;
      var id = b.getAttribute("data-id"), act = b.getAttribute("data-act");
      var p = miasLista.filter(function (x) { return x.id === id; })[0];
      if (!p) return;
      var op;
      if (act === "borrar") {
        if (armed !== id) {
          armed = id; b.textContent = "Tocá otra vez para borrar"; b.classList.add("armed");
          return;
        }
        op = DB.borrar(id);
      } else {
        armed = null;
        op = DB.cambiarEstado(id, act === "pausar" ? "pausada" : act === "cerrar" ? "vendida" : "activa");
      }
      b.disabled = true;
      op.then(cargarMias).catch(function (err) {
        toast(Auth.errorMessage(err) || "No pudimos hacer el cambio. Intentá de nuevo.");
        b.disabled = false;
      });
    });
  }

  // ---------- ingresar ----------
  function viewIngresar() {
    return '<main class="screen list">' + top("Ingresar", "#/") +
      '<p class="lead">Para publicar y chatear necesitás una cuenta. Es gratis y toma un minuto.</p>' +
      '<button class="btn-google" id="btn-google" type="button"><span class="g" aria-hidden="true">G</span>Continuar con Google</button>' +
      '<p class="sep">o con tu email</p>' +
      '<form class="form" id="email-form" novalidate>' +
      field("email", "Tu email", '<input class="input" id="email" type="email" inputmode="email" autocomplete="email" placeholder="nombre@email.com">') +
      '<button class="btn-pub" type="submit">Enviarme un enlace</button></form>' +
      '<p class="hint">Te mandamos un enlace al email. Lo tocás y entrás, sin contraseña.</p>' +
      (Auth.mode === "prueba" ? '<p class="note">Modo prueba: no se conecta con Google ni envía emails de verdad. Para el ingreso real, abrí la página desde http://localhost (ver guía).</p>' : "") +
      "</main>";
  }
  function bindIngresar() {
    var g = $("btn-google");
    g.addEventListener("click", function () {
      g.disabled = true;
      Auth.signInGoogle().then(afterLogin).catch(function (e) {
        var m = Auth.errorMessage(e);
        if (m) toast(m);
      }).then(function () { g.disabled = false; });
    });
    $("email").addEventListener("input", function () { clearErr("email"); });
    $("email-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var v = $("email").value.trim();
      if (!EMAIL_RE.test(v)) { showErr("email", "Revisá el email: parece que falta algo."); $("email").focus(); return; }
      var btn = document.querySelector("#email-form .btn-pub");
      btn.disabled = true; btn.textContent = "Enviando…";
      Auth.sendEmailLink(v).then(function () {
        location.hash = "#/revisa-tu-email";
      }).catch(function (err) {
        var m = Auth.errorMessage(err);
        if (m) showErr("email", m);
        btn.disabled = false; btn.textContent = "Enviarme un enlace";
      });
    });
  }

  function viewRevisa() {
    var mail = Auth.pendingEmail();
    if (!mail) return viewIngresar();
    return '<main class="screen done">' +
      '<div class="tick">' + I.mail + "</div>" +
      "<h1>Revisá tu email</h1>" +
      '<p class="lead">Te mandamos un enlace a <strong>' + esc(mail) + "</strong>. Tocalo desde este mismo dispositivo para entrar.</p>" +
      (Auth.mode === "prueba" ? '<button class="btn-pub" id="sim-link" type="button">Probar: ya toqué el enlace</button>' : "") +
      '<a class="link-small" href="#/ingresar">Usar otro email</a>' +
      (Auth.mode === "prueba"
        ? '<p class="note">Este botón es solo de prueba. En la versión real, entrás tocando el enlace que llega al email.</p>'
        : '<p class="note">Si no lo ves, mirá en spam. Si abrís el enlace en otro dispositivo, te pedimos de nuevo el email.</p>') +
      "</main>";
  }
  function bindRevisa() {
    var b = $("sim-link");
    if (b) b.addEventListener("click", function () { Auth.completeEmailLink().then(function (ok) { if (ok) afterLogin(); }); });
  }

  // ---------- confirmar email (enlace abierto en otro dispositivo) ----------
  function viewConfirmar() {
    return '<main class="screen list">' + top("Confirmá tu email", "#/") +
      '<p class="lead">Abriste el enlace en un dispositivo distinto. Escribí el email al que te lo mandamos para entrar.</p>' +
      '<form class="form" id="confirm-form" novalidate>' +
      field("email", "Tu email", '<input class="input" id="email" type="email" inputmode="email" autocomplete="email" placeholder="nombre@email.com">') +
      '<button class="btn-pub" type="submit">Entrar</button></form></main>';
  }
  function bindConfirmar() {
    $("email").addEventListener("input", function () { clearErr("email"); });
    $("confirm-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var v = $("email").value.trim();
      if (!EMAIL_RE.test(v)) { showErr("email", "Revisá el email: parece que falta algo."); $("email").focus(); return; }
      Auth.finishEmailLink(v).then(afterLogin).catch(function (err) {
        var m = Auth.errorMessage(err);
        showErr("email", m || "No pudimos completar el ingreso. Pedí un enlace nuevo.");
      });
    });
  }

  // ---------- perfil ----------
  function viewPerfil(esNuevo) {
    var u = Auth.current(), p = u.perfil || { nombre: "", zona: "", tipo: "vecino" };
    return '<main class="screen list">' + top(esNuevo ? "Un último paso" : "Mi perfil", esNuevo ? "#/" : "#/") +
      (esNuevo ? '<p class="lead">Contanos quién sos. Lo ven las personas que te consulten.</p>' : '<p class="who">Ingresaste con ' + esc(u.email) + "</p>") +
      '<form class="form" id="perfil-form" novalidate>' +
      field("p-nombre", "Tu nombre", '<input class="input" id="p-nombre" maxlength="40" autocomplete="name" placeholder="Ej: Marcelo R." value="' + esc(p.nombre) + '">') +
      field("p-zona", "Tu barrio o zona", select("p-zona", "Elegí tu zona", D.zonas, p.zona, "input")) +
      fieldGroup("tipo", "Soy", chipsRadio("tipo", TIPOS, p.tipo || "vecino")) +
      '<button class="btn-pub" type="submit">' + (esNuevo ? "Guardar y seguir" : "Guardar") + "</button></form>" +
      (esNuevo ? "" : '<a class="link-small" href="#/mis-publicaciones">Mis publicaciones</a><a class="link-small" href="#/bloqueados">Personas bloqueadas</a><button class="btn-text" id="salir" type="button">Cerrar sesión</button>') +
      "</main>";
  }
  function bindPerfil(esNuevo) {
    ["p-nombre", "p-zona"].forEach(function (id) { $(id).addEventListener("input", function () { clearErr(id); }); });
    $("perfil-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var nombre = $("p-nombre").value.trim(), zona = $("p-zona").value;
      var r = document.querySelector('input[name="tipo"]:checked');
      var bad = false;
      if (nombre.length < 2) { showErr("p-nombre", "Escribí tu nombre."); bad = true; } else clearErr("p-nombre");
      if (!zona) { showErr("p-zona", "Elegí tu barrio o zona."); bad = true; } else clearErr("p-zona");
      if (bad) { (nombre.length < 2 ? $("p-nombre") : $("p-zona")).focus(); return; }
      var btn = document.querySelector("#perfil-form .btn-pub");
      btn.disabled = true;
      Auth.saveProfile({ nombre: nombre, zona: zona, tipo: r ? r.value : "vecino" }).then(function () {
        btn.disabled = false;
        if (esNuevo) location.hash = pendingRoute; else toast("Perfil guardado.");
      }).catch(function (err) {
        btn.disabled = false;
        toast(Auth.errorMessage(err) || "No pudimos guardar el perfil. Intentá de nuevo.");
      });
    });
    var salir = $("salir");
    if (salir) salir.addEventListener("click", function () {
      Auth.signOut().then(function () { pendingRoute = "#/"; location.hash = "#/"; toast("Cerraste sesión."); });
    });
  }

  // ---------- navegación ----------
  function bindList(render) {
    var q = $("q");
    q.addEventListener("input", function () { state.q = q.value; render(); });
    ["f-cat", "f-rubro", "f-zona"].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.addEventListener("change", function () {
        if (id === "f-cat") state.cat = el.value;
        if (id === "f-rubro") state.rubro = el.value;
        if (id === "f-zona") state.zona = el.value;
        render();
      });
    });
    function abrir(e) {
      var c = e.target.closest("[data-ver]");
      if (c) location.hash = "#/ver/" + encodeURIComponent(c.getAttribute("data-ver"));
    }
    $("results").addEventListener("click", abrir);
    $("results").addEventListener("keydown", function (e) { if (e.key === "Enter") abrir(e); });
  }

  function bindHome() {
    var my = routeId;
    var car = $("car"), dots = document.querySelectorAll("#dots i"), n = dots.length, cur = 0, timer = null;
    car.addEventListener("scroll", function () {
      cur = Math.round(car.scrollLeft / car.clientWidth);
      for (var k = 0; k < n; k++) dots[k].classList.toggle("on", k === cur);
    });
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      timer = setInterval(function () {
        if (!document.body.contains(car)) { clearInterval(timer); return; }
        car.scrollTo({ left: ((cur + 1) % n) * car.clientWidth, behavior: "smooth" });
      }, 5000);
      car.addEventListener("pointerdown", function () { clearInterval(timer); });
    }
    function inicioClick(e) {
      var c = e.target.closest("[data-ver]");
      if (c) location.hash = "#/ver/" + encodeURIComponent(c.getAttribute("data-ver"));
    }
    $("recientes").addEventListener("click", inicioClick);
    $("recientes").addEventListener("keydown", function (e) { if (e.key === "Enter") inicioClick(e); });
    Promise.all([DB.activas(), Mod.cargar().catch(function () {}), Fav.cargar().catch(function () {})]).then(function (r) { if (my !== routeId) return; listaCache = r[0]; pintarRecientes(); }).catch(function () {});
    pintarRecientes();
    $("home-search").addEventListener("submit", function (e) {
      e.preventDefault();
      var text = $("home-q").value.trim();
      if (!text) { $("home-q").focus(); return; }
      state.q = text;
      function ir() {
        var hayProd = allProductos().some(matchProducto);
        var hayServ = allServicios().some(matchServicio);
        location.hash = (!hayProd && hayServ) ? "#/servicios" : "#/productos";
      }
      DB.activas().then(function (l) { listaCache = l; ir(); }).catch(ir);
    });
  }

  function route() {
    var parts = (location.hash || "#/").replace(/^#\/?/, "").split("?")[0].split("/");
    var r = parts[0], sub = parts[1];
    routeId++;
    if (unsubChat) { unsubChat(); unsubChat = null; }
    if (r === "productos") {
      app.innerHTML = viewProductos(); bindList(renderProductos); cargarLista(renderProductos);
    } else if (r === "servicios") {
      app.innerHTML = viewServicios(); bindList(renderServicios); cargarLista(renderServicios);
    } else if (r === "ver" && sub) {
      viewVer(decodeURIComponent(sub));
    } else if (r === "favoritos") {
      if (!gate("#/favoritos")) return;
      viewFavoritos();
    } else if (r === "reportar" && sub) {
      if (!gate("#/reportar/" + sub + (parts[2] ? "/" + parts[2] : ""))) return;
      viewReportar(decodeURIComponent(sub), parts[2] ? decodeURIComponent(parts[2]) : "");
    } else if (r === "bloqueados") {
      if (!gate("#/bloqueados")) return;
      viewBloqueados();
    } else if (r === "mensajes") {
      if (!gate("#/mensajes")) return;
      cargarMensajes();
    } else if (r === "chat" && sub) {
      var cid = decodeURIComponent(sub);
      if (!gate("#/chat/" + sub)) return;
      viewChat(cid);
    } else if (r === "ingresar") {
      app.innerHTML = viewIngresar(); bindIngresar();
    } else if (r === "revisa-tu-email") {
      app.innerHTML = viewRevisa(); if (Auth.pendingEmail()) bindRevisa(); else bindIngresar();
    } else if (r === "confirmar-email") {
      if (!Auth.needsEmail()) { location.hash = "#/ingresar"; return; }
      app.innerHTML = viewConfirmar(); bindConfirmar();
    } else if (r === "perfil-nuevo") {
      if (!Auth.current()) { pendingRoute = "#/"; location.hash = "#/ingresar"; return; }
      app.innerHTML = viewPerfil(true); bindPerfil(true);
    } else if (r === "perfil") {
      if (!gate("#/perfil")) return;
      app.innerHTML = viewPerfil(false); bindPerfil(false);
    } else if (r === "publicar" && (sub === "producto" || sub === "servicio")) {
      if (!gate("#/publicar/" + sub)) return;
      app.innerHTML = viewForm(sub); bindForm(sub);
    } else if (r === "publicar") {
      if (!gate("#/publicar")) return;
      app.innerHTML = viewPublicar();
    } else if (r === "publicado") {
      app.innerHTML = viewPublicado(sub);
    } else if (r === "mis-publicaciones") {
      if (!gate("#/mis-publicaciones")) return;
      cargarMias();
    } else {
      pendingRoute = "#/";
      state = { q: "", cat: "", zona: "", rubro: "" };
      app.innerHTML = viewHome(); bindHome(); avisoMensajes();
    }
    window.scrollTo(0, 0);
    menuAbajo(r, sub);
    document.title = "Al Toque Corrientes";
  }

  window.addEventListener("hashchange", route);
  Auth.ready.then(function () {
    var u = Auth.current(), h = location.hash;
    function go(dest) { if (location.hash === dest) route(); else location.hash = dest; }
    if (Auth.needsEmail()) { go("#/confirmar-email"); return; }
    if (Auth.linkError) toast(Auth.errorMessage(Auth.linkError) || "No pudimos completar el ingreso con el enlace.");
    if (u && !u.perfil && (!h || h === "#/")) { pendingRoute = "#/"; go("#/perfil-nuevo"); return; }
    route();
  });
})();
