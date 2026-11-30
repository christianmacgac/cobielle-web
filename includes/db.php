<?php
// =====================================================================
// COBIELLE · Conexión a MySQL con PDO
// Todas las consultas de la web usan esta conexión y "consultas
// preparadas" (los datos de la clienta nunca se pegan dentro del SQL),
// lo que protege contra la inyección SQL.
// =====================================================================
if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === 'db.php') { http_response_code(404); exit; }

function config() {
  static $cfg = null;
  if ($cfg === null) {
    $archivo = __DIR__ . '/../config.php';
    if (!is_file($archivo)) {
      throw new RuntimeException('Falta config.php (copia config.example.php y llénalo).');
    }
    $cfg = require $archivo;
  }
  return $cfg;
}

function db() {
  static $pdo = null;
  if ($pdo === null) {
    $c = config();
    $dsn = 'mysql:host=' . $c['db_host'] . ';dbname=' . $c['db_name'] . ';charset=utf8mb4';
    $pdo = new PDO($dsn, $c['db_user'], $c['db_pass'], [
      PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,   // errores como excepciones
      PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,         // filas como arreglos con nombre
      PDO::ATTR_EMULATE_PREPARES   => false,                    // consultas preparadas reales
    ]);
  }
  return $pdo;
}

// Respuesta JSON para los archivos de api/
function responder_json($datos, $codigo = 200) {
  http_response_code($codigo);
  header('Content-Type: application/json; charset=utf-8');
  header('X-Content-Type-Options: nosniff');
  echo json_encode($datos, JSON_UNESCAPED_UNICODE);
  exit;
}

// Solo acepta peticiones que vengan de la propia web
function exigir_mismo_origen() {
  $host = strtolower($_SERVER['HTTP_HOST'] ?? '');
  $origen = $_SERVER['HTTP_ORIGIN'] ?? ($_SERVER['HTTP_REFERER'] ?? '');
  if ($origen === '') return;
  $h = strtolower((string) parse_url($origen, PHP_URL_HOST));
  $p = parse_url($origen, PHP_URL_PORT);
  if ($p) $h .= ':' . $p;
  if ($h !== $host) responder_json(['ok' => false, 'error' => 'origen'], 403);
}

// Lee el cuerpo JSON de una petición POST
function leer_json() {
  $d = json_decode((string) file_get_contents('php://input'), true);
  return is_array($d) ? $d : [];
}
