/* COBIELLE — datos de la tienda.
   Aquí se cambian el número de WhatsApp, los precios por categoría y los avisos.
   (Las piezas del catálogo están en datos/productos.json) */
(function () {
  "use strict";
  window.__BRAND__ = {
    nombre: "COBIELLE",
    lema: "Joyería y Accesorios",
    ciudad: "León, Guanajuato",

    // Número de WhatsApp con lada de país (52 = México), sin espacios ni signos
    whatsapp: "524793923816",

    avisos: [
      "Black Friday hasta el 5 de diciembre",
      "Entrega inmediata en 1 a 2 días hábiles",
      "Pedidos por catálogo, entrega en hasta 20 días hábiles"
    ],

    // Categorías: clave, nombre, nombre en singular, letra del código y precio en pesos
    categorias: [
      { k: "brazaletes",  nombre: "Brazaletes",            uno: "Brazalete",           grupo: "Brazaletes",  precio: 999 },
      { k: "separadores", nombre: "Charms separadores",    uno: "Charm separador",     grupo: "Charms",      precio: 399 },
      { k: "colgantes",   nombre: "Charms colgantes",      uno: "Charm colgante",      grupo: "Charms",      precio: 399 },
      { k: "mini",        nombre: "Mini charms · Beads",   uno: "Mini charm",          grupo: "Charms",      precio: 399 },
      { k: "letras",      nombre: "Letras",                uno: "Charm letra",         grupo: "Charms",      precio: 399 },
      { k: "spacers",     nombre: "Spacers",               uno: "Spacer",              grupo: "Charms",      precio: 399 },
      { k: "eslabones",   nombre: "Eslabones charms",      uno: "Eslabón charm",       grupo: "Charms",      precio: 399 },
      { k: "aretes",      nombre: "Aretes y arracadas",    uno: "Aretes",              grupo: "Joyería",     precio: 499 },
      { k: "anillos",     nombre: "Anillos",               uno: "Anillo",              grupo: "Joyería",     precio: 599 },
      { k: "collares",    nombre: "Collares",              uno: "Collar",              grupo: "Joyería",     precio: 699 },
      { k: "cadenas",     nombre: "Cadenas de seguridad",  uno: "Cadena de seguridad", grupo: "Seguridad",   precio: 499 },
      { k: "clips",       nombre: "Clips de seguridad",    uno: "Clip de seguridad",   grupo: "Seguridad",   precio: 499 }
    ],

    // Categorías que se pueden poner en una pulsera (para "Arma tu pulsera")
    charmsPulsera: ["separadores", "colgantes", "mini", "letras", "spacers", "eslabones", "clips", "cadenas"],

    tallasAnillo: "Tallas disponibles: 5 (50) · 6 (52) · 7 (54) · 8 (56) · 9 (58)"
  };
})();
