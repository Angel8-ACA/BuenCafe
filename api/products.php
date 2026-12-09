<?php
require __DIR__ . '/_bootstrap.php';

$rows = pdo()->query(
    'SELECT id, name, category, price, img, pos, description, sales, added
       FROM products WHERE active = 1 ORDER BY added DESC'
)->fetchAll();

foreach ($rows as &$r) {
    $r['price'] = (float) $r['price'];
    $r['sales'] = (int) $r['sales'];
    $r['added'] = (int) $r['added'];
}
unset($r);

json_out(['ok' => true, 'products' => $rows]);
