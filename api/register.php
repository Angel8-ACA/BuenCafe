<?php
require __DIR__ . '/_bootstrap.php';

$d = read_json();
$email = strtolower(str_field($d, 'email', 190));
$pass  = is_string($d['password'] ?? null) ? $d['password'] : '';

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    fail('Escribe un correo válido.');
}
if (mb_strlen($pass) < 6 || strlen($pass) > 72) {
    fail('La contraseña debe tener entre 6 y 72 caracteres.');
}

$st = pdo()->prepare('SELECT id FROM users WHERE email = ?');
$st->execute([$email]);
if ($st->fetch()) {
    fail('Ya existe una cuenta con ese correo. Inicia sesión.', 409);
}

$name = mb_substr(explode('@', $email)[0], 0, 60);
$st = pdo()->prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)');
$st->execute([$name, $email, password_hash($pass, PASSWORD_DEFAULT)]);

login_user((int) pdo()->lastInsertId());
json_out(['ok' => true, 'user' => ['name' => $name, 'email' => $email]]);
