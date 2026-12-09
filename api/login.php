<?php
require __DIR__ . '/_bootstrap.php';

$d = read_json();
$email = strtolower(str_field($d, 'email', 190));
$pass  = is_string($d['password'] ?? null) ? $d['password'] : '';

// Límite simple de intentos por sesión: 6 fallos cada 5 minutos.
$now = time();
$_SESSION['tries'] = array_values(array_filter($_SESSION['tries'] ?? [], fn($t) => $t > $now - 300));
if (count($_SESSION['tries']) >= 6) {
    fail('Demasiados intentos. Espera unos minutos e inténtalo de nuevo.', 429);
}

$st = pdo()->prepare('SELECT id, name, email, password_hash FROM users WHERE email = ?');
$st->execute([$email]);
$u = $st->fetch();

if (!$u || !password_verify($pass, $u['password_hash'])) {
    $_SESSION['tries'][] = $now;
    fail('Correo o contraseña incorrectos.', 401);
}

$_SESSION['tries'] = [];
login_user((int) $u['id']);
json_out(['ok' => true, 'user' => ['name' => $u['name'], 'email' => $u['email']]]);
