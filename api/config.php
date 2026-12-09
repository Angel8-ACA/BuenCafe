<?php
/**
 * Configuración de la base de datos.
 * Con XAMPP por defecto MySQL usa usuario "root" y SIN contraseña.
 * Si le pusiste contraseña a MySQL, cámbiala aquí.
 */
const DB_HOST = '127.0.0.1';
const DB_PORT = 3306;
const DB_NAME = 'buen_cafe';
const DB_USER = 'root';
const DB_PASS = '';

/* Reglas de la tienda (deben coincidir con asstes/JS/main.js) */
const FREE_SHIPPING_FROM = 200;  // envío gratis a domicilio si el subtotal es MAYOR a esto
const SHIPPING_FEE       = 30;   // costo de envío a domicilio si no llega al mínimo
const MAX_QTY            = 20;   // máximo por producto

/* Poner en true solo mientras desarrollas, para ver el detalle de los errores */
const DEBUG = false;
