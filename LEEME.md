# Buen café, gran café

Tienda en línea de café, postres y sándwiches. Funciona de dos formas:

| Modo | Cómo se abre | Dónde se guardan pedidos, cuentas y mensajes |
|------|--------------|-----------------------------------------------|
| **XAMPP** (recomendado) | `http://localhost/buen-cafe/` | Base de datos MySQL |
| **Sin servidor** | Doble clic en `index.html` | En el navegador (localStorage) |

El sitio detecta solo en qué modo está: si Apache y MySQL responden usa la
base de datos; si no, sigue funcionando en el navegador como antes.

## Instalación en XAMPP (5 pasos)

1. Abre el **XAMPP Control Panel** y pulsa **Start** en **Apache** y en **MySQL**.
2. Copia la carpeta **`buen-cafe`** completa dentro de `C:\xampp\htdocs\`
   (queda `C:\xampp\htdocs\buen-cafe\index.html`).
3. Entra a **http://localhost/phpmyadmin** → pestaña **Importar** →
   elige el archivo **`database.sql`** → **Importar**.
   Esto crea la base `buen_cafe` con sus tablas y los 5 productos.
4. Abre **http://localhost/buen-cafe/**
5. Listo. Haz un pedido de prueba y revísalo en phpMyAdmin → `buen_cafe` → tabla `orders`.

> Si a MySQL le pusiste contraseña, cámbiala en `api/config.php`.
> Si no cargan los datos, pon `DEBUG` en `true` en ese archivo para ver el error.

## Qué guarda la base de datos

- `products` — el menú (nombre, precio, foto, categoría). **Edita precios aquí** y se reflejan en el sitio.
- `orders` y `order_items` — pedidos. Cambia la columna `status` (nuevo, preparando, listo, entregado, cancelado).
- `users` — cuentas (contraseñas cifradas con `password_hash`).
- `messages` — mensajes del formulario de contacto.

Los precios del pedido siempre los calcula el servidor con la tabla `products`;
el navegador no puede alterarlos.

## Agregar un producto

**Con XAMPP:** en phpMyAdmin → tabla `products` → Insertar (copia la foto a `asstes/img/`).
**Sin servidor:** copia un bloque de la lista `PRODUCTS` en `asstes/JS/main.js`.

## Datos que debes cambiar

- Dirección, horarios, teléfono y correo: `index.html` (busca "EDITAR").
- Términos y condiciones: `index.html`, ventana `termsModal`.
- Envío gratis desde / costo de envío: `asstes/JS/main.js` **y** `api/config.php` (mismos valores).

## Estructura

```
buen-cafe/
├─ index.html
├─ database.sql          ← importar en phpMyAdmin
├─ api/                  ← PHP (MySQL)
└─ asstes/
   ├─ CSS/styles.css
   ├─ JS/main.js
   ├─ img/               ← fotos
   ├─ fonts/             ← tipografías (Fraunces y Manrope), locales
   └─ vendor/bootstrap/  ← Bootstrap 5.3.8, local (no necesita internet)
```
