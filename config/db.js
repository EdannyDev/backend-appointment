import './env.js';
import mysql from 'mysql2/promise';

// En producción se habilita SSL para conexiones seguras
export const db = mysql.createPool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  ssl:
    process.env.DB_SSL === 'true'
      ? { minVersion: 'TLSv1.2', rejectUnauthorized: true }
      : false,
});

// Configuración de la zona horaria para la conexión a la base de datos
db.on('connection', (connection) => {
  connection.query("SET time_zone = '-05:00'");
});