<?php
// =====================================================================
// COBIELLE · Instalador (se usa UNA sola vez, desde el navegador)
// 1. Pide los datos de la base MySQL creada en hPanel.
// 2. Crea config.php con esos datos.
// 3. Crea las tablas (database/schema.sql) y las categorías (datos_iniciales.sql).
// 4. Carga las piezas del catálogo (database/catalogo.json).
// Al terminar se bloquea solo (archivo instalado.lock) y conviene borrarlo.
// =====================================================================
$LOCK = __DIR__ . '/instalado.lock';
$msg = ''; $ok = false; $detalle = [];

function ejecutar_sql(PDO $pdo, $archivo) {
  // Quita comentarios y separa por ";" al final de línea
  $sql = preg_replace('/^\s*--.*$/m', '', file_get_contents($archivo));
  foreach (preg_split('/;\s*\n/', $sql) as $sentencia) {
    if (trim($sentencia) !== '') $pdo->exec($sentencia);
  }
}

if (is_file($LOCK)) {
  $msg = 'La tienda ya está instalada. Por seguridad, borra instalar.php del hosting.';
} elseif (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
  $c = [
    'db_host' => trim($_POST['db_host'] ?? 'localhost') ?: 'localhost',
    'db_name' => trim($_POST['db_name'] ?? ''),
    'db_user' => trim($_POST['db_user'] ?? ''),
    'db_pass' => (string) ($_POST['db_pass'] ?? ''),
    'whatsapp' => '524793923816',
  ];
  try {
    // 1) Probar la conexión
    $pdo = new PDO('mysql:host=' . $c['db_host'] . ';dbname=' . $c['db_name'] . ';charset=utf8mb4', $c['db_user'], $c['db_pass'],
      [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);

    // 2) Guardar config.php
    $contenido = "<?php\n// Datos de conexión (creado por instalar.php). NO se sube a GitHub.\nreturn " . var_export($c, true) . ";\n";
    if (file_put_contents(__DIR__ . '/config.php', $contenido) === false) throw new RuntimeException('No se pudo crear config.php (permisos).');

    // 3) Tablas y categorías
    ejecutar_sql($pdo, __DIR__ . '/database/schema.sql');
    ejecutar_sql($pdo, __DIR__ . '/database/datos_iniciales.sql');
    $detalle[] = 'Tablas creadas: categorias, productos, pedidos, pedido_detalle, mensajes_contacto, usuarios_admin.';

    // 4) Catálogo (misma lógica que database/importar_catalogo.php)
    $json = json_decode(file_get_contents(__DIR__ . '/database/catalogo.json'), true);
    $cats = [];
    foreach ($pdo->query('SELECT id, slug FROM categorias') as $f) $cats[$f['slug']] = (int) $f['id'];
    $st = $pdo->prepare('INSERT INTO productos (codigo, nombre, categoria_id, precio, imagen, medidas, tono, orden)
                         VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    $pdo->beginTransaction();
    $n = 0;
    foreach ($json['piezas'] as $i => $p) {
      if (!isset($cats[$p['categoria']])) continue;
      $st->execute([
        $p['id'], $p['nombre'] ?: $p['id'], $cats[$p['categoria']], $p['precio'],
        $p['foto'] ? 'assets/productos/' . $p['id'] . '.webp' : null,
        $p['medidas'] !== '' ? $p['medidas'] : null,
        in_array($p['tono'], ['plata', 'oro', 'rosa'], true) ? $p['tono'] : null,
        $i + 1,
      ]);
      $n++;
    }
    $pdo->commit();
    $detalle[] = "Piezas cargadas: $n.";

    file_put_contents($LOCK, date('c'));
    $ok = true;
    $msg = '¡Tienda instalada! Ya puedes abrir la página principal.';
  } catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    $msg = 'No se pudo instalar: ' . $e->getMessage();
  }
}
?><!DOCTYPE html>
<html lang="es-MX">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Instalar · COBIELLE</title>
<style>
  body{font-family:"Segoe UI",system-ui,sans-serif;background:#FFFAFC;color:#2E2629;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px}
  .caja{background:#fff;border:1px solid #FBCFE8;border-radius:24px;padding:28px;max-width:460px;width:100%}
  h1{font-family:Georgia,serif;font-weight:500;margin:0 0 8px}
  p,li{color:#6E5F67;font-size:.95rem}
  label{display:block;margin-top:12px;font-size:.88rem}
  input{width:100%;box-sizing:border-box;padding:12px 14px;border:1px solid #FBCFE8;border-radius:12px;font:inherit;margin-top:4px}
  button,.btn{display:block;width:100%;margin-top:16px;padding:13px;border:0;border-radius:999px;background:#C2185B;color:#fff;font:inherit;font-weight:600;cursor:pointer;text-align:center;text-decoration:none}
  .msg{margin-top:14px;padding:12px;border-radius:12px;background:#FCE7F3}
  .ok{background:#ECFDF3;color:#14532D}
</style>
</head>
<body>
<main class="caja">
  <h1>✦ Instalar COBIELLE</h1>
  <?php if ($ok): ?>
    <div class="msg ok"><?php echo htmlspecialchars($msg); ?></div>
    <ul><?php foreach ($detalle as $d) echo '<li>' . htmlspecialchars($d) . '</li>'; ?></ul>
    <p><strong>Importante:</strong> borra el archivo <b>instalar.php</b> del Administrador de archivos.</p>
    <a class="btn" href="./">Abrir la tienda</a>
  <?php elseif (is_file($LOCK)): ?>
    <div class="msg"><?php echo htmlspecialchars($msg); ?></div>
  <?php else: ?>
    <p>Pega los datos de la base de datos MySQL que creaste en hPanel (Bases de datos → Administración).</p>
    <form method="post" autocomplete="off">
      <label>Servidor<input name="db_host" value="localhost"></label>
      <label>Nombre de la base de datos<input name="db_name" required placeholder="u123456789_cobielle"></label>
      <label>Usuario<input name="db_user" required placeholder="u123456789_zai"></label>
      <label>Contraseña<input name="db_pass" type="password" required></label>
      <button type="submit">Instalar tienda</button>
    </form>
    <?php if ($msg): ?><div class="msg"><?php echo htmlspecialchars($msg); ?></div><?php endif; ?>
  <?php endif; ?>
</main>
</body>
</html>
