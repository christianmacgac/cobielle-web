<?php
// lector-foto.php — la clienta sube la foto de una pieza y la IA describe su estilo
// y sugiere categorías del catálogo. La foto no se guarda. La clave nunca sale del servidor.
require __DIR__ . '/ia-comun.php';

function falla($r) { salida(['ok' => false, 'reason' => $r]); }

solo_post();
mismo_origen();

$MAX = 8 * 1024 * 1024;
if (empty($_FILES['foto']) || !is_uploaded_file($_FILES['foto']['tmp_name'] ?? '')) falla('sin_archivo');
$f = $_FILES['foto'];
if (($f['error'] ?? 1) !== 0) falla('subida');
if (($f['size'] ?? 0) <= 0 || $f['size'] > $MAX) falla('tamano');

$mime = '';
if (function_exists('finfo_open')) { $fi = finfo_open(FILEINFO_MIME_TYPE); $mime = (string) finfo_file($fi, $f['tmp_name']); finfo_close($fi); }
$mime = strtolower(trim($mime ?: (string) ($f['type'] ?? '')));
if ($mime === 'image/jpg') $mime = 'image/jpeg';
if (!in_array($mime, ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'], true)) falla('tipo');

$key = clave_gemini();
if ($key === '') falla('sin_clave');

$lim = limite('foto', 6, 40, 400);
if ($lim) falla($lim);

$bytes = @file_get_contents($f['tmp_name']);
if ($bytes === false || $bytes === '') falla('lectura');

$CATS = ['brazaletes', 'separadores', 'colgantes', 'mini', 'letras', 'spacers', 'eslabones', 'aretes', 'anillos', 'collares', 'cadenas', 'clips'];

$INSTR = <<<'TXT'
Eres asesora de una joyería que vende brazaletes para charms, charms, aretes, anillos y collares. Te doy la foto que subió una clienta. Devuelve EXCLUSIVAMENTE un objeto JSON válido (sin texto adicional) con EXACTAMENTE estas claves:
{
  "es_joyeria": true/false,
  "titulo": string corto (máx. 6 palabras) que nombre lo que se ve, p. ej. "Charm de corazón con circonias",
  "descripcion": string de 1 a 2 frases, en español de México, cálida, describiendo forma, detalles y estilo,
  "estilo": arreglo de 2 a 4 palabras de estilo (p. ej. "romántico", "minimalista", "brillante", "infantil", "natural"),
  "tono": "plata" | "oro" | "rosa" | "mixto" | null,
  "categorias": arreglo de 1 a 3 valores tomados SOLO de esta lista: ["brazaletes","separadores","colgantes","mini","letras","spacers","eslabones","aretes","anillos","collares","cadenas","clips"]
}
Guía de categorías: brazaletes = pulsera/brazalete base; separadores = charm redondo o de corazón que se ensarta y queda fijo; colgantes = charm que cuelga de una argolla; mini = cuentas o beads de cristal tipo murano; letras = charm con forma de letra; spacers = aros delgados; eslabones = charms tipo eslabón; aretes = aretes o arracadas; anillos; collares; cadenas = cadenita de seguridad; clips = clip o broche de seguridad.
Reglas: si la foto muestra una pulsera con varios charms, incluye "brazaletes" y los tipos de charms que veas. Si NO es joyería, pon "es_joyeria": false y deja las demás claves con valores vacíos o null. No menciones marcas. No inventes lo que no se ve.
TXT;

$payload = [
  'contents' => [[ 'role' => 'user', 'parts' => [
    ['inline_data' => ['mime_type' => $mime, 'data' => base64_encode($bytes)]],
    ['text' => $INSTR],
  ]]],
  'generationConfig' => ['temperature' => 0.2, 'maxOutputTokens' => 500, 'responseMimeType' => 'application/json', 'thinkingConfig' => ['thinkingBudget' => 0]],
];

$t = gemini($key, $payload, ['gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-3.8-flash'], 45);
if ($t === '') falla('ia');

$t = trim(preg_replace('/^```(?:json)?|```$/i', '', trim($t)));
$a = strpos($t, '{'); $b = strrpos($t, '}');
$d = ($a !== false && $b !== false) ? json_decode(substr($t, $a, $b - $a + 1), true) : null;
if (!is_array($d)) falla('ia');
if (empty($d['es_joyeria'])) falla('no_joyeria');

$cats = array_values(array_intersect(array_map('strval', (array) ($d['categorias'] ?? [])), $CATS));
$estilo = array_slice(array_values(array_filter(array_map(function ($s) { return mb_substr(trim((string) $s), 0, 24); }, (array) ($d['estilo'] ?? [])))), 0, 4);
$tono = in_array($d['tono'] ?? null, ['plata', 'oro', 'rosa'], true) ? $d['tono'] : null;

salida([
  'ok' => true,
  'titulo' => mb_substr(trim((string) ($d['titulo'] ?? '')), 0, 60),
  'descripcion' => mb_substr(trim((string) ($d['descripcion'] ?? '')), 0, 400),
  'estilo' => $estilo,
  'tono' => $tono,
  'categorias' => array_slice($cats, 0, 3),
]);
