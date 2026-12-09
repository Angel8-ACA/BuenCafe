-- =====================================================================
--  Buen café, gran café — base de datos para XAMPP (MySQL / MariaDB)
--  Cómo importarla: phpMyAdmin > pestaña "Importar" > elegir este archivo
--  (también puedes pegarlo completo en la pestaña "SQL").
-- =====================================================================

CREATE DATABASE IF NOT EXISTS buen_cafe
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE buen_cafe;

CREATE TABLE IF NOT EXISTS products (
  id          VARCHAR(40)  NOT NULL PRIMARY KEY,          -- ej. 'cappuccino'
  name        VARCHAR(100) NOT NULL,
  category    ENUM('cafe','postres','sandwiches') NOT NULL,
  price       DECIMAL(10,2) NOT NULL,
  img         VARCHAR(255) NOT NULL,                       -- ruta de la foto
  pos         VARCHAR(20)  NOT NULL DEFAULT '50% 50%',     -- encuadre de la foto
  description VARCHAR(255) NOT NULL,
  sales       INT NOT NULL DEFAULT 0,                      -- popularidad ("Más vendidos")
  added       INT NOT NULL DEFAULT 0,                      -- mayor = más reciente
  active      TINYINT(1) NOT NULL DEFAULT 1                -- 0 = ocultar del menú
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(60)  NOT NULL,
  email         VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS orders (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code          VARCHAR(20)  NOT NULL UNIQUE,              -- ej. CAFE-4F9A2C
  user_id       INT UNSIGNED NULL,
  customer_name VARCHAR(100) NOT NULL,
  phone         VARCHAR(20)  NOT NULL,
  delivery      ENUM('recoger','domicilio') NOT NULL,
  address       VARCHAR(300) NULL,
  notes         VARCHAR(500) NULL,
  subtotal      DECIMAL(10,2) NOT NULL,
  shipping      DECIMAL(10,2) NOT NULL DEFAULT 0,
  total         DECIMAL(10,2) NOT NULL,
  status        ENUM('nuevo','preparando','listo','entregado','cancelado') NOT NULL DEFAULT 'nuevo',
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS order_items (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id     INT UNSIGNED NOT NULL,
  product_id   VARCHAR(40)  NOT NULL,
  product_name VARCHAR(100) NOT NULL,                      -- se guarda el nombre y precio del momento
  unit_price   DECIMAL(10,2) NOT NULL,
  qty          INT UNSIGNED NOT NULL,
  CONSTRAINT fk_items_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS messages (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(100) NOT NULL,
  email      VARCHAR(190) NOT NULL,
  message    TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Productos iniciales (los mismos que tenías en main.js)
INSERT INTO products (id, name, category, price, img, pos, description, sales, added) VALUES
('cappuccino', 'Cappuccino',          'cafe',       45.00, 'asstes/img/capuccino.jpg', '42% 50%', 'Espresso con leche vaporizada y espuma cremosa.', 95, 3),
('latte',      'Latte',               'cafe',       45.00, 'asstes/img/latte.jpg',     '50% 50%', 'Café suave con leche vaporizada.',               80, 2),
('cheesecake', 'Cheesecake de fresa', 'postres',    65.00, 'asstes/img/cheesecake.jpg','55% 50%', 'Rebanada de cheesecake cremoso con fresa.',      70, 5),
('muffin',     'Muffin de chocolate', 'postres',    40.00, 'asstes/img/muffin.jpg',    '50% 50%', 'Muffin esponjoso con chispas de chocolate.',     60, 4),
('sandwich',   'Sándwich de pollo',   'sandwiches', 60.00, 'asstes/img/sandwich.jpg',  '68% 50%', 'Sándwich de pollo preparado al momento.',        50, 1)
ON DUPLICATE KEY UPDATE name = VALUES(name);
