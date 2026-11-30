<?php
// =====================================================================
// api/pedido.php · Guarda el carrito como pedido y regresa el folio
// Recibe (POST JSON): { nombre, telefono, piezas:[{codigo, cantidad}] }
// Los precios se toman de la base (no se confía en el precio del navegador).
// =====================================================================
require __DIR__ . '/../includes/db.php';
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') responder_json(['ok' => false], 405);
exigir_mismo_origen();

$in = leer_json();
$nombre   = mb_substr(trim(strip_tags((string) ($in['nombre'] ?? ''))), 0, 80);
$telefono = preg_replace('/\D/', '', (string) ($in['telefono'] ?? ''));
$piezas   = is_array($in['piezas'] ?? null) ? array_slice($in['piezas'], 0, 100) : [];

// Validación en el servidor
if (mb_strlen($nombre) < 2) responder_json(['ok' => false, 'error' => 'Escribe tu nombre.'], 422);
if (strlen($telefono) < 10 || strlen($telefono) > 13) responder_json(['ok' => false, 'error' => 'Escribe un teléfono de 10 dígitos.'], 422);
if (!$piezas) responder_json(['ok' => false, 'error' => 'Tu carrito está vacío.'], 422);

try {
  $pdo = db();
  $buscar = $pdo->prepare('SELECT id, codigo, nombre, precio FROM productos WHERE codigo = ? AND disponible = 1');
  $lineas = []; $total = 0; $num = 0;
  foreach ($piezas as $p) {
    $cant = max(1, min(99, (int) ($p['cantidad'] ?? 1)));
    $buscar->execute([(string) ($p['codigo'] ?? '')]);
    $prod = $buscar->fetch();
    if (!$prod) continue;                               // pieza inexistente u oculta: se ignora
    $sub = $prod['precio'] * $cant;
    $lineas[] = [$prod, $cant, $sub];
    $total += $sub; $num += $cant;
  }
  if (!$lineas) responder_json(['ok' => false, 'error' => 'Las piezas ya no están disponibles.'], 422);

  // Todo el pedido se guarda junto (transacción): o se guarda completo o nada
  $pdo->beginTransaction();
  $pdo->prepare('INSERT INTO pedidos (nombre, telefono, num_piezas, total) VALUES (?, ?, ?, ?)')
      ->execute([$nombre, $telefono, $num, $total]);
  $id = (int) $pdo->lastInsertId();
  $folio = 'COB-' . str_pad((string) $id, 5, '0', STR_PAD_LEFT);
  $pdo->prepare('UPDATE pedidos SET folio = ? WHERE id = ?')->execute([$folio, $id]);

  $det = $pdo->prepare('INSERT INTO pedido_detalle (pedido_id, producto_id, codigo, nombre, precio_unitario, cantidad, subtotal)
                        VALUES (?, ?, ?, ?, ?, ?, ?)');
  $respuesta = [];
  foreach ($lineas as [$prod, $cant, $sub]) {
    $det->execute([$id, $prod['id'], $prod['codigo'], $prod['nombre'], $prod['precio'], $cant, $sub]);
    $respuesta[] = ['codigo' => $prod['codigo'], 'nombre' => $prod['nombre'], 'precio' => (float) $prod['precio'], 'cantidad' => $cant, 'subtotal' => (float) $sub];
  }
  $pdo->commit();

  responder_json(['ok' => true, 'folio' => $folio, 'total' => (float) $total, 'piezas' => $respuesta]);
} catch (Throwable $e) {
  if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
  error_log('[api/pedido] ' . $e->getMessage());
  responder_json(['ok' => false, 'error' => 'No se pudo guardar el pedido.'], 500);
}
