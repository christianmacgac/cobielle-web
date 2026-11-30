<?php
// setup.php — activar a Estrellita y al lector de fotos UNA sola vez, desde el navegador.
// La clave se valida con Google y se guarda en el servidor (fuera de public_html si se puede).
// Nunca se muestra ni se registra. Cuando quede activada, puedes borrar este archivo.

$OUT = __DIR__ . '/../gemini_api_key.php';
$IN  = __DIR__ . '/secret_config.php';

function leer($out, $in) {
  foreach ([$out, $in] as $f) { if (is_file($f)) { $v = @include $f; if (is_string($v) && trim($v) !== '' && trim($v) !== 'TU_CLAVE_AQUI') return trim($v); } }
  return '';
}
function guardar($out, $in, $k) {
  $c = "<?php return '" . str_replace(["\\", "'"], ["\\\\", "\\'"], $k) . "';\n";
  if (@file_put_contents($out, $c) !== false) return true;
  return @file_put_contents($in, $c) !== false;
}
function validar($k) {
  if (!function_exists('curl_init')) return false;
  // La clave va en un encabezado (sirve para los dos formatos de clave)
  $ch = curl_init('https://generativelanguage.googleapis.com/v1beta/models');
  curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 20, CURLOPT_HTTPHEADER => ['x-goog-api-key: ' . $k]]);
  $r = curl_exec($ch); $c = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
  return $r !== false && $c === 200;
}

$lista = leer($OUT, $IN) !== '';

