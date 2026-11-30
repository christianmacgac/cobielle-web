<?php
// asistente-ia.php — «Estrellita», la asesora de COBIELLE.
// El navegador solo habla con este archivo. La clave de la IA nunca sale del servidor.
require __DIR__ . '/ia-comun.php';

$WA = 'https://wa.me/524793923816';
function responder($t) { salida(['reply' => $t]); }

solo_post();
mismo_origen();

$in = json_decode((string) file_get_contents('php://input'), true);
if (!is_array($in)) $in = [];
$mensaje = trim((string) ($in['message'] ?? ''));
$historial = is_array($in['history'] ?? null) ? array_slice($in['history'], -8) : [];
if ($mensaje === '' || mb_strlen($mensaje) > 500) responder('¿Me cuentas tu pregunta en pocas palabras? ✨');

$key = clave_gemini();
if ($key === '') responder("Estoy terminando de prepararme ✨ Mientras tanto, escríbenos por WhatsApp y te atendemos: $WA");

$lim = limite('chat', 8, 100, 1200);
if ($lim === 'rate_min')    responder('Vas muy rápido 🙂 Espera unos segundos y vuelve a preguntarme.');
if ($lim === 'rate_day')    responder("Ya platicamos mucho hoy ✨ Para seguir, escríbenos por WhatsApp: $WA");
if ($lim === 'rate_global') responder("Estoy muy solicitada en este momento. Escríbenos por WhatsApp y te respondemos: $WA");

$sistema = @include __DIR__ . '/knowledge.php';
if (!is_string($sistema) || $sistema === '') $sistema = 'Eres Estrellita, asesora de la joyería COBIELLE. Responde breve y solo sobre la tienda.';

$contents = [];
foreach ($historial as $h) {
  $t = mb_substr((string) ($h['text'] ?? ''), 0, 1000);
  if ($t === '') continue;
  $contents[] = ['role' => (($h['role'] ?? '') === 'model') ? 'model' : 'user', 'parts' => [['text' => $t]]];
}
$contents[] = ['role' => 'user', 'parts' => [['text' => $mensaje]]];

$payload = [
  'system_instruction' => ['parts' => [['text' => $sistema]]],
  'contents' => $contents,
  'generationConfig' => ['temperature' => 0.5, 'topP' => 0.9, 'maxOutputTokens' => 600, 'thinkingConfig' => ['thinkingBudget' => 0]],
  'safetySettings' => [
    ['category' => 'HARM_CATEGORY_HARASSMENT', 'threshold' => 'BLOCK_ONLY_HIGH'],
    ['category' => 'HARM_CATEGORY_HATE_SPEECH', 'threshold' => 'BLOCK_ONLY_HIGH'],
    ['category' => 'HARM_CATEGORY_SEXUALLY_EXPLICIT', 'threshold' => 'BLOCK_ONLY_HIGH'],
    ['category' => 'HARM_CATEGORY_DANGEROUS_CONTENT', 'threshold' => 'BLOCK_ONLY_HIGH'],
  ],
];

$r = gemini($key, $payload, ['gemini-flash-lite-latest', 'gemini-3.5-flash-lite', 'gemini-flash-latest']);
if ($r === '') responder("Ahorita no puedo responder ✨ Escríbenos por WhatsApp y con gusto te ayudamos: $WA");
responder(trim($r));
