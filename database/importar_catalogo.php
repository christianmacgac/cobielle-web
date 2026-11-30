<?php
// =====================================================================
// COBIELLE · Importar el catálogo a la tabla productos
// Lee database/catalogo.json (generado a partir del catálogo PDF con
// herramientas/armar_datos.py) y llena la tabla productos.
// Si una pieza ya existe (mismo código), la actualiza sin borrar los
// cambios hechos en el panel (disponible y entrega se conservan).
//
// Uso desde la terminal:   php database/importar_catalogo.php
// =====================================================================
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }   // solo desde terminal
require __DIR__ . '/../includes/db.php';

$json = json_decode(file_get_contents(__DIR__ . '/catalogo.json'), true);
if (!$json || empty($json['piezas'])) exit("No se pudo leer database/catalogo.json\n");

$pdo = db();

// Mapa slug → id de categoría (vienen de datos_iniciales.sql)
$cats = [];
foreach ($pdo->query('SELECT id, slug FROM categorias') as $f) $cats[$f['slug']] = (int) $f['id'];
if (!$cats) exit("Primero importa database/datos_iniciales.sql\n");

$sql = 'INSERT INTO productos (codigo, nombre, categoria_id, precio, imagen, medidas, tono, orden)
        VALUES (:codigo, :nombre, :categoria_id, :precio, :imagen, :medidas, :tono, :orden)
        ON DUPLICATE KEY UPDATE nombre = VALUES(nombre), categoria_id = VALUES(categoria_id),
          precio = VALUES(precio), imagen = VALUES(imagen), medidas = VALUES(medidas),
          tono = VALUES(tono), orden = VALUES(orden)';
$st = $pdo->prepare($sql);

$pdo->beginTransaction();
$n = 0; $sinFoto = [];
foreach ($json['piezas'] as $i => $p) {
  if (!isset($cats[$p['categoria']])) continue;
  $st->execute([
    ':codigo'       => $p['id'],                       // el id es único (ej. K418-2 en códigos repetidos)
    ':nombre'       => $p['nombre'] ?: $p['id'],
    ':categoria_id' => $cats[$p['categoria']],
    ':precio'       => $p['precio'],
    ':imagen'       => $p['foto'] ? 'assets/productos/' . $p['id'] . '.webp' : null,
    ':medidas'      => $p['medidas'] !== '' ? $p['medidas'] : null,
    ':tono'         => in_array($p['tono'], ['plata', 'oro', 'rosa'], true) ? $p['tono'] : null,
    ':orden'        => $i + 1,
  ]);
  if (!$p['foto']) $sinFoto[] = $p['id'];
  $n++;
}
$pdo->commit();

echo "Listo: $n piezas importadas.\n";
echo 'Sin foto (' . count($sinFoto) . '): ' . implode(', ', $sinFoto) . "\n";
