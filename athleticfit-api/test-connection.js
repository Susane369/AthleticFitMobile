const mysql = require('mysql2/promise');
require('dotenv').config();

async function testDatabaseConnection() {
  console.log('🔍 Iniciando prueba de conexión a la base de datos...\n');
  
  // Primero probar conexión sin especificar base de datos
  const basicConfig = {
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || ''
  };
  
  console.log('📋 Configuración de conexión:');
  console.log(`   Host: ${basicConfig.host}`);
  console.log(`   Puerto: ${basicConfig.port}`);
  console.log(`   Usuario: ${basicConfig.user}`);
  console.log(`   Contraseña: ${basicConfig.password ? '[CONFIGURADA]' : '[VACÍA]'}\n`);
  
  try {
    // Probar conexión básica sin base de datos específica
    console.log('🔌 Probando conexión básica a MySQL...');
    const connection = await mysql.createConnection(basicConfig);
    console.log('✅ Conexión básica exitosa!\n');
    
    // Verificar si la base de datos existe
    console.log('🔍 Verificando si la base de datos existe...');
    const [databases] = await connection.execute('SHOW DATABASES');
    const dbExists = databases.some(db => db.Database === process.env.DB_NAME);
    
    if (dbExists) {
      console.log(`✅ La base de datos '${process.env.DB_NAME}' existe\n`);
    } else {
      console.log(`⚠️  La base de datos '${process.env.DB_NAME}' NO existe`);
      console.log('🔧 Creando base de datos...');
      await connection.execute(`CREATE DATABASE ${process.env.DB_NAME}`);
      console.log(`✅ Base de datos '${process.env.DB_NAME}' creada exitosamente!\n`);
    }
    
    await connection.end();
    
    // Ahora probar con la configuración completa incluyendo la base de datos
    console.log('🔌 Probando conexión con base de datos específica...');
    const { testConnection, initializeTables } = require('./config/database');
    
    const isConnected = await testConnection();
    
    if (isConnected) {
      console.log('\n🎉 Conexión con base de datos exitosa! Probando inicialización de tablas...\n');
      await initializeTables();
      console.log('\n✅ Todas las pruebas completadas exitosamente!');
    }
    
  } catch (error) {
    console.error('\n💥 Error durante las pruebas:', error.message);
    console.error('Código de error:', error.code);
    
    if (error.code === 'ECONNREFUSED') {
      console.log('\n🔧 Solución: MySQL no está corriendo. Inicia el servicio MySQL.');
    } else if (error.code === 'ER_ACCESS_DENIED_ERROR') {
      console.log('\n🔧 Posibles soluciones:');
      console.log('   1. El usuario root requiere contraseña');
      console.log('   2. El usuario root no tiene permisos desde localhost');
      console.log('   3. Usar un usuario diferente con permisos adecuados');
    }
  }
  
  process.exit(0);
}

testDatabaseConnection();
