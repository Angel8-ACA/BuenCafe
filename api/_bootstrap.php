<?php
/**
 * Funciones comunes de la API (sesión, JSON, conexión a MySQL).
 * Los archivos que empiezan con "_" no son endpoints.
 */
declare(strict_types=1);

require __DIR__ . '/config.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

session_set_cookie_params([
    'lifetime' => 0,
    'path'     => '/',
    'httponly' => true,
    'samesite' => 'Lax',
    'secure'   => !empty($_SERVER['HTTPS']),
]);
session_name('buencafe_sid');
session_start();

function json_out(array $data, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function fail(string $message, int $status = 400): void
{
    json_out(['ok' => false, 'error' => $message], $status);
}

set_exception_handler(function (Throwable $e): void {
    error_log('[buen-cafe] ' . $e->getMessage());
    $out = ['ok' => false, 'error' => 'Error del servidor. Revisa que MySQL esté encendido y que importaste database.sql.'];
    if (DEBUG) {
        $out['debug'] = $e->getMessage();
    }
    json_out($out, 500);
});

function pdo(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $dsn = 'mysql:host=' . DB_HOST . ';port=' . DB_PORT . ';dbname=' . DB_NAME . ';charset=utf8mb4';
        $pdo = new PDO($dsn, DB_USER, DB_PASS, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
    }
    return $pdo;
}

/** Exige POST con JSON (el tipo application/json evita envíos desde formularios de otros sitios). */
function read_json(): array
{
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        fail('Método no permitido.', 405);
    }
    $type = $_SERVER['CONTENT_TYPE'] ?? '';
    if (stripos($type, 'application/json') !== 0) {
        fail('Formato no válido.', 415);
    }
    $data = json_decode(file_get_contents('php://input') ?: '', true);
    if (!is_array($data)) {
        fail('Datos no válidos.');
    }
    return $data;
}

function str_field(array $data, string $key, int $max = 255): string
{
    $v = $data[$key] ?? '';
    $v = is_string($v) ? trim($v) : '';
    return mb_substr($v, 0, $max);
}

function current_user(): ?array
{
    if (empty($_SESSION['uid'])) {
        return null;
    }
    $st = pdo()->prepare('SELECT id, name, email FROM users WHERE id = ?');
    $st->execute([$_SESSION['uid']]);
    $u = $st->fetch();
    return $u ?: null;
}

function login_user(int $id): void
{
    session_regenerate_id(true);
    $_SESSION['uid'] = $id;
}
