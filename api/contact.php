<?php
require __DIR__ . '/_bootstrap.php';

$d = read_json();
$name  = str_field($d, 'name', 100);
$email = strtolower(str_field($d, 'email', 190));
$msg   = str_field($d, 'message', 2000);

if (mb_strlen($name) < 2)                         { fail('Escribe tu nombre.'); }
if (!filter_var($email, FILTER_VALIDATE_EMAIL))   { fail('Escribe un correo válido.'); }
if (mb_strlen($msg) < 5)                          { fail('Escribe tu mensaje.'); }

$st = pdo()->prepare('INSERT INTO messages (name, email, message) VALUES (?, ?, ?)');
$st->execute([$name, $email, $msg]);

json_out(['ok' => true]);
