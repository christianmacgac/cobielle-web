/* COBIELLE · lógica de la página (catálogo, carrito, ficha, pulsera, lector, chat) */
(function () {
  "use strict";

  var B = window.__BRAND__ || {};
  var WA = B.whatsapp || "524793923816";
  var CATS = B.categorias || [];
  var CAT = {};
  CATS.forEach(function (c) { CAT[c.k] = c; });

  var POR_PAGINA = 24;
  var CLAVE_CARRITO = "cobielle_carrito_v1";
  var reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.documentElement.classList.add("js");

  /* ---------- Ayudantes ---------- */
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  function dinero(n) { return "$" + Number(n || 0).toLocaleString("es-MX"); }
  function safe(fn, nombre) { try { fn(); } catch (e) { console.warn("[" + nombre + "]", e); } }
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim(); }
  function estrella(cls) { return '<svg class="' + (cls || "") + '" aria-hidden="true"><use href="#i-estrella"/></svg>'; }
  function waLink(texto) { return "https://wa.me/" + WA + "?text=" + encodeURIComponent(texto); }
  function fotoMin(p) { return "assets/productos/min/" + encodeURIComponent(p.id) + ".webp"; }
  function fotoGrande(p) { return "assets/productos/" + encodeURIComponent(p.id) + ".webp"; }
  function relleno(p) { return '<div class="relleno" role="img" aria-label="Foto pendiente de ' + esc(p.codigo) + '">' + estrella() + "<span>" + esc(p.codigo) + "</span></div>"; }
  function imgMin(p, extra) {
    if (!p.foto) return relleno(p);
    return '<img src="' + fotoMin(p) + '" alt="' + esc(p.nombre) + '" loading="lazy" decoding="async" width="240" height="240"' + (extra || "") + ">";
  }

  var toastT;
  function aviso(txt) {
    var t = $("[data-toast]");
    if (!t) return;
    t.innerHTML = estrella() + "<span>" + esc(txt) + "</span>";
    t.classList.add("is-on");
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.classList.remove("is-on"); }, 2400);
  }

  /* ---------- Datos del catálogo ---------- */
  var PIEZAS = [];
  var POR_ID = {};
  var listos = [];
  function alCargar(fn) { if (PIEZAS.length) fn(); else listos.push(fn); }

  function prepararDatos(json) {
    var lista = (json && json.piezas) || [];
    lista.forEach(function (p, i) {
      var c = CAT[p.categoria] || {};
      if (!p.precio) p.precio = c.precio || 399;
      if (p.id !== p.codigo) { p.codigo = p.id; p.nombre = ""; } // códigos repetidos en el catálogo (ej. K418-2)
      if (!p.nombre) p.nombre = (c.uno ? c.uno + " " : "") + p.codigo;
      p.orden = i;
      p.buscar = norm(p.codigo + " " + p.nombre + " " + (c.nombre || "") + " " + (p.medidas || ""));
      POR_ID[p.id] = p;
    });
    PIEZAS = lista;
    listos.splice(0).forEach(function (fn) { safe(fn, "alCargar"); });
  }

  function cargarDatos() {
    var falla = function () {
      // Respaldo para cuando la página se abre directo desde la computadora (sin servidor)
      var s = document.createElement("script");
      s.src = "datos/productos-respaldo.js";
      s.onload = function () { prepararDatos(window.__PRODUCTOS__); };
      s.onerror = function () {
        var c = $("[data-conteo]");
        if (c) c.innerHTML = 'No pudimos cargar el catálogo. Escríbenos por <a href="' + waLink("Hola COBIELLE, quiero ver el catálogo ✨") + '">WhatsApp</a>.';
      };
      document.head.appendChild(s);
    };
    if (!window.fetch || location.protocol === "file:") return falla();
    fetch("datos/productos.json?v=20261111")
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(prepararDatos)
      .catch(falla);
  }

  /* ---------- Barra de avisos ---------- */
  function initAvisos() {
    var items = $$("[data-avisos] li");
    if (items.length < 2) return;
    var i = 0;
    setInterval(function () {
      items[i].classList.remove("is-on");
      i = (i + 1) % items.length;
      items[i].classList.add("is-on");
    }, 4200);
  }

  /* ---------- Encabezado que se vuelve sólido ---------- */
  function initCabecera() {
    var h = $("[data-cabecera]");
    if (!h) return;
    var f = function () { h.classList.toggle("is-solida", window.scrollY > 40); };
    window.addEventListener("scroll", f, { passive: true });
    f();
  }

  /* ---------- Aparición suave ---------- */
  function initRevelar() {
    var els = $$(".revelar");
    if (!("IntersectionObserver" in window)) { els.forEach(function (e) { e.classList.add("is-visible"); }); return; }
    var io = new IntersectionObserver(function (ent) {
      ent.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-visible"); io.unobserve(e.target); } });
    }, { threshold: 0.05, rootMargin: "0px 0px -5% 0px" });
    els.forEach(function (e) { io.observe(e); });
    // Red de seguridad: si algo falla, todo se muestra a los 2.5 s
    setTimeout(function () { els.forEach(function (e) { e.classList.add("is-visible"); }); }, 2500);
  }

  /* ---------- Cajones (menú y carrito) ---------- */
  var velo;
  function abrirCajon(el) {
    cerrarCajones();
    el.classList.add("is-abierto");
    el.setAttribute("aria-hidden", "false");
    velo.hidden = false;
    document.body.style.overflow = "hidden";
    var b = $("[data-cerrar]", el); if (b) b.focus();
  }
  function cerrarCajones() {
    $$(".cajon.is-abierto").forEach(function (c) { c.classList.remove("is-abierto"); c.setAttribute("aria-hidden", "true"); });
    if (velo) velo.hidden = true;
    document.body.style.overflow = "";
    var mb = $("[data-menu-abrir]"); if (mb) mb.setAttribute("aria-expanded", "false");
  }
  function initCajones() {
    velo = $("[data-velo]");
    var menu = $("[data-menu]");
    var carrito = $("[data-carrito]");
    $("[data-menu-abrir]").addEventListener("click", function () { abrirCajon(menu); this.setAttribute("aria-expanded", "true"); });
    $("[data-carrito-abrir]").addEventListener("click", function () { abrirCajon(carrito); });
    velo.addEventListener("click", cerrarCajones);
    $$("[data-cerrar]").forEach(function (b) { b.addEventListener("click", cerrarCajones); });
    $$("a", menu).forEach(function (a) { a.addEventListener("click", function () { setTimeout(cerrarCajones, 10); }); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") { cerrarCajones(); cerrarChat(); } });
  }

  /* ---------- Catálogo ---------- */
  var estado = { cat: "todas", q: "", orden: "catalogo", mostrados: 0, lista: [] };

  function filtrar() {
    var q = norm(estado.q);
    var palabras = q ? q.split(" ") : [];
    var codigoExacto = q.replace(/\s/g, "").toUpperCase();
    var r = PIEZAS.filter(function (p) {
      if (estado.cat !== "todas" && p.categoria !== estado.cat) return false;
      for (var i = 0; i < palabras.length; i++) if (p.buscar.indexOf(palabras[i]) === -1) return false;
      return true;
    });
    if (estado.orden === "precio-asc") r.sort(function (a, b) { return a.precio - b.precio || a.orden - b.orden; });
    else if (estado.orden === "precio-desc") r.sort(function (a, b) { return b.precio - a.precio || a.orden - b.orden; });
    // Si escribe un código exacto (C25), esa pieza va primero
    if (codigoExacto) {
      var ix = -1;
      for (var j = 0; j < r.length; j++) if (r[j].codigo.toUpperCase() === codigoExacto || r[j].id.toUpperCase() === codigoExacto) { ix = j; break; }
      if (ix > 0) r.unshift(r.splice(ix, 1)[0]);
    }
    estado.lista = r;
    estado.mostrados = 0;
  }

  function tarjeta(p) {
    return '<article class="prod" data-id="' + esc(p.id) + '">' +
      '<button class="prod-foto" type="button" data-ver="' + esc(p.id) + '" aria-label="Ver ' + esc(p.nombre) + '">' + imgMin(p) + "</button>" +
      '<div class="prod-info"><span class="prod-cod">' + esc(p.codigo) + "</span>" +
      '<h3 class="prod-nombre">' + esc(p.nombre) + "</h3>" +
      '<div class="prod-pie"><span class="prod-precio">' + dinero(p.precio) + "</span>" +
      '<button class="prod-agregar" type="button" data-agregar="' + esc(p.id) + '" aria-label="Agregar ' + esc(p.nombre) + ' al carrito">+</button></div></div></article>';
  }

  function pintarMas() {
    var rej = $("[data-rejilla]");
    var sig = estado.lista.slice(estado.mostrados, estado.mostrados + POR_PAGINA);
    rej.insertAdjacentHTML("beforeend", sig.map(tarjeta).join(""));
    estado.mostrados += sig.length;
    var quedan = estado.lista.length - estado.mostrados;
    var btn = $("[data-mas]");
    btn.hidden = quedan <= 0;
    btn.textContent = "Ver más piezas (" + quedan.toLocaleString("es-MX") + ")";
  }

  function pintarCatalogo() {
    filtrar();
    $("[data-rejilla]").innerHTML = "";
    var n = estado.lista.length;
    var nombreCat = estado.cat === "todas" ? "en todo el catálogo" : "en " + (CAT[estado.cat] || {}).nombre;
    $("[data-conteo]").textContent = n === 0
      ? "No encontramos piezas con esa búsqueda. Prueba con otro código o pregúntanos por WhatsApp."
      : n.toLocaleString("es-MX") + (n === 1 ? " pieza " : " piezas ") + nombreCat;
    pintarMas();
  }

  function elegirCategoria(k, desplazar) {
    estado.cat = k;
    $$("[data-chips] .chip").forEach(function (c) {
      var on = c.getAttribute("data-cat") === k;
      c.classList.toggle("is-on", on);
      c.setAttribute("aria-selected", on ? "true" : "false");
      if (on && c.scrollIntoView && desplazar !== false) c.scrollIntoView({ block: "nearest", inline: "center", behavior: reduced ? "auto" : "smooth" });
    });
    alCargar(pintarCatalogo);
  }

  function initCatalogo() {
    var chips = $("[data-chips]");
    chips.insertAdjacentHTML("beforeend", CATS.map(function (c) {
      return '<button class="chip" type="button" role="tab" aria-selected="false" data-cat="' + c.k + '">' + esc(c.nombre) + "</button>";
    }).join(""));
    chips.addEventListener("click", function (e) {
      var b = e.target.closest(".chip"); if (b) elegirCategoria(b.getAttribute("data-cat"));
    });

    var t;
    $("[data-buscar]").addEventListener("input", function () {
      var v = this.value;
      clearTimeout(t);
      t = setTimeout(function () { estado.q = v; alCargar(pintarCatalogo); }, 160);
    });
    $("[data-orden]").addEventListener("change", function () { estado.orden = this.value; alCargar(pintarCatalogo); });
    $("[data-mas]").addEventListener("click", pintarMas);

    // Carga al bajar (solo cuando la persona ya pidió "ver más" una vez, para no cargar de más)
    var auto = false;
    $("[data-mas]").addEventListener("click", function () { auto = true; });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (ent) {
        if (auto && ent[0].isIntersecting && !$("[data-mas]").hidden) pintarMas();
      }, { rootMargin: "600px 0px" }).observe($("[data-centinela]"));
    }

    // Enlaces a categorías desde tarjetas y menú
    document.addEventListener("click", function (e) {
      var a = e.target.closest("[data-ir-cat]");
      if (a) elegirCategoria(a.getAttribute("data-ir-cat"), true);
    });

    // Clicks en la rejilla
    $("[data-rejilla]").addEventListener("click", function (e) {
      var v = e.target.closest("[data-ver]");
      if (v) return abrirFicha(v.getAttribute("data-ver"));
      var a = e.target.closest("[data-agregar]");
      if (a) { agregar(a.getAttribute("data-agregar"), 1, a); a.classList.add("ok"); a.textContent = "✓"; setTimeout(function () { a.classList.remove("ok"); a.textContent = "+"; }, 1400); }
    });

    alCargar(function () {
      var tp = $("[data-total-piezas]");
      if (tp) tp.textContent = "+" + (Math.floor(PIEZAS.length / 100) * 100).toLocaleString("es-MX");
      pintarCatalogo();
      // Abrir ficha si el enlace trae #pieza-C25
      var m = location.hash.match(/^#pieza-(.+)$/);
      if (m && POR_ID[decodeURIComponent(m[1])]) abrirFicha(decodeURIComponent(m[1]));
    });
  }

  /* ---------- Ficha de producto ---------- */
  var fichaId = null;
  function abrirFicha(id) {
    var p = POR_ID[id]; if (!p) return;
    fichaId = id;
    var d = $("[data-ficha]");
    var c = CAT[p.categoria] || {};
    $("[data-ficha-foto]").innerHTML = p.foto
      ? '<img src="' + fotoGrande(p) + '" alt="' + esc(p.nombre) + '" width="480" height="480">'
      : relleno(p);
    $("[data-ficha-cat]").textContent = c.nombre || "";
    $("[data-ficha-nombre]").textContent = p.nombre;
    $("[data-ficha-codigo]").textContent = p.codigo;
    $("[data-ficha-precio]").textContent = dinero(p.precio);
    var med = p.medidas ? "Medidas: " + p.medidas : "";
    if (p.categoria === "anillos" && B.tallasAnillo) med = B.tallasAnillo;
    $("[data-ficha-medidas]").textContent = med;
    $("[data-ficha-cant] [data-valor]").textContent = "1";
    $("[data-ficha-wa]").href = waLink("Hola COBIELLE ✨ Me interesa esta pieza:\n" + p.nombre + " (código " + p.codigo + ") – " + dinero(p.precio) + "\n¿Está disponible?");
    if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute("open", "");
  }
  function initFicha() {
    var d = $("[data-ficha]");
    var cerrar = function () { if (d.close) d.close(); else d.removeAttribute("open"); };
    $("[data-ficha-cerrar]").addEventListener("click", cerrar);
    d.addEventListener("click", function (e) { if (e.target === d) cerrar(); });
    var val = $("[data-ficha-cant] [data-valor]");
    $("[data-ficha-cant] [data-menos]").addEventListener("click", function () { val.textContent = Math.max(1, (+val.textContent) - 1); });
    $("[data-ficha-cant] [data-mas-uno]").addEventListener("click", function () { val.textContent = Math.min(99, (+val.textContent) + 1); });
    $("[data-ficha-agregar]").addEventListener("click", function () {
      agregar(fichaId, +val.textContent || 1, this);
      cerrar();
    });
  }

  /* ---------- Carrito (se guarda aunque se cierre la página) ---------- */
  var carrito = [];
  function leerCarrito() {
    try { carrito = JSON.parse(localStorage.getItem(CLAVE_CARRITO)) || []; } catch (e) { carrito = []; }
    if (!Array.isArray(carrito)) carrito = [];
  }
  function guardarCarrito() { try { localStorage.setItem(CLAVE_CARRITO, JSON.stringify(carrito)); } catch (e) {} }
  function totalCarrito() { return carrito.reduce(function (s, it) { return s + it.precio * it.cant; }, 0); }
  function piezasCarrito() { return carrito.reduce(function (s, it) { return s + it.cant; }, 0); }

  function agregar(id, cant, origen) {
    var p = POR_ID[id]; if (!p) return;
    var it = carrito.filter(function (x) { return x.id === id; })[0];
    if (it) it.cant = Math.min(99, it.cant + cant);
    else carrito.push({ id: p.id, codigo: p.codigo, nombre: p.nombre, precio: p.precio, foto: !!p.foto, cant: cant });
    guardarCarrito();
    pintarCarrito();
    chispa(origen);
    aviso(p.codigo + " agregado al carrito");
  }

  function pintarCarrito() {
    var num = $("[data-carrito-num]");
    num.textContent = piezasCarrito();
    num.classList.add("salta"); setTimeout(function () { num.classList.remove("salta"); }, 300);
    var ul = $("[data-carrito-lista]");
    if (!carrito.length) {
      ul.innerHTML = '<li class="vacio">' + estrella() + "Tu carrito está vacío.<br>Agrega piezas desde el catálogo.</li>";
    } else {
      ul.innerHTML = carrito.map(function (it) {
        var foto = it.foto ? '<img src="' + fotoMin(it) + '" alt="" loading="lazy" width="64" height="64">' : relleno(it);
        return '<li class="item-c" data-id="' + esc(it.id) + '">' + foto +
          '<div><h4>' + esc(it.nombre) + '</h4><p class="meta">' + esc(it.codigo) + " · " + dinero(it.precio) + "</p>" +
          '<div class="cantidad"><button type="button" data-c="-1" aria-label="Menos">−</button><output>' + it.cant + '</output><button type="button" data-c="1" aria-label="Más">+</button></div></div>' +
          '<div class="der"><strong>' + dinero(it.precio * it.cant) + '</strong><button class="quitar" type="button" data-quitar>Quitar</button></div></li>';
      }).join("");
    }
    $("[data-carrito-total]").textContent = dinero(totalCarrito());
    $("[data-carrito-enviar]").disabled = !carrito.length;
  }

  function mensajePedido() {
    var l = ["Hola COBIELLE ✨ Quiero hacer este pedido:", ""];
    carrito.forEach(function (it, i) {
      l.push((i + 1) + ". " + it.nombre + " (" + it.codigo + ") x" + it.cant + " = " + dinero(it.precio * it.cant));
    });
    l.push("", "Piezas: " + piezasCarrito(), "Total estimado: " + dinero(totalCarrito()) + " MXN", "", "¿Me confirman disponibilidad y tiempo de entrega? ¡Gracias!");
    return l.join("\n");
  }

  function initCarrito() {
    leerCarrito();
    pintarCarrito();
    $("[data-carrito-lista]").addEventListener("click", function (e) {
      var li = e.target.closest(".item-c"); if (!li) return;
      var id = li.getAttribute("data-id");
      var it = carrito.filter(function (x) { return x.id === id; })[0]; if (!it) return;
      var b = e.target.closest("[data-c]");
      if (b) { it.cant += +b.getAttribute("data-c"); if (it.cant < 1) carrito.splice(carrito.indexOf(it), 1); }
      if (e.target.closest("[data-quitar]")) carrito.splice(carrito.indexOf(it), 1);
      guardarCarrito(); pintarCarrito();
    });
    $("[data-carrito-enviar]").addEventListener("click", function () {
      if (!carrito.length) return;
      window.open(waLink(mensajePedido()), "_blank", "noopener");
    });
    $("[data-carrito-vaciar]").addEventListener("click", function () {
      if (!carrito.length || !confirm("¿Vaciar el carrito?")) return;
      carrito = []; guardarCarrito(); pintarCarrito();
    });
    // Si el carrito cambia en otra pestaña
    window.addEventListener("storage", function (e) { if (e.key === CLAVE_CARRITO) { leerCarrito(); pintarCarrito(); } });
  }

  /* Estrellita que vuela al carrito */
  function chispa(origen) {
    var dest = $("[data-carrito-abrir]");
    if (!origen || !dest || reduced || !origen.getBoundingClientRect) return;
    var a = origen.getBoundingClientRect(), b = dest.getBoundingClientRect();
    var s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("class", "chispa");
    s.innerHTML = '<use href="#i-estrella"/>';
    document.body.appendChild(s);
    var x0 = a.left + a.width / 2 - 11, y0 = a.top + a.height / 2 - 11;
    var x1 = b.left + b.width / 2 - 11, y1 = b.top + b.height / 2 - 11;
    if (!s.animate) { s.remove(); return; }
    var anim = s.animate([
      { transform: "translate(" + x0 + "px," + y0 + "px) scale(.6) rotate(0deg)", opacity: 0 },
      { transform: "translate(" + ((x0 + x1) / 2) + "px," + (Math.min(y0, y1) - 60) + "px) scale(1.25) rotate(90deg)", opacity: 1, offset: .45 },
      { transform: "translate(" + x1 + "px," + y1 + "px) scale(.5) rotate(180deg)", opacity: .2 }
    ], { duration: 800, easing: "cubic-bezier(.16,1,.3,1)" });
    s.style.left = "0"; s.style.top = "0";
    anim.onfinish = function () { s.remove(); };
  }

  /* ---------- Arma tu pulsera ---------- */
  var pb = { base: null, charms: [], cat: "colgantes", q: "", qBase: "", n: 30 };
  function initPulsera() {
    var sel = $("[data-pb-cat]");
    var opciones = (B.charmsPulsera || []).map(function (k) { return CAT[k]; }).filter(Boolean);
    sel.innerHTML = opciones.map(function (c) { return '<option value="' + c.k + '"' + (c.k === pb.cat ? " selected" : "") + ">" + esc(c.nombre) + "</option>"; }).join("");
    sel.addEventListener("change", function () { pb.cat = this.value; pb.n = 30; pintarCharms(); });
    var t1, t2;
    $("[data-pb-buscar]").addEventListener("input", function () { var v = this.value; clearTimeout(t1); t1 = setTimeout(function () { pb.q = v; pb.n = 30; pintarCharms(); }, 160); });
    $("[data-pb-buscar-base]").addEventListener("input", function () { var v = this.value; clearTimeout(t2); t2 = setTimeout(function () { pb.qBase = v; pintarBases(); }, 160); });
    $("[data-pb-mas]").addEventListener("click", function () { pb.n += 30; pintarCharms(); });

    $("[data-pb-bases]").addEventListener("click", function (e) {
      var b = e.target.closest("[data-id]"); if (!b) return;
      pb.base = b.getAttribute("data-id"); pintarBases(); pintarResumen();
    });
    $("[data-pb-charms]").addEventListener("click", function (e) {
      var b = e.target.closest("[data-id]"); if (!b) return;
      if (pb.charms.length >= 30) return aviso("¡Tu pulsera ya está llenísima! Máximo 30 piezas.");
      pb.charms.push(b.getAttribute("data-id")); pintarResumen(); chispa(b);
    });
    $("[data-pb-lista]").addEventListener("click", function (e) {
      var b = e.target.closest("[data-quitar-i]"); if (!b) return;
      var i = +b.getAttribute("data-quitar-i");
      if (i === -1) pb.base = null; else pb.charms.splice(i, 1);
      pintarBases(); pintarResumen();
    });
    $("[data-pb-limpiar]").addEventListener("click", function () { pb.base = null; pb.charms = []; pintarBases(); pintarResumen(); });
    $("[data-pb-carrito]").addEventListener("click", function () {
      if (pb.base) agregar(pb.base, 1, this);
      pb.charms.forEach(function (id) { agregar(id, 1); });
      aviso("Tu pulsera se agregó al carrito");
    });
    $("[data-pb-wa]").addEventListener("click", function () {
      var l = ["Hola COBIELLE ✨ Armé esta pulsera en la web:", ""];
      piezasPulsera().forEach(function (p, i) { l.push((i + 1) + ". " + p.nombre + " (" + p.codigo + ") = " + dinero(p.precio)); });
      l.push("", "Total estimado: " + dinero(totalPulsera()) + " MXN", "", "¿Me ayudan a confirmarla?");
      window.open(waLink(l.join("\n")), "_blank", "noopener");
    });
    alCargar(function () { pintarBases(); pintarCharms(); });
  }
  function piezasPulsera() {
    var r = [];
    if (pb.base && POR_ID[pb.base]) r.push(POR_ID[pb.base]);
    pb.charms.forEach(function (id) { if (POR_ID[id]) r.push(POR_ID[id]); });
    return r;
  }
  function totalPulsera() { return piezasPulsera().reduce(function (s, p) { return s + p.precio; }, 0); }
  function mini(p, on) {
    return '<button class="mini' + (on ? " is-on" : "") + '" type="button" data-id="' + esc(p.id) + '" aria-label="' + esc(p.nombre) + " " + dinero(p.precio) + '">' + imgMin(p) + "<b>" + esc(p.codigo) + "</b></button>";
  }
  function pintarBases() {
    var q = norm(pb.qBase);
    var r = PIEZAS.filter(function (p) { return p.categoria === "brazaletes" && (!q || p.buscar.indexOf(q) > -1); }).slice(0, 24);
    $("[data-pb-bases]").innerHTML = r.length ? r.map(function (p) { return mini(p, p.id === pb.base); }).join("") : "<p>No hay brazaletes con ese código.</p>";
  }
  function pintarCharms() {
    var q = norm(pb.q);
    var todos = PIEZAS.filter(function (p) { return p.categoria === pb.cat && (!q || p.buscar.indexOf(q) > -1); });
    $("[data-pb-charms]").innerHTML = todos.slice(0, pb.n).map(function (p) { return mini(p, false); }).join("") || "<p>Sin resultados.</p>";
    $("[data-pb-mas]").hidden = todos.length <= pb.n;
  }
  function pintarResumen() {
    var ul = $("[data-pb-lista]");
    var items = [];
    if (pb.base && POR_ID[pb.base]) items.push('<li><span>' + estrella("ico-star") + " " + esc(POR_ID[pb.base].nombre) + "</span><span>" + dinero(POR_ID[pb.base].precio) + ' <button type="button" data-quitar-i="-1">quitar</button></span></li>');
    else items.push('<li class="vacio">Aún no eliges brazalete.</li>');
    pb.charms.forEach(function (id, i) {
      var p = POR_ID[id];
      items.push("<li><span>" + esc(p.nombre) + "</span><span>" + dinero(p.precio) + ' <button type="button" data-quitar-i="' + i + '">quitar</button></span></li>');
    });
    ul.innerHTML = items.join("");
    var vista = $("[data-pb-vista]");
    vista.innerHTML = piezasPulsera().map(function (p, i) {
      if (!p.foto) return "";
      return '<img class="' + (i === 0 && pb.base ? "base" : "") + '" src="' + fotoMin(p) + '" alt="">';
    }).join("");
    $("[data-pb-total]").textContent = dinero(totalPulsera());
    var hay = piezasPulsera().length > 0;
    $("[data-pb-carrito]").disabled = !hay;
    $("[data-pb-wa]").disabled = !hay;
  }

  /* ---------- Lector de fotos ---------- */
  function initLector() {
    var input = $("[data-lector-archivo]");
    var res = $("[data-lector-resultado]");
    var waFallback = '<a class="btn btn-wa" target="_blank" rel="noopener" href="' + waLink("Hola COBIELLE ✨ Tengo la foto de una pieza que me gustó, ¿me ayudan a encontrarla?") + '"><svg><use href="#i-wa"/></svg> Mándanos la foto por WhatsApp</a>';
    function amable(txt) {
      res.innerHTML = '<div class="lector-vacio">' + estrella("ico-grande") + "<p>" + esc(txt) + "</p>" + waFallback + "</div>";
    }
    input.addEventListener("change", function () {
      var f = input.files && input.files[0];
      if (!f) return;
      if (f.size > 8 * 1024 * 1024) return amable("La foto pesa más de 8 MB. Prueba con una más ligera o mándanosla por WhatsApp.");
      var url = URL.createObjectURL(f);
      res.innerHTML = '<img class="preview" src="' + url + '" alt="Tu foto"><p class="cargando">' + estrella() + " Estrellita está mirando tu foto…</p>";
      if (location.protocol === "file:") return amable("El lector de fotos funciona cuando la web está publicada. Mientras tanto, mándanos la foto por WhatsApp y te ayudamos.");
      var fd = new FormData();
      fd.append("foto", f);
      fetch("lector-foto.php", { method: "POST", body: fd })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (!d || !d.ok) return amable(mensajeLector(d && d.reason));
          mostrarLector(d, url);
        })
        .catch(function () { amable("Ahorita no pudimos revisar tu foto. Mándanosla por WhatsApp y con gusto te ayudamos."); })
        .finally(function () { input.value = ""; });
    });
    res.addEventListener("click", function (e) {
      var c = e.target.closest("[data-sug-cat]");
      if (c) { elegirCategoria(c.getAttribute("data-sug-cat")); location.hash = "#catalogo"; }
      var v = e.target.closest("[data-ver]");
      if (v) abrirFicha(v.getAttribute("data-ver"));
    });
  }
  function mensajeLector(r) {
    var m = {
      sin_clave: "Nuestra asistente de fotos se está configurando. Mientras tanto, mándanos tu foto por WhatsApp y te ayudamos a encontrar la pieza.",
      no_joyeria: "No alcanzamos a ver una joya en esa foto. Prueba con otra donde se vea bien la pieza, o mándanosla por WhatsApp.",
      rate_min: "Vas muy rápido 🙂 Espera un minuto y vuelve a intentarlo.",
      rate_day: "Ya revisaste muchas fotos hoy. Mándanos la siguiente por WhatsApp y te ayudamos.",
      rate_global: "La asistente está muy solicitada en este momento. Mándanos tu foto por WhatsApp.",
      tamano: "La foto es demasiado pesada. Prueba con una de menos de 8 MB.",
      tipo: "Ese archivo no es una foto. Sube una imagen JPG, PNG o WEBP."
    };
    return m[r] || "Ahorita no pudimos revisar tu foto. Mándanosla por WhatsApp y con gusto te ayudamos.";
  }
  function mostrarLector(d, url) {
    var res = $("[data-lector-resultado]");
    var cats = (d.categorias || []).filter(function (k) { return CAT[k]; });
    var tono = d.tono;
    // Piezas sugeridas: de las categorías sugeridas, primero las del mismo tono
    var sug = [];
    cats.forEach(function (k) {
      var deCat = PIEZAS.filter(function (p) { return p.categoria === k && p.foto; });
      var mismoTono = tono ? deCat.filter(function (p) { return p.tono === tono; }) : [];
      var base = mismoTono.length >= 4 ? mismoTono : deCat;
      // muestra variada (no siempre las primeras)
      var paso = Math.max(1, Math.floor(base.length / 4));
      for (var i = 0; i < base.length && sug.length < 8; i += paso) sug.push(base[i]);
    });
    sug = sug.slice(0, 8);
    var html = '<img class="preview" src="' + url + '" alt="Tu foto">';
    html += "<h3>" + esc(d.titulo || "Esto es lo que vemos") + "</h3>";
    if (d.descripcion) html += "<p>" + esc(d.descripcion) + "</p>";
    if (d.estilo && d.estilo.length) html += '<div class="etiquetas">' + d.estilo.map(function (s) { return "<span>" + esc(s) + "</span>"; }).join("") + "</div>";
    if (cats.length) html += "<p><strong>Te sugerimos ver:</strong></p><div class=\"etiquetas\">" + cats.map(function (k) { return '<button type="button" data-sug-cat="' + k + '">' + esc(CAT[k].nombre) + "</button>"; }).join("") + "</div>";
    if (sug.length) html += '<div class="mini-rejilla">' + sug.map(function (p) { return '<button class="mini" type="button" data-ver="' + esc(p.id) + '">' + imgMin(p) + "<b>" + esc(p.codigo) + "</b></button>"; }).join("") + "</div>";
    html += '<a class="btn btn-wa" target="_blank" rel="noopener" href="' + waLink("Hola COBIELLE ✨ Busco una pieza parecida a esta: " + (d.titulo || "") + ". ¿Me ayudan?") + '"><svg><use href="#i-wa"/></svg> Preguntar por WhatsApp</a>';
    res.innerHTML = html;
  }

  /* ---------- Estrellita (chat) ---------- */
  var historial = [];
  function abrirChat() {
    var c = $("[data-chat]");
    c.classList.add("is-abierto"); c.setAttribute("aria-hidden", "false");
    setTimeout(function () { $("#chat-in").focus(); }, 50);
  }
  function cerrarChat() {
    var c = $("[data-chat]"); if (!c) return;
    c.classList.remove("is-abierto"); c.setAttribute("aria-hidden", "true");
  }
  function burbuja(txt, quien) {
    var box = $("[data-chat-msgs]");
    var d = document.createElement("div");
    d.className = "msg " + quien;
    if (quien === "bot") {
      // texto seguro + enlaces de WhatsApp clicables
      d.innerHTML = esc(txt).replace(/(https:\/\/wa\.me\/[0-9]+(\?[^\s<]*)?)/g, '<a href="$1" target="_blank" rel="noopener">WhatsApp</a>');
    } else d.textContent = txt;
    box.appendChild(d);
    box.scrollTop = box.scrollHeight;
    return d;
  }
  function enviarChat(texto) {
    texto = (texto || "").trim();
    if (!texto) return;
    burbuja(texto, "yo");
    var espera = burbuja("✨ …", "bot");
    var fin = function (r) {
      espera.remove();
      burbuja(r, "bot");
      historial.push({ role: "user", text: texto }, { role: "model", text: r });
      historial = historial.slice(-8);
    };
    if (location.protocol === "file:") return fin("Estrellita funciona cuando la web está publicada. Mientras, escríbenos por WhatsApp: https://wa.me/" + WA);
    fetch("asistente-ia.php", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: texto, history: historial }) })
      .then(function (r) { return r.json(); })
      .then(function (d) { fin((d && d.reply) || "Ahorita no puedo responder. Escríbenos por WhatsApp: https://wa.me/" + WA); })
      .catch(function () { fin("Ahorita no puedo responder. Escríbenos por WhatsApp y te atendemos: https://wa.me/" + WA); });
  }
  function initChat() {
    $("[data-chat-abrir]").addEventListener("click", abrirChat);
    $("[data-chat-cerrar]").addEventListener("click", cerrarChat);
    $("[data-chat-form]").addEventListener("submit", function (e) {
      e.preventDefault();
      var i = $("#chat-in"); var v = i.value; i.value = ""; enviarChat(v);
    });
    $("[data-chat-sug]").addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      enviarChat(b.textContent); this.hidden = true;
    });
  }

  /* ---------- Avisos de promociones ---------- */
  function initLead() {
    var f = $("[data-lead]"); if (!f) return;
    var msg = $("[data-lead-msg]");
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var contacto = f.contacto.value.trim();
      if (!contacto) { msg.textContent = "Escribe tu WhatsApp o correo."; return; }
      if (!f.acepto.checked) { msg.textContent = "Marca la casilla para aceptar los avisos."; return; }
      if (location.protocol === "file:") { msg.textContent = "Esto funciona cuando la web está publicada."; return; }
      msg.textContent = "Enviando…";
      fetch("lead.php", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nombre: f.nombre.value.trim(), contacto: contacto, consent: true }) })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (d && d.ok) { msg.textContent = "¡Listo! Te avisaremos de las próximas promociones ✨"; f.reset(); }
          else msg.textContent = d && d.reason === "contacto" ? "Revisa tu WhatsApp (10 dígitos) o tu correo." : "No se pudo guardar. Escríbenos por WhatsApp.";
        })
        .catch(function () { msg.textContent = "No se pudo guardar. Escríbenos por WhatsApp."; });
    });
  }

  function initVarios() {
    $$("[data-anio]").forEach(function (e) { e.textContent = new Date().getFullYear(); });
  }

  function boot() {
    safe(initAvisos, "avisos");
    safe(initCabecera, "cabecera");
    safe(initRevelar, "revelar");
    safe(initCajones, "cajones");
    safe(initCatalogo, "catalogo");
    safe(initFicha, "ficha");
    safe(initCarrito, "carrito");
    safe(initPulsera, "pulsera");
    safe(initLector, "lector");
    safe(initChat, "chat");
    safe(initLead, "lead");
    safe(initVarios, "varios");
    safe(cargarDatos, "datos");
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
