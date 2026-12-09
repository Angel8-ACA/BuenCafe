<?php
require __DIR__ . '/_bootstrap.php';

read_json();
$_SESSION = [];
if (ini_get('session.use_cookies')) {
    $p = session_get_cookie_params();
    setcookie(session_name(), '', time() - 3600, $p['path'], $p['domain'] ?? '', (bool) $p['secure'], true);
}
session_destroy();
json_out(['ok' => true]);
