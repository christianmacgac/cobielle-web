<?php
// lead.php — guarda los contactos que piden avisos de promociones.
// Se guardan FUERA de public_html si se puede (../cobielle_contactos.csv); si no,
// en la carpeta privado/ (protegida: nadie puede abrirla desde el navegador).
require __DIR__ . '/ia-comun.php';

solo_post();
mismo_origen();
if (limite('lead', 5, 30, 0)) salida(['ok' => false, 'reason' => 'rate']);

$in = json_decode((string) file_get_contents('php://input'), true);
if (!is_array($in)) $in = [];
if (empty($in['consent'])) salida(['ok' => false, 'reason' => 'consent']);

$nombre = mb_substr(trim(strip_tags((string) ($in['nombre'] ?? ''))), 0, 60);
$contacto = trim((string) ($in['contacto'] ?? ''));
$tel = preg_replace('/\D/', '', $contacto);
$esCorreo = filter_var($contacto, FILTER_VALIDATE_EMAIL) && mb_strlen($contacto) <= 120;
$esTel = strlen($tel) >= 10 && strlen($tel) <= 13;
if (!$esCorreo && !$esTel) salida(['ok' => false, 'reason' => 'contacto']);

// Evita que una celda se interprete como fórmula al abrir en Excel
function celda($v) { $v = (string) $v; return preg_match('/^[=+\-@]/', $v) ? "'" . $v : $v; }

$fila = [date('Y-m-d H:i'), celda($nombre), $esCorreo ? $contacto : '', $esTel ? $tel : '', 'Avisos de promociones'];

$destinos = [__DIR__ . '/..', __DIR__ . '/privado'];
$ok = false;
foreach ($destinos as $dir) {
  if (!is_dir($dir) || !is_writable($dir)) continue;
  $csv = $dir . '/cobielle_contactos.csv';
  $nuevo = !is_file($csv);
  $fh = @fopen($csv, 'a');
  if (!$fh) continue;
  if (flock($fh, LOCK_EX)) {
    if ($nuevo) { fwrite($fh, "\xEF\xBB\xBF"); fputcsv($fh, ['fecha', 'nombre', 'correo', 'whatsapp', 'para']); }
    fputcsv($fh, $fila);
    flock($fh, LOCK_UN);
    $ok = true;
  }
  fclose($fh);
  if ($ok) break;
}
salida(['ok' => $ok]);
