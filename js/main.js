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

  /* ---------- Datos del catálogo (se leen de MySQL por medio de api/productos.php) ---------- */
  var POR_ID = {};   // piezas ya descargadas, por código (para la ficha y el carrito)

  // Pide piezas al servidor. params: categoria, q, orden, pagina, por_pagina, tono
  function api(params) {
    var qs = Object.keys(params).filter(function (k) { return params[k] !== "" && params[k] != null; })
      .map(function (k) { return encodeURIComponent(k) + "=" + encodeURIComponent(params[k]); }).join("&");
    return fetch("api/productos.php?" + qs)
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) {
        (d.piezas || []).forEach(function (p) {
          var c = CAT[p.categoria] || {};
          if (!p.nombre) p.nombre = (c.uno ? c.uno + " " : "") + p.codigo;
          POR_ID[p.id] = p;
        });
        return d;
      });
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

  /* ---------- Catálogo (búsqueda, filtros y orden los hace el servidor) ---------- */
  var estado = { cat: "todas", q: "", orden: "catalogo", pagina: 0, total: 0, mostrados: 0, peticion: 0 };

  function tarjeta(p) {
    return '<article class="prod" data-id="' + esc(p.id) + '">' +
      '<button class="prod-foto" type="button" data-ver="' + esc(p.id) + '" aria-label="Ver ' + esc(p.nombre) + '">' + imgMin(p) + "</button>" +
      '<div class="prod-info"><span class="prod-cod">' + esc(p.codigo) + "</span>" +
      '<h3 class="prod-nombre">' + esc(p.nombre) + "</h3>" +
      '<div class="prod-pie"><span class="prod-precio">' + dinero(p.precio) + "</span>" +
      '<button class="prod-agregar" type="button" data-agregar="' + esc(p.id) + '" aria-label="Agregar ' + esc(p.nombre) + ' al carrito">+</button></div></div></article>';
  }

  // Trae la siguiente página del servidor y la agrega a la rejilla
  function pintarMas() {
    var btn = $("[data-mas]");
    var mia = estado.peticion;
    btn.disabled = true;
    return api({ categoria: estado.cat, q: estado.q, orden: estado.orden, pagina: estado.pagina + 1, por_pagina: POR_PAGINA })
      .then(function (d) {
        if (mia !== estado.peticion) return;          // llegó tarde una búsqueda vieja
        estado.pagina = d.pagina; estado.total = d.total;
        $("[data-rejilla]").insertAdjacentHTML("beforeend", d.piezas.map(tarjeta).join(""));
        estado.mostrados += d.piezas.length;
        var quedan = d.total - estado.mostrados;
        btn.hidden = quedan <= 0;
        btn.textContent = "Ver más piezas (" + quedan.toLocaleString("es-MX") + ")";
        return d;
      })
      .catch(function () {
        $("[data-conteo]").innerHTML = 'No pudimos cargar el catálogo. Escríbenos por <a href="' + waLink("Hola COBIELLE, quiero ver el catálogo ✨") + '">WhatsApp</a>.';
      })
      .finally(function () { btn.disabled = false; });
  }

  // Empieza una búsqueda nueva desde la página 1
  function pintarCatalogo() {
    estado.peticion++; estado.pagina = 0; estado.mostrados = 0;
    $("[data-rejilla]").innerHTML = "";
    $("[data-conteo]").textContent = "Buscando piezas…";
    return pintarMas().then(function (d) {
      if (!d) return;
      var n = d.total;
      var nombreCat = estado.cat === "todas" ? "en todo el catálogo" : "en " + (CAT[estado.cat] || {}).nombre;
      $("[data-conteo]").textContent = n === 0
        ? "No encontramos piezas con esa búsqueda. Prueba con otro código o pregúntanos por WhatsApp."
        : n.toLocaleString("es-MX") + (n === 1 ? " pieza " : " piezas ") + nombreCat;
      return d;
    });
  }

  function elegirCategoria(k, desplazar) {
    estado.cat = k;
    $$("[data-chips] .chip").forEach(function (c) {
      var on = c.getAttribute("data-cat") === k;
      c.classList.toggle("is-on", on);
      c.setAttribute("aria-selected", on ? "true" : "false");
      if (on && c.scrollIntoView && desplazar !== false) c.scrollIntoView({ block: "nearest", inline: "center", behavior: reduced ? "auto" : "smooth" });
    });
    pintarCatalogo();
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
      t = setTimeout(function () { estado.q = v.trim(); pintarCatalogo(); }, 250);
    });
    $("[data-orden]").addEventListener("change", function () { estado.orden = this.value; pintarCatalogo(); });
    $("[data-mas]").addEventListener("click", pintarMas);

    // Carga al bajar (después de tocar "Ver más" una vez)
    var auto = false;
    $("[data-mas]").addEventListener("click", function () { auto = true; });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (ent) {
        var b = $("[data-mas]");
        if (auto && ent[0].isIntersecting && !b.hidden && !b.disabled) pintarMas();
      }, { rootMargin: "600px 0px" }).observe($("[data-centinela]"));
    }

    document.addEventListener("click", function (e) {
      var a = e.target.closest("[data-ir-cat]");
      if (a) elegirCategoria(a.getAttribute("data-ir-cat"), true);
    });

    $("[data-rejilla]").addEventListener("click", function (e) {
      var v = e.target.closest("[data-ver]");
      if (v) return abrirFicha(v.getAttribute("data-ver"));
      var a = e.target.closest("[data-agregar]");
      if (a) { agregar(a.getAttribute("data-agregar"), 1, a); a.classList.add("ok"); a.textContent = "✓"; setTimeout(function () { a.classList.remove("ok"); a.textContent = "+"; }, 1400); }
    });

    pintarCatalogo().then(function (d) {
      var tp = $("[data-total-piezas]");
      if (d && tp) tp.textContent = "+" + (Math.floor(d.total / 100) * 100).toLocaleString("es-MX");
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

  // Mensaje de WhatsApp con el folio que regresó la base de datos
  function mensajePedido(r, nombre) {
    var l = ["Hola COBIELLE ✨ Soy " + nombre + ". Quiero hacer este pedido:", "Folio: " + r.folio, ""];
    r.piezas.forEach(function (it, i) {
      l.push((i + 1) + ". " + it.nombre + " (" + it.codigo + ") x" + it.cantidad + " = " + dinero(it.subtotal));
    });
    l.push("", "Total estimado: " + dinero(r.total) + " MXN", "", "¿Me confirman disponibilidad y tiempo de entrega? ¡Gracias!");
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

    // Enviar: 1) valida nombre y teléfono, 2) guarda el pedido en MySQL, 3) abre WhatsApp con el folio
    $("[data-carrito-form]").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = this, msg = $("[data-carrito-msg]");
      var nombre = f.nombre.value.trim(), tel = f.telefono.value.replace(/\D/g, "");
      if (!carrito.length) return;
      if (nombre.length < 2) { msg.textContent = "Escribe tu nombre."; f.nombre.focus(); return; }
      if (tel.length < 10) { msg.textContent = "Escribe tu teléfono a 10 dígitos."; f.telefono.focus(); return; }
      try { localStorage.setItem("cobielle_datos", JSON.stringify({ nombre: nombre, telefono: tel })); } catch (er) {}
      // Se abre la pestaña de inmediato (si se abre después, el celular la bloquea)
      var ventana = window.open("", "_blank");
      msg.textContent = "Guardando tu pedido…";
      var btn = $("[data-carrito-enviar]"); btn.disabled = true;
      fetch("api/pedido.php", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre: nombre, telefono: tel, piezas: carrito.map(function (it) { return { codigo: it.id, cantidad: it.cant }; }) })
      })
        .then(function (r) { return r.json(); })
        .then(function (r) {
          if (!r || !r.ok) throw new Error((r && r.error) || "error");
          var url = waLink(mensajePedido(r, nombre));
          if (ventana) ventana.location.href = url; else location.href = url;
          msg.textContent = "¡Pedido " + r.folio + " guardado! Termina de enviarlo en WhatsApp.";
          carrito = []; guardarCarrito(); pintarCarrito();
        })
        .catch(function (er) {
          if (ventana) ventana.close();
          msg.textContent = (er && er.message && er.message !== "error" && er.message.indexOf("JSON") === -1) ? er.message : "No pudimos guardar tu pedido. Intenta de nuevo o escríbenos por WhatsApp.";
        })
        .finally(function () { btn.disabled = !carrito.length; });
    });
    // Rellena nombre y teléfono si ya los había escrito antes
    try {
      var g = JSON.parse(localStorage.getItem("cobielle_datos") || "{}");
      var f = $("[data-carrito-form]");
      if (g.nombre) f.nombre.value = g.nombre;
      if (g.telefono) f.telefono.value = g.telefono;
    } catch (er) {}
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
    pintarBases(); pintarCharms();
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
    api({ categoria: "brazaletes", q: pb.qBase.trim(), por_pagina: 24 }).then(function (d) {
      $("[data-pb-bases]").innerHTML = d.piezas.length ? d.piezas.map(function (p) { return mini(p, p.id === pb.base); }).join("") : "<p>No hay brazaletes con ese código.</p>";
    }).catch(function () { $("[data-pb-bases]").innerHTML = "<p>No se pudieron cargar los brazaletes.</p>"; });
  }
  function pintarCharms() {
    api({ categoria: pb.cat, q: pb.q.trim(), por_pagina: Math.min(60, pb.n) }).then(function (d) {
      $("[data-pb-charms]").innerHTML = d.piezas.map(function (p) { return mini(p, false); }).join("") || "<p>Sin resultados.</p>";
      $("[data-pb-mas]").hidden = d.total <= pb.n || pb.n >= 60;
    }).catch(function () { $("[data-pb-charms]").innerHTML = "<p>No se pudieron cargar los charms.</p>"; });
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
    // Piezas sugeridas: se piden al servidor por categoría (y tono, si la IA lo detectó)
    Promise.all(cats.map(function (k) {
      return api({ categoria: k, tono: tono || "", por_pagina: 4 }).catch(function () { return { piezas: [] }; });
    })).then(function (rs) {
      var sug = [];
      rs.forEach(function (d) { d.piezas.forEach(function (p) { if (p.foto && sug.length < 8) sug.push(p); }); });
      pintarLector(d, url, cats, sug);
    });
  }
  function pintarLector(d, url, cats, sug) {
    var res = $("[data-lector-resultado]");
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

  /* ---------- Formulario de contacto (se guarda en MySQL por api/contacto.php) ---------- */
  function confeti() {
    if (reduced) return;
    for (var i = 0; i < 24; i++) {
      var e = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      e.setAttribute("class", "confeti");
      e.innerHTML = '<use href="#i-estrella"/>';
      e.style.left = (50 + (Math.random() - .5) * 30) + "vw"; e.style.top = "55vh";
      e.style.color = ["#C2185B", "#F9A8D4", "#FBCFE8"][i % 3];
      document.body.appendChild(e);
      var dx = (Math.random() - .5) * 600, dy = -200 - Math.random() * 300;
      var an = e.animate([{ transform: "translate(0,0) scale(.4) rotate(0)", opacity: 1 },
        { transform: "translate(" + dx + "px," + dy + "px) scale(1) rotate(" + (Math.random() * 360) + "deg)", opacity: 1, offset: .6 },
        { transform: "translate(" + dx * 1.2 + "px," + (dy + 300) + "px) scale(.6) rotate(360deg)", opacity: 0 }],
        { duration: 1600 + Math.random() * 600, easing: "cubic-bezier(.16,1,.3,1)" });
      an.onfinish = (function (el) { return function () { el.remove(); }; })(e);
    }
  }
  function initContacto() {
    var f = $("[data-contacto]"); if (!f) return;
    var msg = $("[data-contacto-msg]"), wa = $("[data-contacto-wa]");
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var datos = {
        nombre: f.nombre.value.trim(), whatsapp: f.whatsapp.value.replace(/\D/g, ""),
        correo: f.correo.value.trim(), tipo: f.tipo.value, mensaje: f.mensaje.value.trim(),
        acepto: f.acepto.checked, sitio_web: f.sitio_web.value
      };
      // Validación en la página (el servidor vuelve a validar)
      var err = [];
      if (datos.nombre.length < 2) err.push("tu nombre");
      if (datos.whatsapp.length < 10) err.push("un WhatsApp de 10 dígitos");
      if (datos.correo && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(datos.correo)) err.push("un correo válido");
      if (datos.mensaje.length < 5) err.push("tu mensaje");
      if (err.length) { msg.textContent = "Falta " + err.join(", ") + "."; return; }
      if (!datos.acepto) { msg.textContent = "Para enviar, acepta el aviso de privacidad."; return; }
      msg.textContent = "Enviando…";
      var boton = f.querySelector("button[type=submit]"); boton.disabled = true;
      fetch("api/contacto.php", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos) })
        .then(function (r) { return r.json(); })
        .then(function (r) {
          if (!r || !r.ok) throw new Error((r && r.error) || "");
          msg.textContent = "¡Gracias, " + datos.nombre + "! Recibimos tu mensaje y te escribiremos por WhatsApp ✨";
          wa.href = waLink("Hola COBIELLE ✨ Soy " + datos.nombre + ", les acabo de escribir por la página: " + datos.mensaje.slice(0, 300));
          wa.hidden = false;
          confeti();
          f.reset();
        })
        .catch(function (er) {
          msg.textContent = (er && er.message && er.message.indexOf("JSON") === -1 && er.message) || "No se pudo enviar. Escríbenos por WhatsApp.";
          wa.href = waLink("Hola COBIELLE ✨ Soy " + datos.nombre + ". " + datos.mensaje.slice(0, 300)); wa.hidden = false;
        })
        .finally(function () { boton.disabled = false; });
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
    safe(initContacto, "contacto");
    safe(initVarios, "varios");
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
