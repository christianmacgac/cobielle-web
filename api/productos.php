<?php
// =====================================================================
// api/productos.php · Catálogo leído de MySQL, por páginas
// Parámetros (GET): categoria, q (búsqueda), orden, pagina, por_pagina, tono
// Responde: { total, pagina, por_pagina, piezas:[...] }
// =====================================================================
require __DIR__ . '/../includes/db.php';

try {
  $categoria = trim((string) ($_GET['categoria'] ?? ''));
  $q         = trim((string) ($_GET['q'] ?? ''));
  $orden     = (string) ($_GET['orden'] ?? 'catalogo');
  $tono      = (string) ($_GET['tono'] ?? '');
  $pagina    = max(1, (int) ($_GET['pagina'] ?? 1));
  $porPagina = min(60, max(1, (int) ($_GET['por_pagina'] ?? 24)));

  // Se arma el filtro con marcadores (?) — los valores van aparte (consulta preparada)
  $where = ['p.disponible = 1'];
  $params = [];
  if ($categoria !== '' && $categoria !== 'todas') { $where[] = 'c.slug = ?'; $params[] = $categoria; }
  if (in_array($tono, ['plata', 'oro', 'rosa'], true)) { $where[] = 'p.tono = ?'; $params[] = $tono; }
  if ($q !== '') {
    // Cada palabra debe aparecer en el código, el nombre o la categoría
    foreach (preg_split('/\s+/', mb_substr($q, 0, 60)) as $palabra) {
      $where[] = '(p.codigo LIKE ? OR p.nombre LIKE ? OR c.nombre LIKE ?)';
      $like = '%' . $palabra . '%';
      array_push($params, $like, $like, $like);
    }
  }
  $sqlWhere = 'WHERE ' . implode(' AND ', $where);

  // Orden: lista fija (nunca se pega texto de la clienta en el ORDER BY)
  $ordenes = [
    'catalogo'    => 'c.orden, p.orden',
    'precio-asc'  => 'p.precio ASC, c.orden, p.orden',
    'precio-desc' => 'p.precio DESC, c.orden, p.orden',
  ];
  $orderBy = $ordenes[$orden] ?? $ordenes['catalogo'];
  // Si se busca un código exacto (C25), esa pieza va primero
  $exacto = '';
  if ($q !== '') { $exacto = '(p.codigo = ?) DESC, '; }

  $pdo = db();
  $st = $pdo->prepare("SELECT COUNT(*) FROM productos p JOIN categorias c ON c.id = p.categoria_id $sqlWhere");
  $st->execute($params);
  $total = (int) $st->fetchColumn();

  $offset = ($pagina - 1) * $porPagina;
  $sql = "SELECT p.id, p.codigo, p.nombre, c.slug AS categoria, p.precio, p.imagen, p.medidas, p.tono, p.entrega
          FROM productos p JOIN categorias c ON c.id = p.categoria_id
          $sqlWhere ORDER BY $exacto$orderBy LIMIT $porPagina OFFSET $offset";
  $st = $pdo->prepare($sql);
  $st->execute($q !== '' ? array_merge($params, [strtoupper($q)]) : $params);

  $piezas = array_map(function ($f) {
    return [
      'id' => $f['codigo'], 'codigo' => $f['codigo'], 'nombre' => $f['nombre'],
      'categoria' => $f['categoria'], 'precio' => (float) $f['precio'],
      'foto' => $f['imagen'] !== null, 'medidas' => (string) $f['medidas'],
      'tono' => (string) $f['tono'], 'entrega' => $f['entrega'],
    ];
  }, $st->fetchAll());

  responder_json(['total' => $total, 'pagina' => $pagina, 'por_pagina' => $porPagina, 'piezas' => $piezas]);
} catch (Throwable $e) {
  error_log('[api/productos] ' . $e->getMessage());
  responder_json(['error' => 'No se pudo leer el catálogo'], 500);
}
