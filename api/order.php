<?php
require __DIR__ . '/_bootstrap.php';

$d = read_json();

$name     = str_field($d, 'name', 100);
$phone    = str_field($d, 'phone', 20);
$delivery = str_field($d, 'delivery', 10);
$address  = str_field($d, 'address', 300);
$notes    = str_field($d, 'notes', 500);
$items    = $d['items'] ?? null;

if (mb_strlen($name) < 2)                                { fail('Escribe tu nombre.'); }
if (!preg_match('/^[0-9 +()\-]{8,15}$/', $phone))        { fail('Escribe un teléfono válido.'); }
if (!in_array($delivery, ['recoger', 'domicilio'], true)) { fail('Elige cómo quieres tu pedido.'); }
if ($delivery === 'domicilio' && mb_strlen($address) < 6) { fail('Escribe la dirección de entrega.'); }
if ($delivery === 'recoger')                              { $address = ''; }
if (!is_array($items) || count($items) < 1 || count($items) > 30) { fail('Tu carrito está vacío.'); }

// Se juntan las cantidades por producto y se validan.
$qty = [];
foreach ($items as $it) {
    $id = is_array($it) && is_string($it['id'] ?? null) ? $it['id'] : '';
    $q  = is_array($it) ? filter_var($it['qty'] ?? null, FILTER_VALIDATE_INT) : false;
    if ($id === '' || $q === false || $q < 1) { fail('Producto no válido en el carrito.'); }
    $qty[$id] = min(MAX_QTY, ($qty[$id] ?? 0) + $q);
}

// Los precios SIEMPRE se leen de la base de datos, nunca del navegador.
$ph = implode(',', array_fill(0, count($qty), '?'));
$st = pdo()->prepare("SELECT id, name, price FROM products WHERE active = 1 AND id IN ($ph)");
$st->execute(array_keys($qty));
$products = [];
foreach ($st->fetchAll() as $p) { $products[$p['id']] = $p; }

if (count($products) !== count($qty)) { fail('Uno de los productos ya no está disponible.'); }

$subtotal = 0; // en centavos
$lines = [];
foreach ($qty as $id => $q) {
    $cents = (int) round(((float) $products[$id]['price']) * 100);
    $subtotal += $cents * $q;
    $lines[] = [$id, $products[$id]['name'], $cents, $q];
}
$shipping = ($delivery === 'domicilio' && $subtotal <= FREE_SHIPPING_FROM * 100) ? SHIPPING_FEE * 100 : 0;
$total    = $subtotal + $shipping;

$user = current_user();
$db = pdo();
$db->beginTransaction();
try {
    $code = null;
    for ($i = 0; $i < 6 && $code === null; $i++) {
        $try = 'CAFE-' . strtoupper(substr(bin2hex(random_bytes(4)), 0, 6));
        try {
            $ins = $db->prepare(
                'INSERT INTO orders (code, user_id, customer_name, phone, delivery, address, notes, subtotal, shipping, total)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            $ins->execute([
                $try, $user['id'] ?? null, $name, $phone, $delivery,
                $address !== '' ? $address : null, $notes !== '' ? $notes : null,
                $subtotal / 100, $shipping / 100, $total / 100,
            ]);
            $code = $try;
        } catch (PDOException $e) {
            if ($e->getCode() !== '23000') { throw $e; } // 23000 = código repetido, se reintenta
        }
    }
    if ($code === null) { throw new RuntimeException('No se pudo generar el número de pedido.'); }

    $orderId = (int) $db->lastInsertId();
    $li = $db->prepare('INSERT INTO order_items (order_id, product_id, product_name, unit_price, qty) VALUES (?, ?, ?, ?, ?)');
    foreach ($lines as [$pid, $pname, $cents, $q]) {
        $li->execute([$orderId, $pid, $pname, $cents / 100, $q]);
    }
    $db->commit();
} catch (Throwable $e) {
    $db->rollBack();
    throw $e;
}

json_out(['ok' => true, 'order' => [
    'id'       => $code,
    'subtotal' => $subtotal / 100,
    'shipping' => $shipping / 100,
    'total'    => $total / 100,
]]);
