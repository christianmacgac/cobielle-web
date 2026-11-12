# COBIELLE · Joyería y Accesorios

Página web de la tienda COBIELLE (León, Guanajuato). Las clientas ven el catálogo completo (casi 5,000 piezas con su foto), arman su carrito y mandan el pedido por WhatsApp. No hay pago en línea.

Incluye:
- Catálogo con buscador por código o nombre, filtros por categoría y orden por precio.
- Ficha de cada pieza con botón «Agregar al carrito» y «Preguntar por esta pieza en WhatsApp».
- Carrito que se guarda aunque se cierre la página, y que arma el mensaje de WhatsApp con códigos, cantidades y total.
- «Arma tu pulsera»: brazalete + charms con el total en tiempo real.
- «Estrellita», asesora con inteligencia artificial (funciona en Hostinger).
- «Busca por foto»: la clienta sube una foto y se le sugieren piezas parecidas (funciona en Hostinger).
- Registro de contactos para avisos de promociones.

---

## Qué hay en cada carpeta

| Carpeta o archivo | Para qué sirve |
|---|---|
| `index.html` | La página principal |
| `css/styles.css` | Colores, letras y diseño |
| `js/manifest.js` | **Datos de la tienda:** WhatsApp, precios por categoría y avisos |
| `js/main.js` | Funcionamiento: catálogo, carrito, pulsera, chat |
| `datos/productos.json` | **Lista de piezas** del catálogo |
| `assets/productos/` | Fotos de las piezas (grande) y `min/` (miniatura), con el código como nombre |
| `knowledge.php` | Lo que sabe Estrellita (precios, materiales, entregas) |
| `setup.php` | Página para pegar la clave de la IA (una sola vez) |
| `herramientas/` | Programas para volver a sacar las fotos del catálogo PDF |

---

## Cómo cambiar el número de WhatsApp

1. Abre `js/manifest.js` y cambia `whatsapp: "524793923816"`. Se escribe con 52 adelante y sin espacios.
2. En `index.html` busca `524793923816` (aparece 2 veces: botón flotante y pie de página) y cámbialo.
3. En `knowledge.php` cambia el enlace `https://wa.me/524793923816`.
4. En `asistente-ia.php` cambia la línea `$WA = 'https://wa.me/524793923816';`.

## Cómo cambiar precios o avisos

- **Precios por categoría:** en `js/manifest.js` (sección `categorias`) y también en `knowledge.php`, para que Estrellita diga lo mismo.
- **Avisos de la barra de arriba:** en `index.html`, dentro de `<ul class="avisos-lista">`.

## Cómo agregar o cambiar piezas

Cada pieza es un renglón dentro de `datos/productos.json`:

```json
{"id":"C25","codigo":"C25","nombre":"Charm colgante C25","categoria":"colgantes","precio":399,"medidas":"","foto":true}
```

- **Cambiar nombre o precio de una pieza:** edita `nombre` o `precio` en su renglón.
- **Agregar una pieza:** copia un renglón, cambia `id` y `codigo` (por ejemplo `C1200`) y sube su foto en WebP con ese nombre a `assets/productos/C1200.webp` y `assets/productos/min/C1200.webp`.
- **Categorías válidas:** `brazaletes`, `separadores`, `colgantes`, `mini`, `letras`, `spacers`, `eslabones`, `aretes`, `anillos`, `collares`, `cadenas`, `clips`.
- **Pieza sin foto:** pon `"foto":false` y la web muestra un recuadro rosa con estrella y el código.
- Después de editar, cambia también `datos/productos-respaldo.js` (es la misma lista y sirve para abrir la web desde la computadora sin internet). Lo más fácil es volver a generarlo con el programa de abajo.

**Si llega un catálogo PDF nuevo**, pon el PDF en `catalogo/catalogo.pdf` y ejecuta:

```bash
python3 herramientas/extraer_fotos.py catalogo/catalogo.pdf .
python3 herramientas/quitar_lineas.py
python3 herramientas/armar_datos.py catalogo/catalogo.pdf
```

(Necesita Python con `pip install pymupdf pillow numpy`.)

## Cómo poner la clave de la IA (Estrellita y Busca por foto)

1. Entra a <https://aistudio.google.com/apikey> con una cuenta de Google y toca «Crear clave de API». Empieza con `AIza…`.
2. Con la web ya publicada en Hostinger, abre `https://tu-dominio.com/setup.php`.
3. Pega la clave y toca «Activar». Se guarda en el servidor (fuera de la carpeta pública) y **nunca** aparece en la página.
4. Borra `setup.php` del hosting.

**Versión gratis:** tiene un límite diario (la web además limita a cada visitante y pone un tope total por día para no pasarse). Google puede usar lo que se le envía para mejorar sus modelos, por eso la web pide no mandar fotos con datos personales. Si la tienda empieza a recibir mucho tráfico, conviene activar la facturación en Google para usar la clave de pago.

La IA solo funciona en un hosting con PHP (Hostinger). En GitHub Pages o abriendo el archivo en la computadora se ven el catálogo, la pulsera y el carrito; el chat y el lector muestran un mensaje amable con el botón de WhatsApp.

## Contactos de promociones

Se guardan en `cobielle_contactos.csv`, **fuera** de la carpeta pública del hosting (o en `privado/`, que nadie puede abrir desde internet). Se abre con Excel. Este archivo nunca se sube a GitHub.

## Redes sociales

En `index.html` busca `data-red="instagram"`, `facebook` y `tiktok` y cambia el `href="#"` por el enlace real.

## Ver la web en tu computadora

Abre una terminal en esta carpeta y ejecuta:

```bash
php -S localhost:8080
```

Luego abre <http://localhost:8080>.
