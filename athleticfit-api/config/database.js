const mysql = require('mysql2/promise');
require('dotenv').config();

// Configuración de la conexión a MySQL
const dbConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: parseInt(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'athleticfit_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  authPlugins: {
    mysql_native_password: () => () => {
      return Buffer.from(process.env.DB_PASSWORD || '');
    }
  }
};

// Crear pool de conexiones
const pool = mysql.createPool(dbConfig);

// Función para probar la conexión
const testConnection = async () => {
  try {
    const connection = await pool.getConnection();
    console.log('✅ Conexión a MySQL establecida correctamente');
    console.log(`📊 Base de datos: ${process.env.DB_NAME}`);
    console.log(`🏠 Host: ${process.env.DB_HOST}:${process.env.DB_PORT}`);
    connection.release();
    return true;
  } catch (error) {
    console.error('❌ Error conectando a MySQL:', error.message);
    return false;
  }
};

// Función para ejecutar queries
const executeQuery = async (query, params = []) => {
  try {
    const [rows] = await pool.execute(query, params);
    return rows;
  } catch (error) {
    console.error('Error ejecutando query:', error.message);
    throw error;
  }
};

// Función para crear las tablas si no existen
const initializeTables = async () => {
  try {
    // Tabla de usuarios
    const createUsersTable = `
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        first_name VARCHAR(100) NOT NULL,
        last_name VARCHAR(100) NOT NULL,
        role ENUM('admin', 'trainer', 'client') DEFAULT 'client',
        date_of_birth DATE,
        gender ENUM('male', 'female', 'other'),
        height DECIMAL(5,2),
        weight DECIMAL(5,2),
        fitness_level ENUM('beginner', 'intermediate', 'advanced') DEFAULT 'beginner',
        profile_image VARCHAR(500),
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `;

    // Tabla de entrenamientos
    const createWorkoutsTable = `
      CREATE TABLE IF NOT EXISTS workouts (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(200) NOT NULL,
        description TEXT,
        category ENUM('cardio', 'strength', 'flexibility', 'sports', 'other') NOT NULL,
        difficulty ENUM('easy', 'medium', 'hard') DEFAULT 'medium',
        duration_minutes INT NOT NULL,
        calories_burned INT,
        equipment_needed TEXT,
        instructions TEXT,
        created_by INT,
        is_public BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
      )
    `;

    // Tabla de ejercicios
    const createExercisesTable = `
      CREATE TABLE IF NOT EXISTS exercises (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(200) NOT NULL,
        description TEXT,
        muscle_groups JSON,
        equipment VARCHAR(200),
        instructions TEXT,
        image_url VARCHAR(500),
        video_url VARCHAR(500),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;

    // Tabla de entrenamientos de usuarios (historial)
    const createUserWorkoutsTable = `
      CREATE TABLE IF NOT EXISTS user_workouts (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        workout_id INT NOT NULL,
        date_completed DATE NOT NULL,
        duration_minutes INT,
        calories_burned INT,
        notes TEXT,
        rating INT CHECK (rating >= 1 AND rating <= 5),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (workout_id) REFERENCES workouts(id) ON DELETE CASCADE
      )
    `;

    // Tabla de objetivos de usuarios
    const createUserGoalsTable = `
      CREATE TABLE IF NOT EXISTS user_goals (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        goal_type ENUM('weight_loss', 'muscle_gain', 'endurance', 'strength', 'other') NOT NULL,
        target_value DECIMAL(10,2),
        current_value DECIMAL(10,2) DEFAULT 0,
        target_date DATE,
        is_achieved BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `;

    // Tabla de relación entrenador-cliente
    const createTrainerClientsTable = `
      CREATE TABLE IF NOT EXISTS trainer_clients (
        id INT AUTO_INCREMENT PRIMARY KEY,
        trainer_id INT NOT NULL,
        client_id INT NOT NULL,
        assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        is_active BOOLEAN DEFAULT true,
        notes TEXT,
        FOREIGN KEY (trainer_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE,
        UNIQUE KEY unique_trainer_client (trainer_id, client_id)
      )
    `;

    // Ejecutar creación de tablas
    await executeQuery(createUsersTable);
    console.log('✅ Tabla users creada/verificada');

    await executeQuery(createWorkoutsTable);
    console.log('✅ Tabla workouts creada/verificada');

    await executeQuery(createExercisesTable);
    console.log('✅ Tabla exercises creada/verificada');

    await executeQuery(createUserWorkoutsTable);
    console.log('✅ Tabla user_workouts creada/verificada');

    await executeQuery(createUserGoalsTable);
    console.log('✅ Tabla user_goals creada/verificada');

    await executeQuery(createTrainerClientsTable);
    console.log('✅ Tabla trainer_clients creada/verificada');

    console.log('🎉 Todas las tablas han sido inicializadas correctamente');

  } catch (error) {
    console.error('❌ Error inicializando tablas:', error.message);
    throw error;
  }
};

module.exports = {
  pool,
  executeQuery,
  testConnection,
  initializeTables
};
