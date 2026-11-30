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

// Registro de intentos (solo códigos y mensajes de Google, nunca la clave), para diagnosticar
$GLOBALS['GEMINI_DIAG'] = [];

// Pide a Google la lista de modelos disponibles para esta clave (se guarda 12 horas)
function modelos_disponibles($key) {
  $cache = sys_get_temp_dir() . '/cobielle_modelos_' . md5($key) . '.json';
  if (is_file($cache) && filemtime($cache) > time() - 43200) {
    $l = json_decode((string) @file_get_contents($cache), true);
    if (is_array($l)) return $l;
  }
  $ch = curl_init('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200');
  curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 20, CURLOPT_HTTPHEADER => ['x-goog-api-key: ' . $key]]);
  $r = curl_exec($ch); curl_close($ch);
  $d = json_decode((string) $r, true);
  $lista = [];
  foreach (($d['models'] ?? []) as $m) {
    $nombre = str_replace('models/', '', (string) ($m['name'] ?? ''));
    $metodos = $m['supportedGenerationMethods'] ?? [];
    // Solo modelos "flash" de texto que sirvan para generar respuestas
    if (!in_array('generateContent', $metodos, true)) continue;
    if (strpos($nombre, 'flash') === false) continue;
    if (preg_match('/image|tts|live|audio|embedding|exp|omni/i', $nombre)) continue;  // omni: sin cuota en la versión gratis
    $lista[] = $nombre;
  }
  // Primero los estables (sin "preview"), los más nuevos al principio
  usort($lista, function ($x, $y) {
    $px = strpos($x, 'preview') !== false; $py = strpos($y, 'preview') !== false;
    if ($px !== $py) return $px ? 1 : -1;
    return strcmp($y, $x);
  });
  @file_put_contents($cache, json_encode($lista));
  return $lista;
}

// Una llamada a un modelo. Regresa [texto, código HTTP, mensaje de error]
function gemini_una($key, $modelo, $payload, $timeout) {
  $ch = curl_init('https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($modelo) . ':generateContent');
  curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST           => true,
    CURLOPT_HTTPHEADER     => ['Content-Type: application/json', 'x-goog-api-key: ' . $key],  // clave en encabezado, no en la URL
    CURLOPT_POSTFIELDS     => json_encode($payload, JSON_UNESCAPED_UNICODE),
    CURLOPT_TIMEOUT        => $timeout,
  ]);
  $resp = curl_exec($ch);
  $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
  $err  = curl_error($ch);
  curl_close($ch);
  $d = json_decode((string) $resp, true);
  $texto = $d['candidates'][0]['content']['parts'][0]['text'] ?? '';
  $msg = $err ?: (string) ($d['error']['message'] ?? ($texto === '' ? 'respuesta vacía' : ''));
  return [$texto, $code, mb_substr($msg, 0, 160)];
}

// Llamada a Gemini (capa gratuita). Prueba los modelos indicados; si ninguno responde,
// usa los modelos que Google tenga disponibles para la clave. Devuelve el texto o ''.
function gemini($key, $payload, $modelos, $timeout = 30) {
  $probados = [];
  $intentar = function ($m) use ($key, $payload, $timeout, &$probados) {
    if (isset($probados[$m]) || count($probados) >= 5) return '';
    $probados[$m] = true;
    list($t, $code, $msg) = gemini_una($key, $m, $payload, $timeout);
    // Algunos modelos no aceptan apagar el "razonamiento": se reintenta sin esa opción
    if ($t === '' && $code === 400 && isset($payload['generationConfig']['thinkingConfig'])) {
      $p2 = $payload; unset($p2['generationConfig']['thinkingConfig']);
      list($t, $code, $msg) = gemini_una($key, $m, $p2, $timeout);
    }
    $GLOBALS['GEMINI_DIAG'][] = "$m: HTTP $code" . ($t === '' ? " · $msg" : ' · ok');
    if ($t === '') @error_log("[cobielle] $m http $code $msg");
    return $t;
  };
  foreach ($modelos as $m) { $t = $intentar($m); if ($t !== '') return $t; }
  foreach (modelos_disponibles($key) as $m) { $t = $intentar($m); if ($t !== '') return $t; }
  return '';
}
