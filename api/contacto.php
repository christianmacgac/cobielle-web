<?php
// =====================================================================
// api/contacto.php · Formulario "Contacto y pedidos especiales"
// Valida, frena el spam (campo trampa + límite por IP) y guarda en
// la tabla mensajes_contacto.
// =====================================================================
require __DIR__ . '/../includes/db.php';
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') responder_json(['ok' => false], 405);
exigir_mismo_origen();

$in = leer_json();

// Campo trampa: las personas no lo ven; los robots lo llenan
if (!empty($in['sitio_web'])) responder_json(['ok' => true]);

$nombre  = mb_substr(trim(strip_tags((string) ($in['nombre'] ?? ''))), 0, 80);
$wa      = preg_replace('/\D/', '', (string) ($in['whatsapp'] ?? ''));
$correo  = trim((string) ($in['correo'] ?? ''));
$tipo    = (string) ($in['tipo'] ?? 'duda');
$mensaje = mb_substr(trim(strip_tags((string) ($in['mensaje'] ?? ''))), 0, 2000);
$acepto  = !empty($in['acepto']);

$errores = [];
if (mb_strlen($nombre) < 2) $errores[] = 'Escribe tu nombre.';
if (strlen($wa) < 10 || strlen($wa) > 13) $errores[] = 'Escribe un WhatsApp de 10 dígitos.';
if ($correo !== '' && !filter_var($correo, FILTER_VALIDATE_EMAIL)) $errores[] = 'Revisa tu correo.';
if (!in_array($tipo, ['duda', 'cotizacion', 'mayoreo', 'otro'], true)) $tipo = 'otro';
if (mb_strlen($mensaje) < 5) $errores[] = 'Escribe tu mensaje.';
if (!$acepto) $errores[] = 'Debes aceptar el aviso de privacidad.';
if ($errores) responder_json(['ok' => false, 'error' => implode(' ', $errores)], 422);

try {
  $pdo = db();
  $ip = $_SERVER['REMOTE_ADDR'] ?? '';
  // Límite: máximo 3 mensajes por IP en 10 minutos
  $st = $pdo->prepare('SELECT COUNT(*) FROM mensajes_contacto WHERE ip = ? AND fecha > (NOW() - INTERVAL 10 MINUTE)');
  $st->execute([$ip]);
  if ((int) $st->fetchColumn() >= 3) responder_json(['ok' => false, 'error' => 'Ya recibimos tus mensajes. Espera unos minutos o escríbenos por WhatsApp.'], 429);

  $pdo->prepare('INSERT INTO mensajes_contacto (nombre, whatsapp, correo, tipo, mensaje, acepto_privacidad, ip) VALUES (?, ?, ?, ?, ?, 1, ?)')
      ->execute([$nombre, $wa, $correo !== '' ? $correo : null, $tipo, $mensaje, $ip]);
  responder_json(['ok' => true]);
} catch (Throwable $e) {
  error_log('[api/contacto] ' . $e->getMessage());
  responder_json(['ok' => false, 'error' => 'No se pudo enviar. Escríbenos por WhatsApp.'], 500);
}