// Prueba de diagnóstico: setup.php?probar=1 muestra si la IA responde (nunca muestra la clave)
$prueba = null;
if ($lista && isset($_GET['probar'])) {
  $_SERVER['SCRIPT_FILENAME'] = __FILE__;   // ia-comun.php solo se carga desde otro archivo
  require __DIR__ . '/ia-comun.php';
  header('Content-Type: text/html; charset=utf-8');
  // Límite para que nadie gaste la cuota con esta prueba: 2 por minuto, 10 al día por persona, 20 al día en total
  if (limite('prueba', 2, 10, 20)) { $prueba = ['ok' => false, 'intentos' => ['Límite de pruebas alcanzado, intenta más tarde.'], 'disponibles' => []]; }
  else {
  $r = gemini(leer($OUT, $IN), ['contents' => [['role' => 'user', 'parts' => [['text' => 'Responde solo: hola']]]],
    'generationConfig' => ['maxOutputTokens' => 20, 'thinkingConfig' => ['thinkingBudget' => 0]]], ['gemini-flash-lite-latest', 'gemini-flash-latest'], 20);
  $prueba = ['ok' => $r !== '', 'intentos' => $GLOBALS['GEMINI_DIAG'], 'disponibles' => array_slice(modelos_disponibles(leer($OUT, $IN)), 0, 8)];
  }
}
$msg = ''; $tono = '';
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
  if ($lista) { $msg = 'La clave ya está activada. Por seguridad no se puede cambiar desde aquí.'; $tono = 'info'; }
  else {
    $k = trim((string) ($_POST['clave'] ?? ''));
    // Google entrega claves que empiezan con «AIza» (formato clásico) o con «AQ.» (formato nuevo)
    if ($k === '' || !(strpos($k, 'AIza') === 0 || strpos($k, 'AQ.') === 0) || !preg_match('/^[A-Za-z0-9_.\-]{30,200}$/', $k)) { $msg = 'La clave debe empezar con «AIza» o «AQ.». Revísala y vuelve a pegarla.'; $tono = 'warn'; }
    elseif (!validar($k)) { $msg = 'Google no reconoció esa clave. Revisa que la copiaste completa.'; $tono = 'warn'; }
    elseif (guardar($OUT, $IN, $k)) { $lista = true; $msg = '¡Listo! Estrellita y el lector de fotos ya están activados ✨'; $tono = 'ok'; }
    else { $msg = 'La clave es válida pero no se pudo guardar. Avísale a quien administra el hosting.'; $tono = 'warn'; }
  }
}
?><!DOCTYPE html>
<html lang="es-MX">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Activar asistente · COBIELLE</title>
<style>
  :root{--bg:#FFFAFC;--r1:#FCE7F3;--r2:#FBCFE8;--ac:#C2185B;--tinta:#2E2629;--suave:#6E5F67}
  *{box-sizing:border-box;margin:0}
  body{font-family:"Segoe UI",system-ui,-apple-system,sans-serif;background:radial-gradient(60% 50% at 50% 0%,var(--r1),var(--bg));color:var(--tinta);min-height:100vh;display:grid;place-items:center;padding:24px;line-height:1.6}
  .caja{width:100%;max-width:480px;background:#fff;border:1px solid var(--r2);border-radius:24px;padding:30px;box-shadow:0 30px 60px -30px rgba(194,24,91,.35)}
  h1{font-family:Georgia,serif;font-weight:500;font-size:1.7rem;margin-bottom:6px}
  p{color:var(--suave);font-size:.95rem;margin-bottom:14px}
  ol{color:var(--suave);font-size:.92rem;margin:0 0 16px 18px}
  a{color:var(--ac)}
  input{width:100%;padding:13px 16px;border-radius:999px;border:1px solid var(--r2);font:inherit}
  input:focus{outline:0;border-color:var(--ac)}
  button{width:100%;margin-top:10px;padding:13px;border:0;border-radius:999px;background:var(--ac);color:#fff;font:inherit;font-weight:600;cursor:pointer}
  .msg{margin-top:14px;padding:12px 14px;border-radius:14px;font-size:.92rem}
  .ok{background:#ECFDF3;color:#14532D}.warn{background:#FFF4E5;color:#7C2D12}.info{background:var(--r1);color:var(--tinta)}
  .estado{display:inline-block;font-size:.78rem;padding:3px 10px;border-radius:999px;background:var(--r1);color:var(--ac);margin-bottom:12px}
</style>
</head>
<body>
<main class="caja">
  <h1>✦ Activar a Estrellita</h1>
  <span class="estado"><?php echo $lista ? 'Activada ✓' : 'Pendiente'; ?></span>
  <?php if (!$lista): ?>
    <p>Pega aquí la clave gratuita de la IA de Google. Se guarda en el servidor y nunca se muestra a las clientas.</p>
    <ol>
      <li>Entra a <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> con tu cuenta de Google.</li>
      <li>Toca «Crear clave de API» y cópiala (empieza con <b>AIza</b> o <b>AQ.</b>).</li>
      <li>Pégala abajo y toca «Activar».</li>
    </ol>
    <form method="post" autocomplete="off">
      <input name="clave" type="password" placeholder="AIza… o AQ.…" required aria-label="Clave de la IA">
      <button type="submit">Activar</button>
    </form>
  <?php else: ?>
    <p>Todo listo. Por seguridad, ya puedes borrar el archivo <b>setup.php</b> del hosting.</p>
  <?php endif; ?>
  <?php if ($prueba !== null): ?>
    <div class="msg <?php echo $prueba['ok'] ? 'ok' : 'warn'; ?>">Prueba de la IA: <?php echo $prueba['ok'] ? 'responde ✓' : 'no responde'; ?></div>
    <pre style="white-space:pre-wrap;font-size:.8rem;color:#6E5F67"><?php echo htmlspecialchars(implode("\n", $prueba['intentos']) . "\nModelos disponibles: " . implode(', ', $prueba['disponibles'])); ?></pre>
  <?php endif; ?>
  <?php if ($msg): ?><div class="msg <?php echo $tono; ?>"><?php echo htmlspecialchars($msg, ENT_QUOTES, 'UTF-8'); ?></div><?php endif; ?>
</main>
</body>
</html>
