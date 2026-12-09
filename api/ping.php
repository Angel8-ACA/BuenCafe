<?php
require __DIR__ . '/_bootstrap.php';

// Responde db:true solo si MySQL contesta y la tabla de productos existe.
try {
    pdo()->query('SELECT 1 FROM products LIMIT 1');
    json_out(['ok' => true, 'db' => true]);
} catch (Throwable $e) {
    $out = ['ok' => true, 'db' => false];
    if (DEBUG) {
        $out['debug'] = $e->getMessage();
    }
    json_out($out);
}
