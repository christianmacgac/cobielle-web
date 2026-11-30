<?php
// ia-comun.php — piezas compartidas por el asistente, el lector de fotos y los avisos.
// No se abre directo desde el navegador.
if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === 'ia-comun.php') { http_response_code(404); exit; }

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function salida($arr) { echo json_encode($arr, JSON_UNESCAPED_UNICODE); exit; }

// Solo peticiones POST
function solo_post() {
  if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { http_response_code(405); salida(['ok' => false, 'reason' => 'method']); }
}

// Solo desde la propia web (evita que otros sitios gasten la cuota)
function mismo_origen() {
  $host = strtolower($_SERVER['HTTP_HOST'] ?? '');
  $src  = $_SERVER['HTTP_ORIGIN'] ?? ($_SERVER['HTTP_REFERER'] ?? '');
  if ($src !== '') {
    $srcHost = strtolower((string) parse_url($src, PHP_URL_HOST));
    $port = parse_url($src, PHP_URL_PORT);
    if ($port) $srcHost .= ':' . $port;
    if ($srcHost === '' || $srcHost !== $host) { http_response_code(403); salida(['ok' => false, 'reason' => 'origin']); }
  }
}

// Límites de uso: por persona (minuto y día) y tope diario total
// Devuelve null si está bien, o 'rate_min' / 'rate_day' / 'rate_global'
function limite($nombre, $porMin, $porDia, $global) {
  $ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
  $tmp = sys_get_temp_dir();
  $now = time();
  $f = $tmp . '/cobielle_' . $nombre . '_' . md5($ip) . '.json';
  $st = is_file($f) ? json_decode((string) @file_get_contents($f), true) : [];
  if (!is_array($st)) $st = [];
  $min = array_filter($st, function ($t) use ($now) { return $t > $now - 60; });
  $dia = array_filter($st, function ($t) use ($now) { return $t > $now - 86400; });
  if (count($min) >= $porMin) return 'rate_min';
  if (count($dia) >= $porDia) return 'rate_day';
  $g = $tmp . '/cobielle_' . $nombre . '_global_' . date('Ymd') . '.txt';
  $gc = is_file($g) ? (int) @file_get_contents($g) : 0;
  if ($global > 0 && $gc >= $global) return 'rate_global';
  $st[] = $now;
  @file_put_contents($f, json_encode(array_values(array_slice($st, -300))), LOCK_EX);
  @file_put_contents($g, (string) ($gc + 1), LOCK_EX);
  return null;
}

// La clave de la IA vive SOLO en el servidor: entorno → fuera de public_html → secret_config.php
function clave_gemini() {
  $k = getenv('GEMINI_API_KEY');
  if (!$k && is_file(__DIR__ . '/../gemini_api_key.php')) { $k = @include __DIR__ . '/../gemini_api_key.php'; }
  if (!$k && is_file(__DIR__ . '/secret_config.php'))     { $k = @include __DIR__ . '/secret_config.php'; }
  $k = is_string($k) ? trim($k) : '';
  return ($k === '' || $k === 'TU_CLAVE_AQUI') ? '' : $k;
}

// Llamada a Gemini (capa gratuita). Recorre modelos si uno falla. Devuelve el texto o ''.
function gemini($key, $payload, $modelos, $timeout = 30) {
  foreach ($modelos as $m) {
    $url = 'https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($m) . ':generateContent';
    $ch = curl_init($url);
    curl_setopt_array($ch, [
      CURLOPT_RETURNTRANSFER => true,
      CURLOPT_POST           => true,
      CURLOPT_HTTPHEADER     => ['Content-Type: application/json', 'x-goog-api-key: ' . $key],  // clave en encabezado, no en la URL
      CURLOPT_POSTFIELDS     => json_encode($payload, JSON_UNESCAPED_UNICODE),
      CURLOPT_TIMEOUT        => $timeout,
    ]);
    $resp = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if ($resp === false || $code >= 400) { @error_log("[cobielle] $m http $code " . substr((string) $resp, 0, 200)); continue; }
    $d = json_decode($resp, true);
    $t = $d['candidates'][0]['content']['parts'][0]['text'] ?? '';
    if ($t !== '') return $t;
  }
  return '';
}
