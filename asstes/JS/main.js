(function () {
  'use strict';

  /* =====================================================
     CONFIGURACIÓN
     ===================================================== */
  var FREE_SHIPPING_FROM = 200;  // envío gratis a domicilio desde este subtotal (también está en api/config.php)
  var SHIPPING_FEE = 30;         // costo de envío si no llega al mínimo (también está en api/config.php)
  var MAX_QTY = 20;              // máximo por producto en el carrito
  var API_URL = 'api/';          // carpeta PHP (XAMPP). Si no responde, se usa el modo local del navegador.

  var KEYS = {
    cart: 'cafe_cart',
    favs: 'cafe_favs',
    users: 'cafe_users',
    session: 'cafe_session',
    orders: 'cafe_orders',
    messages: 'cafe_messages'
  };

  var CATEGORY_LABELS = { cafe: 'Café', postres: 'Postres', sandwiches: 'Sándwiches' };

  /* =====================================================
     PRODUCTOS  (modo sin servidor)
     Con XAMPP + MySQL los productos se leen de la base de datos
     (tabla "products" en database.sql) y esta lista solo sirve de respaldo.
     category: cafe | postres | sandwiches
     sales: popularidad (para "Más vendidos")
     added: número mayor = más reciente (para "Más reciente")
     pos: encuadre de la foto (object-position)
     ===================================================== */
  var PRODUCTS = [
    { id: 'cappuccino', name: 'Cappuccino', category: 'cafe', price: 45,
      img: 'asstes/img/capuccino.jpg', pos: '42% 50%', desc: 'Espresso con leche vaporizada y espuma cremosa.', sales: 95, added: 3 },
    { id: 'latte', name: 'Latte', category: 'cafe', price: 45,
      img: 'asstes/img/latte.jpg', pos: '50% 50%', desc: 'Café suave con leche vaporizada.', sales: 80, added: 2 },
    { id: 'cheesecake', name: 'Cheesecake de fresa', category: 'postres', price: 65,
      img: 'asstes/img/cheesecake.jpg', pos: '55% 50%', desc: 'Rebanada de cheesecake cremoso con fresa.', sales: 70, added: 5 },
    { id: 'muffin', name: 'Muffin de chocolate', category: 'postres', price: 40,
      img: 'asstes/img/muffin.jpg', pos: '50% 50%', desc: 'Muffin esponjoso con chispas de chocolate.', sales: 60, added: 4 },
    { id: 'sandwich', name: 'Sándwich de pollo', category: 'sandwiches', price: 60,
      img: 'asstes/img/sandwich.jpg', pos: '68% 50%', desc: 'Sándwich de pollo preparado al momento.', sales: 50, added: 1 }
  ];

  /* =====================================================
     UTILIDADES
     ===================================================== */
  var money = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  function icon(name, cls) {
    return '<svg class="ic' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  }

  function esc(text) {
    return String(text).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function normalize(text) {
    return String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  function findProduct(id) {
    for (var i = 0; i < PRODUCTS.length; i++) {
      if (PRODUCTS[i].id === id) { return PRODUCTS[i]; }
    }
    return null;
  }

  function load(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }

  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* sin almacenamiento */ }
  }

  function remove(key) {
    try { localStorage.removeItem(key); } catch (e) { /* nada */ }
  }

  function toast(message) {
    var zone = $('#toastZone');
    zone.innerHTML = '';   // un solo aviso a la vez
    var el = document.createElement('div');
    el.className = 'toast align-items-center border-0';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.innerHTML = '<div class="d-flex"><div class="toast-body"></div>' +
      '<button type="button" class="btn-close btn-close-white me-3 m-auto" data-bs-dismiss="toast" aria-label="Cerrar"></button></div>';
    $('.toast-body', el).textContent = message;
    zone.appendChild(el);
    el.addEventListener('hidden.bs.toast', function () { el.remove(); });
    new bootstrap.Toast(el, { delay: 2400 }).show();
  }

  /* =====================================================
     SERVIDOR (XAMPP: Apache + PHP + MySQL)
     Se detecta solo: si api/ping.php responde, se usa la base de datos;
     si no (por ejemplo al abrir index.html con doble clic), todo se
     guarda en el navegador como antes.
     ===================================================== */
  var backend = false;
  var sessionUser = null;   // usuario con sesión (modo servidor)

  function apiCall(file, method, body) {
    var opts = {
      method: method || 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { 'Accept': 'application/json' }
    };
    if (body !== undefined) {
      opts.method = 'POST';
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    return fetch(API_URL + file, opts).then(function (res) {
      return res.json().catch(function () { return { ok: false, error: 'Respuesta inválida del servidor.' }; });
    });
  }

  function detectBackend() {
    if (location.protocol !== 'http:' && location.protocol !== 'https:') {
      return Promise.resolve(false);
    }
    var timer;
    var timeout = new Promise(function (resolve) { timer = setTimeout(function () { resolve(false); }, 2500); });
    var check = apiCall('ping.php').then(function (d) { return !!(d && d.ok && d.db); }).catch(function () { return false; });
    return Promise.race([check, timeout]).then(function (ok) { clearTimeout(timer); return ok; });
  }

  function loadRemoteProducts() {
    return apiCall('products.php').then(function (d) {
      if (!d || !d.ok || !d.products || !d.products.length) { return; }
      PRODUCTS = d.products.map(function (p) {
        return {
          id: String(p.id), name: p.name, category: p.category, price: Number(p.price),
          img: p.img, pos: p.pos || '50% 50%', desc: p.description, sales: Number(p.sales), added: Number(p.added)
        };
      });
    }).catch(function () { /* se queda la lista local */ });
  }

  function loadRemoteSession() {
    return apiCall('me.php').then(function (d) {
      sessionUser = (d && d.ok && d.user) ? d.user : null;
    }).catch(function () { sessionUser = null; });
  }

  /* =====================================================
     ESTADO
     ===================================================== */
  var state = { category: 'todas', price: 'todos', search: '', sort: 'ventas', onlyFavs: false };

  function cleanCart(stored) {
    var clean = {};
    Object.keys(stored || {}).forEach(function (id) {
      var qty = parseInt(stored[id], 10);
      if (findProduct(id) && qty > 0) { clean[id] = Math.min(qty, MAX_QTY); }
    });
    return clean;
  }

  var cart = cleanCart(load(KEYS.cart, {}));
  var favs = load(KEYS.favs, []).filter(function (id) { return !!findProduct(id); });

  /* =====================================================
     CATÁLOGO: filtros, orden y render
     ===================================================== */
  function matchesPrice(p) {
    switch (state.price) {
      case 'lt50': return p.price < 50;
      case '50-70': return p.price >= 50 && p.price <= 70;
      case 'gt70': return p.price > 70;
      default: return true;
    }
  }

  function visibleProducts() {
    var q = normalize(state.search);
    var list = PRODUCTS.filter(function (p) {
      if (state.category !== 'todas' && p.category !== state.category) { return false; }
      if (!matchesPrice(p)) { return false; }
      if (state.onlyFavs && favs.indexOf(p.id) === -1) { return false; }
      if (q && normalize(p.name + ' ' + p.desc).indexOf(q) === -1) { return false; }
      return true;
    });

    list.sort(function (a, b) {
      switch (state.sort) {
        case 'precio-desc': return b.price - a.price;
        case 'precio-asc': return a.price - b.price;
        case 'reciente': return b.added - a.added;
        default: return b.sales - a.sales;
      }
    });
    return list;
  }

  function productCard(p) {
    var isFav = favs.indexOf(p.id) !== -1;
    return '' +
      '<div class="col-6 col-md-4 col-lg-3">' +
        '<article class="product-card">' +
          '<div class="product-media">' +
            '<img src="' + esc(p.img) + '" alt="' + esc(p.name) + '" style="object-position:' + esc(p.pos || '50% 50%') + '" loading="lazy">' +
            '<button type="button" class="fav-btn' + (isFav ? ' active' : '') + '" data-fav="' + esc(p.id) + '" aria-pressed="' + isFav + '" ' +
              'aria-label="' + (isFav ? 'Quitar de favoritos: ' : 'Agregar a favoritos: ') + esc(p.name) + '">' +
              icon(isFav ? 'heart-fill' : 'heart') + '</button>' +
          '</div>' +
          '<div class="product-body">' +
            '<h3 class="product-name">' + esc(p.name) + '</h3>' +
            '<p class="product-desc">' + esc(p.desc) + '</p>' +
            '<div class="product-foot">' +
              '<span class="price">' + money.format(p.price) + '</span>' +
              '<button class="add-btn" type="button" data-add="' + esc(p.id) + '" aria-label="Agregar ' + esc(p.name) + ' al carrito">' + icon('plus') + 'Agregar</button>' +
            '</div>' +
          '</div>' +
        '</article>' +
      '</div>';
  }

  function renderProducts() {
    var list = visibleProducts();
    $('#productGrid').innerHTML = list.map(productCard).join('');
    $('#emptyState').classList.toggle('d-none', list.length > 0);
    $('#catalogTitle').textContent = state.category === 'todas' ? 'Recomendado para ti' : CATEGORY_LABELS[state.category];
    $('#resultCount').textContent = list.length + (list.length === 1 ? ' producto' : ' productos');
  }

  function syncControls() {
    $$('.cat-tab').forEach(function (tab) {
      var active = tab.dataset.category === state.category;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-pressed', active);
    });
    $$('input[name="filterCat"]').forEach(function (r) { r.checked = (r.value === state.category); });
    $$('input[name="filterPrice"]').forEach(function (r) { r.checked = (r.value === state.price); });
    $('#onlyFavs').checked = state.onlyFavs;
    $('#searchInput').value = state.search;
    $$('.sort-option').forEach(function (b) {
      var active = b.dataset.sort === state.sort;
      b.classList.toggle('active', active);
      if (active) { $('#sortLabel').textContent = b.textContent; }
    });
  }

  function setCategory(category) {
    state.category = category;
    syncControls();
    renderProducts();
  }

  function clearFilters() {
    state.category = 'todas';
    state.price = 'todos';
    state.search = '';
    state.onlyFavs = false;
    syncControls();
    renderProducts();
  }

  /* =====================================================
     FAVORITOS
     ===================================================== */
  function toggleFav(id) {
    var i = favs.indexOf(id);
    if (i === -1) { favs.push(id); } else { favs.splice(i, 1); }
    save(KEYS.favs, favs);
    renderProducts();
  }

  /* =====================================================
     CARRITO
     ===================================================== */
  function cartLines() {
    return PRODUCTS.filter(function (p) { return cart[p.id]; })
      .map(function (p) { return { product: p, qty: cart[p.id] }; });
  }

  function cartSubtotal() {
    return cartLines().reduce(function (sum, l) { return sum + l.product.price * l.qty; }, 0);
  }

  function cartQty() {
    return cartLines().reduce(function (sum, l) { return sum + l.qty; }, 0);
  }

  function persistCart() {
    save(KEYS.cart, cart);
    renderCart();
  }

  function addToCart(id) {
    var p = findProduct(id);
    if (!p) { return; }
    if ((cart[id] || 0) >= MAX_QTY) {
      toast('Máximo ' + MAX_QTY + ' piezas por producto');
      return;
    }
    cart[id] = (cart[id] || 0) + 1;
    persistCart();
    var badge = $('#cartCount');
    badge.classList.remove('pop');
    void badge.offsetWidth;
    badge.classList.add('pop');
    toast(p.name + ' agregado al carrito');
  }

  function changeQty(id, delta) {
    var next = (cart[id] || 0) + delta;
    if (next <= 0) { delete cart[id]; }
    else if (next > MAX_QTY) { toast('Máximo ' + MAX_QTY + ' piezas por producto'); return; }
    else { cart[id] = next; }
    persistCart();
  }

  function removeFromCart(id) {
    delete cart[id];
    persistCart();
  }

  function clearCart() {
    cart = {};
    persistCart();
  }

  function renderCart() {
    var lines = cartLines();
    var qty = cartQty();
    var subtotal = cartSubtotal();

    var badge = $('#cartCount');
    badge.textContent = qty;
    badge.classList.toggle('d-none', qty === 0);

    if (!lines.length) {
      $('#cartItems').innerHTML =
        '<div class="cart-empty">' + icon('bag') + '<p class="mb-0">Tu carrito está vacío</p></div>';
    } else {
      $('#cartItems').innerHTML = lines.map(function (l) {
        var p = l.product;
        return '' +
          '<div class="cart-line">' +
            '<img src="' + esc(p.img) + '" alt="" style="object-position:' + esc(p.pos || '50% 50%') + '">' +
            '<div class="flex-fill">' +
              '<div class="nm">' + esc(p.name) + '</div>' +
              '<div class="d-flex align-items-center justify-content-between mt-1">' +
                '<span class="pr">' + money.format(p.price * l.qty) + '</span>' +
                '<div class="qty-control">' +
                  '<button type="button" data-dec="' + esc(p.id) + '" aria-label="Quitar una pieza de ' + esc(p.name) + '">' + icon('minus') + '</button>' +
                  '<span aria-live="polite">' + l.qty + '</span>' +
                  '<button type="button" data-inc="' + esc(p.id) + '" aria-label="Agregar una pieza de ' + esc(p.name) + '">' + icon('plus') + '</button>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<button type="button" class="remove-btn" data-remove="' + esc(p.id) + '" aria-label="Eliminar ' + esc(p.name) + '">' + icon('trash') + '</button>' +
          '</div>';
      }).join('');
    }

    $('#cartSubtotal').textContent = money.format(subtotal);

    var pct = Math.min(100, Math.round(subtotal / FREE_SHIPPING_FROM * 100));
    $('#shipBar').style.width = pct + '%';
    $('.ship-progress').setAttribute('aria-valuenow', pct);
    var missing = FREE_SHIPPING_FROM - subtotal;
    var shipText;
    if (!lines.length) {
      shipText = 'Envío gratis a domicilio en compras mayores a ' + money.format(FREE_SHIPPING_FROM);
    } else if (missing < 0) {
      shipText = '¡Tu envío a domicilio es gratis!';
    } else if (missing === 0) {
      shipText = 'Agrega un producto más para tener envío gratis';
    } else {
      shipText = 'Te faltan ' + money.format(missing) + ' para envío gratis';
    }
    $('#shipMsg').textContent = shipText;

    $('#checkoutBtn').disabled = !lines.length;
    $('#clearCartBtn').disabled = !lines.length;
  }

  /* =====================================================
     PEDIDO (checkout)
     ===================================================== */
  function deliveryType() {
    return $('input[name="delivery"]:checked').value;
  }

  function shippingCost(subtotal, type) {
    if (type !== 'domicilio') { return 0; }
    return subtotal > FREE_SHIPPING_FROM ? 0 : SHIPPING_FEE;
  }

  function renderCheckoutSummary() {
    var subtotal = cartSubtotal();
    var type = deliveryType();
    var shipping = shippingCost(subtotal, type);

    var rows = cartLines().map(function (l) {
      return '<div class="row-l"><span>' + l.qty + ' × ' + esc(l.product.name) +
        '</span><span>' + money.format(l.product.price * l.qty) + '</span></div>';
    }).join('');

    var shipText = type === 'domicilio' ? (shipping === 0 ? 'Gratis' : money.format(shipping)) : 'No aplica';

    $('#checkoutSummary').innerHTML = rows +
      '<div class="row-l mt-2"><span class="text-muted">Subtotal</span><span>' + money.format(subtotal) + '</span></div>' +
      '<div class="row-l"><span class="text-muted">Envío</span><span>' + shipText + '</span></div>' +
      '<div class="row-l total"><span>Total</span><span>' + money.format(subtotal + shipping) + '</span></div>';
  }

  function toggleAddress() {
    var isHome = deliveryType() === 'domicilio';
    $('#addressWrap').classList.toggle('d-none', !isHome);
    $('#coAddress').required = isHome;
    renderCheckoutSummary();
  }

  function checkoutError(text) {
    var el = $('#checkoutError');
    el.textContent = text || '';
    el.classList.toggle('d-none', !text);
  }

  function openCheckout() {
    if (!cartQty()) { return; }
    var form = $('#checkoutForm');
    form.classList.remove('was-validated');
    form.classList.remove('d-none');
    $('#checkoutDone').classList.add('d-none');
    checkoutError('');

    var session = currentUser();
    if (session && !$('#coName').value) { $('#coName').value = session.name; }

    toggleAddress();

    var panel = $('#cartPanel');
    var panelInstance = bootstrap.Offcanvas.getInstance(panel);
    var show = function () { bootstrap.Modal.getOrCreateInstance($('#checkoutModal')).show(); };

    if (panelInstance && panel.classList.contains('show')) {
      panel.addEventListener('hidden.bs.offcanvas', show, { once: true });
      panelInstance.hide();
    } else {
      show();
    }
  }

  function finishOrder(orderId, total, type) {
    $('#orderNumber').textContent = orderId;
    $('#orderDetail').textContent = (type === 'domicilio'
      ? 'Lo llevaremos a tu domicilio. '
      : 'Pasa a recogerlo a la tienda. ') + 'Total: ' + money.format(total) + '.';

    var form = $('#checkoutForm');
    form.classList.add('d-none');
    $('#checkoutDone').classList.remove('d-none');
    form.reset();
    clearCart();
  }

  function submitOrder(event) {
    event.preventDefault();
    var form = event.target;
    if (!form.checkValidity()) {
      form.classList.add('was-validated');
      return;
    }
    if (!cartQty()) { return; }
    checkoutError('');

    var type = deliveryType();
    var subtotal = cartSubtotal();
    var shipping = shippingCost(subtotal, type);
    var session = currentUser();

    var data = {
      name: $('#coName').value.trim(),
      phone: $('#coPhone').value.trim(),
      delivery: type,
      address: type === 'domicilio' ? $('#coAddress').value.trim() : '',
      notes: $('#coNotes').value.trim(),
      items: cartLines().map(function (l) { return { id: l.product.id, qty: l.qty }; })
    };

    // Modo servidor: el pedido se guarda en MySQL y el servidor recalcula el total.
    if (backend) {
      var btn = $('#confirmOrderBtn');
      btn.disabled = true;
      apiCall('order.php', 'POST', data).then(function (res) {
        btn.disabled = false;
        if (res && res.ok) {
          finishOrder(res.order.id, Number(res.order.total), type);
        } else {
          checkoutError((res && res.error) || 'No pudimos guardar tu pedido. Intenta de nuevo.');
        }
      }).catch(function () {
        btn.disabled = false;
        checkoutError('No pudimos conectar con el servidor. Revisa que Apache y MySQL estén encendidos.');
      });
      return;
    }

    // Modo local: se guarda en este navegador.
    var order = {
      id: 'CAFE-' + Date.now().toString(36).toUpperCase().slice(-6),
      date: new Date().toISOString(),
      customer: { name: data.name, phone: data.phone, email: session ? session.email : null },
      delivery: type,
      address: type === 'domicilio' ? data.address : null,
      notes: data.notes,
      items: cartLines().map(function (l) {
        return { id: l.product.id, name: l.product.name, price: l.product.price, qty: l.qty };
      }),
      subtotal: subtotal,
      shipping: shipping,
      total: subtotal + shipping
    };

    var orders = load(KEYS.orders, []);
    orders.push(order);
    save(KEYS.orders, orders);
    finishOrder(order.id, order.total, type);
  }

  /* =====================================================
     CUENTA
     Modo servidor: tabla "users" (contraseña con password_hash de PHP).
     Modo local: usuarios guardados en este navegador.
     ===================================================== */
  function hashPassword(email, password) {
    var text = 'cafe:' + email + ':' + password;
    if (window.crypto && window.crypto.subtle && window.TextEncoder) {
      return window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (buf) {
        return Array.prototype.map.call(new Uint8Array(buf), function (b) {
          return ('0' + b.toString(16)).slice(-2);
        }).join('');
      });
    }
    return Promise.resolve(btoa(unescape(encodeURIComponent(text))));
  }

  function currentUser() {
    if (backend) { return sessionUser; }
    var email = load(KEYS.session, null);
    if (!email) { return null; }
    var users = load(KEYS.users, {});
    return users[email] ? { email: email, name: users[email].name } : null;
  }

  function showAuthMsg(text, ok) {
    var el = $('#authMsg');
    el.textContent = text;
    el.classList.remove('d-none', 'text-danger', 'text-success');
    el.classList.add(ok ? 'text-success' : 'text-danger');
  }

  function clearAuthMsg() {
    $('#authMsg').classList.add('d-none');
  }

  function readCredentials() {
    var email = $('#authEmail').value.trim().toLowerCase();
    var password = $('#authPassword').value;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showAuthMsg('Escribe un correo válido.', false);
      return null;
    }
    if (password.length < 6) {
      showAuthMsg('La contraseña debe tener al menos 6 caracteres.', false);
      return null;
    }
    return { email: email, password: password };
  }

  function serverAuth(file, cred, welcome) {
    apiCall(file, 'POST', cred).then(function (res) {
      if (res && res.ok) {
        sessionUser = res.user;
        renderAuth();
        toast(welcome(res.user.name));
      } else {
        showAuthMsg((res && res.error) || 'No se pudo completar la acción.', false);
      }
    }).catch(function () {
      showAuthMsg('No pudimos conectar con el servidor.', false);
    });
  }

  function login(event) {
    event.preventDefault();
    var cred = readCredentials();
    if (!cred) { return; }

    if (backend) {
      serverAuth('login.php', cred, function (name) { return '¡Bienvenido de nuevo, ' + name + '!'; });
      return;
    }

    var users = load(KEYS.users, {});
    if (!users[cred.email]) {
      showAuthMsg('No existe una cuenta con ese correo. Usa "Crear cuenta".', false);
      return;
    }
    hashPassword(cred.email, cred.password).then(function (hash) {
      if (users[cred.email].hash !== hash) {
        showAuthMsg('Contraseña incorrecta.', false);
        return;
      }
      save(KEYS.session, cred.email);
      renderAuth();
      toast('¡Bienvenido de nuevo, ' + users[cred.email].name + '!');
    });
  }

  function register() {
    var cred = readCredentials();
    if (!cred) { return; }

    if (backend) {
      serverAuth('register.php', cred, function (name) { return 'Cuenta creada. ¡Bienvenido, ' + name + '!'; });
      return;
    }

    var users = load(KEYS.users, {});
    if (users[cred.email]) {
      showAuthMsg('Ya existe una cuenta con ese correo. Inicia sesión.', false);
      return;
    }
    hashPassword(cred.email, cred.password).then(function (hash) {
      var name = cred.email.split('@')[0];
      users[cred.email] = { name: name, hash: hash };
      save(KEYS.users, users);
      save(KEYS.session, cred.email);
      renderAuth();
      toast('Cuenta creada. ¡Bienvenido, ' + name + '!');
    });
  }

  function logout() {
    if (backend) {
      apiCall('logout.php', 'POST', {}).then(function () {
        sessionUser = null;
        renderAuth();
        toast('Sesión cerrada');
      });
      return;
    }
    remove(KEYS.session);
    renderAuth();
    toast('Sesión cerrada');
  }

  function renderAuth() {
    var user = currentUser();
    $('#authForm').classList.toggle('d-none', !!user);
    $('#authUser').classList.toggle('d-none', !user);
    $('#sessionDot').classList.toggle('d-none', !user);
    $('#sideLoginBtn').textContent = user ? 'Cerrar sesión' : 'Iniciar sesión';
    clearAuthMsg();
    if (user) {
      $('#authName').textContent = user.name;
      $('#authEmailShown').textContent = user.email;
      $('#authEmail').value = '';
      $('#authPassword').value = '';
    }
  }

  /* =====================================================
     CONTACTO
     ===================================================== */
  function contactSent(form) {
    form.reset();
    form.classList.remove('was-validated');
    var ok = $('#contactOk');
    ok.classList.remove('d-none');
    setTimeout(function () { ok.classList.add('d-none'); }, 6000);
  }

  function submitContact(event) {
    event.preventDefault();
    var form = event.target;
    if (!form.checkValidity()) {
      form.classList.add('was-validated');
      return;
    }
    var msg = {
      name: $('#contactName').value.trim(),
      email: $('#contactEmail').value.trim(),
      message: $('#contactMessage').value.trim()
    };

    if (backend) {
      apiCall('contact.php', 'POST', msg).then(function (res) {
        if (res && res.ok) { contactSent(form); }
        else { toast((res && res.error) || 'No pudimos enviar tu mensaje.'); }
      }).catch(function () { toast('No pudimos conectar con el servidor.'); });
      return;
    }

    var messages = load(KEYS.messages, []);
    msg.date = new Date().toISOString();
    messages.push(msg);
    save(KEYS.messages, messages);
    contactSent(form);
  }

  /* =====================================================
     NAVEGACIÓN
     ===================================================== */
  function hideInfo() {
    $$('.info-section').forEach(function (sec) { sec.classList.add('d-none'); });
  }

  // Muestra solo la sección pedida (Promociones, Ubicación, Sobre nosotros o Contacto)
  function showInfo(id) {
    hideInfo();
    var target = $(id);
    target.classList.remove('d-none');
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function scrollToId(id) {
    var target = $(id);
    if (target && target.classList.contains('info-section')) {
      showInfo(id);
      return;
    }
    hideInfo();
    if (id === '#inicio') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function setupSideNav() {
    var nav = $('#sideNav');
    nav.addEventListener('click', function (event) {
      var link = event.target.closest('a.side-link');
      if (!link) { return; }
      event.preventDefault();
      $$('.side-link', nav).forEach(function (l) { l.classList.toggle('active', l === link); });
      var id = link.getAttribute('href');
      var instance = bootstrap.Offcanvas.getInstance(nav);
      if (instance && nav.classList.contains('show')) {
        nav.addEventListener('hidden.bs.offcanvas', function () { scrollToId(id); }, { once: true });
        instance.hide();
      } else {
        scrollToId(id);
      }
    });

    $('#sideLoginBtn').addEventListener('click', function () {
      if (currentUser()) {
        logout();
        return;
      }
      var instance = bootstrap.Offcanvas.getInstance(nav);
      var openAccount = function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        bootstrap.Dropdown.getOrCreateInstance($('#accountBtn')).show();
        $('#authEmail').focus();
      };
      if (instance && nav.classList.contains('show')) {
        nav.addEventListener('hidden.bs.offcanvas', openAccount, { once: true });
        instance.hide();
      } else {
        openAccount();
      }
    });
  }

  /* =====================================================
     CARRUSEL (con botón de pausa y respeto a "reducir movimiento")
     ===================================================== */
  function setupCarousel() {
    var el = $('#heroCarousel');
    var btn = $('#heroToggle');
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var carousel = new bootstrap.Carousel(el, { interval: 5000, pause: false, ride: false, wrap: true });
    var playing = false;

    function paint() {
      btn.innerHTML = icon(playing ? 'pause' : 'play');
      btn.setAttribute('aria-label', playing ? 'Pausar presentación' : 'Reproducir presentación');
    }
    function play() { carousel.cycle(); playing = true; paint(); }
    function pause() { carousel.pause(); playing = false; paint(); }

    btn.addEventListener('click', function () { if (playing) { pause(); } else { play(); } });
    if (reduce) { paint(); } else { play(); }
  }

  /* =====================================================
     EVENTOS
     ===================================================== */
  function bindEvents() {
    // Categorías (pestañas)
    $$('.cat-tab').forEach(function (tab) {
      tab.addEventListener('click', function () { setCategory(tab.dataset.category); });
    });

    // Botones del carrusel
    $$('[data-go-category]').forEach(function (btn) {
      btn.addEventListener('click', function (event) {
        event.preventDefault();
        setCategory(btn.dataset.goCategory);
        scrollToId('#nav-menu-full');
      });
    });

    // Logo del encabezado
    $$('[data-nav]').forEach(function (a) {
      a.addEventListener('click', function (event) {
        event.preventDefault();
        scrollToId(a.dataset.nav);
      });
    });

    // Filtros
    $$('input[name="filterCat"]').forEach(function (r) {
      r.addEventListener('change', function () { setCategory(r.value); });
    });
    $$('input[name="filterPrice"]').forEach(function (r) {
      r.addEventListener('change', function () { state.price = r.value; renderProducts(); });
    });
    $('#onlyFavs').addEventListener('change', function (e) {
      state.onlyFavs = e.target.checked;
      renderProducts();
    });
    $('#clearFilters').addEventListener('click', clearFilters);
    $('#emptyClear').addEventListener('click', clearFilters);

    // Búsqueda
    $('#searchInput').addEventListener('input', function (e) {
      state.search = e.target.value;
      renderProducts();
    });

    // Orden
    $$('.sort-option').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.sort = btn.dataset.sort;
        syncControls();
        renderProducts();
      });
    });

    // Tarjetas de producto (agregar / favorito)
    $('#productGrid').addEventListener('click', function (event) {
      var add = event.target.closest('[data-add]');
      if (add) { addToCart(add.dataset.add); return; }
      var fav = event.target.closest('[data-fav]');
      if (fav) {
        var id = fav.dataset.fav;
        toggleFav(id);
        var again = $('[data-fav="' + id + '"]');
        if (again) { again.focus(); }
      }
    });

    // Carrito
    $('#cartItems').addEventListener('click', function (event) {
      var inc = event.target.closest('[data-inc]');
      var dec = event.target.closest('[data-dec]');
      var del = event.target.closest('[data-remove]');
      if (inc) { changeQty(inc.dataset.inc, 1); }
      else if (dec) { changeQty(dec.dataset.dec, -1); }
      else if (del) { removeFromCart(del.dataset.remove); }
    });
    $('#clearCartBtn').addEventListener('click', clearCart);
    $('#checkoutBtn').addEventListener('click', openCheckout);

    // Pedido
    $('#checkoutForm').addEventListener('submit', submitOrder);
    $$('input[name="delivery"]').forEach(function (r) { r.addEventListener('change', toggleAddress); });

    // Cuenta
    $('#authForm').addEventListener('submit', login);
    $('#registerBtn').addEventListener('click', register);
    $('#logoutBtn').addEventListener('click', logout);

    // Contacto
    $('#contactForm').addEventListener('submit', submitContact);

    // Sincronizar entre pestañas del navegador
    window.addEventListener('storage', function (e) {
      if (e.key === KEYS.cart) {
        cart = cleanCart(load(KEYS.cart, {}));
        renderCart();
      } else if (e.key === KEYS.favs) {
        favs = load(KEYS.favs, []);
        renderProducts();
      } else if (!backend && (e.key === KEYS.session || e.key === KEYS.users)) {
        renderAuth();
      }
    });

    // Botón "Cerrar" de las secciones informativas
    $$('[data-close-info]').forEach(function (btn) {
      btn.addEventListener('click', function () { scrollToId('#nav-menu-full'); });
    });

    // Enlaces del pie de página
    $('.site-footer').addEventListener('click', function (event) {
      var link = event.target.closest('a[href^="#"]');
      if (!link || link.hasAttribute('data-bs-toggle')) { return; }
      event.preventDefault();
      scrollToId(link.getAttribute('href'));
    });

    setupSideNav();
    setupCarousel();
  }

  /* =====================================================
     INICIO
     Primero se pinta todo con los datos locales (sin esperar),
     y si Apache/MySQL responden se cambia al modo servidor.
     ===================================================== */
  syncControls();
  renderProducts();
  renderCart();
  renderAuth();
  bindEvents();

  detectBackend().then(function (on) {
    if (!on) { return; }
    backend = true;
    return Promise.all([loadRemoteProducts(), loadRemoteSession()]).then(function () {
      cart = cleanCart(load(KEYS.cart, {}));
      favs = load(KEYS.favs, []).filter(function (id) { return !!findProduct(id); });
      renderProducts();
      renderCart();
      renderAuth();
    });
  });
})();
