const mysql = require('mysql2/promise');
require('dotenv').config();

// Script de migración para agregar el campo 'role' a usuarios existentes
const migrateAddRoles = async () => {
  let connection;
  
  try {
    // Crear conexión
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || '127.0.0.1',
      port: parseInt(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'athleticfit_db'
    });

    console.log('✅ Conectado a la base de datos');

    // Verificar si la columna 'role' ya existe
    const [columns] = await connection.execute(
      `SELECT COLUMN_NAME 
       FROM INFORMATION_SCHEMA.COLUMNS 
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'users' AND COLUMN_NAME = 'role'`,
      [process.env.DB_NAME || 'athleticfit_db']
    );

    if (columns.length > 0) {
      console.log('ℹ️  La columna "role" ya existe en la tabla users');
      console.log('✅ No se requiere migración');
      return;
    }

    console.log('📝 Agregando columna "role" a la tabla users...');

    // Agregar columna role después de last_name
    await connection.execute(
      `ALTER TABLE users 
       ADD COLUMN role ENUM('admin', 'trainer', 'client') DEFAULT 'client' 
       AFTER last_name`
    );

    console.log('✅ Columna "role" agregada exitosamente');

    // Actualizar usuarios existentes con rol 'client' por defecto
    const [result] = await connection.execute(
      `UPDATE users SET role = 'client' WHERE role IS NULL`
    );

    console.log(`✅ ${result.affectedRows} usuarios actualizados con rol 'client'`);

    console.log('🎉 Migración completada exitosamente');

  } catch (error) {
    console.error('❌ Error durante la migración:', error.message);
    throw error;
  } finally {
    if (connection) {
      await connection.end();
      console.log('🔌 Conexión cerrada');
    }
  }
};

// Ejecutar migración
if (require.main === module) {
  migrateAddRoles()
    .then(() => {
      console.log('✨ Script de migración finalizado');
      process.exit(0);
    })
    .catch((error) => {
      console.error('💥 Error fatal:', error);
      process.exit(1);
    });
}

module.exports = { migrateAddRoles };
