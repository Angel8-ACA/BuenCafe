<?php
require __DIR__ . '/_bootstrap.php';

$u = current_user();
json_out(['ok' => true, 'user' => $u ? ['name' => $u['name'], 'email' => $u['email']] : null]);
