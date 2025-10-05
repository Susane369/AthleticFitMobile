const express = require('express');
const { body, validationResult } = require('express-validator');
const { executeQuery } = require('../config/database');
const { authenticateToken, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// GET /api/workouts - Obtener lista de entrenamientos
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { category, difficulty, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    // Construir query con filtros
    let whereClause = 'WHERE is_public = true';
    const queryParams = [];

    if (category) {
      whereClause += ' AND category = ?';
      queryParams.push(category);
    }

    if (difficulty) {
      whereClause += ' AND difficulty = ?';
      queryParams.push(difficulty);
    }

    // Agregar límite y offset
    queryParams.push(parseInt(limit), parseInt(offset));

    const workouts = await executeQuery(
      `SELECT w.id, w.name, w.description, w.category, w.difficulty, w.duration_minutes, 
              w.calories_burned, w.equipment_needed, w.created_at,
              u.first_name, u.last_name
       FROM workouts w
       LEFT JOIN users u ON w.created_by = u.id
       ${whereClause}
       ORDER BY w.created_at DESC
       LIMIT ? OFFSET ?`,
      queryParams
    );

    // Contar total para paginación
    const totalQuery = await executeQuery(
      `SELECT COUNT(*) as total FROM workouts ${whereClause}`,
      queryParams.slice(0, -2) // Remover limit y offset
    );

    res.json({
      success: true,
      data: {
        workouts,
        pagination: {
          current_page: parseInt(page),
          per_page: parseInt(limit),
          total: totalQuery[0].total,
          total_pages: Math.ceil(totalQuery[0].total / limit)
        }
      }
    });

  } catch (error) {
    console.error('Error obteniendo entrenamientos:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// GET /api/workouts/:id - Obtener entrenamiento específico
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const workoutId = req.params.id;

    const workout = await executeQuery(
      `SELECT w.*, u.first_name, u.last_name
       FROM workouts w
       LEFT JOIN users u ON w.created_by = u.id
       WHERE w.id = ? AND w.is_public = true`,
      [workoutId]
    );

    if (workout.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Entrenamiento no encontrado'
      });
    }

    res.json({
      success: true,
      data: {
        workout: workout[0]
      }
    });

  } catch (error) {
    console.error('Error obteniendo entrenamiento:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// POST /api/workouts - Crear nuevo entrenamiento
router.post('/', [
  authenticateToken,
  body('name').trim().isLength({ min: 3 }).withMessage('Nombre debe tener al menos 3 caracteres'),
  body('category').isIn(['cardio', 'strength', 'flexibility', 'sports', 'other']).withMessage('Categoría inválida'),
  body('difficulty').optional().isIn(['easy', 'medium', 'hard']).withMessage('Dificultad inválida'),
  body('duration_minutes').isInt({ min: 1 }).withMessage('Duración debe ser un número positivo')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Datos inválidos',
        errors: errors.array()
      });
    }

    const {
      name,
      description,
      category,
      difficulty = 'medium',
      duration_minutes,
      calories_burned,
      equipment_needed,
      instructions,
      is_public = true
    } = req.body;

    const result = await executeQuery(
      `INSERT INTO workouts (name, description, category, difficulty, duration_minutes, 
                           calories_burned, equipment_needed, instructions, created_by, is_public)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [name, description, category, difficulty, duration_minutes, calories_burned, 
       equipment_needed, instructions, req.user.id, is_public]
    );

    // Obtener el entrenamiento creado
    const newWorkout = await executeQuery(
      'SELECT * FROM workouts WHERE id = ?',
      [result.insertId]
    );

    res.status(201).json({
      success: true,
      message: 'Entrenamiento creado exitosamente',
      data: {
        workout: newWorkout[0]
      }
    });

  } catch (error) {
    console.error('Error creando entrenamiento:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// POST /api/workouts/:id/complete - Marcar entrenamiento como completado
router.post('/:id/complete', [
  authenticateToken,
  body('duration_minutes').optional().isInt({ min: 1 }).withMessage('Duración debe ser un número positivo'),
  body('calories_burned').optional().isInt({ min: 0 }).withMessage('Calorías deben ser un número positivo'),
  body('rating').optional().isInt({ min: 1, max: 5 }).withMessage('Calificación debe estar entre 1 y 5')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Datos inválidos',
        errors: errors.array()
      });
    }

    const workoutId = req.params.id;
    const { duration_minutes, calories_burned, notes, rating } = req.body;

    // Verificar que el entrenamiento existe
    const workout = await executeQuery(
      'SELECT id FROM workouts WHERE id = ?',
      [workoutId]
    );

    if (workout.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Entrenamiento no encontrado'
      });
    }

    // Registrar entrenamiento completado
    const result = await executeQuery(
      `INSERT INTO user_workouts (user_id, workout_id, date_completed, duration_minutes, 
                                 calories_burned, notes, rating)
       VALUES (?, ?, CURDATE(), ?, ?, ?, ?)`,
      [req.user.id, workoutId, duration_minutes, calories_burned, notes, rating]
    );

    res.status(201).json({
      success: true,
      message: 'Entrenamiento registrado como completado',
      data: {
        user_workout_id: result.insertId
      }
    });

  } catch (error) {
    console.error('Error registrando entrenamiento completado:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// GET /api/workouts/user/history - Historial de entrenamientos del usuario
router.get('/user/history', authenticateToken, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    const history = await executeQuery(
      `SELECT uw.*, w.name as workout_name, w.category, w.difficulty
       FROM user_workouts uw
       JOIN workouts w ON uw.workout_id = w.id
       WHERE uw.user_id = ?
       ORDER BY uw.date_completed DESC, uw.created_at DESC
       LIMIT ? OFFSET ?`,
      [req.user.id, parseInt(limit), parseInt(offset)]
    );

    // Contar total
    const totalQuery = await executeQuery(
      'SELECT COUNT(*) as total FROM user_workouts WHERE user_id = ?',
      [req.user.id]
    );

    res.json({
      success: true,
      data: {
        history,
        pagination: {
          current_page: parseInt(page),
          per_page: parseInt(limit),
          total: totalQuery[0].total,
          total_pages: Math.ceil(totalQuery[0].total / limit)
        }
      }
    });

  } catch (error) {
    console.error('Error obteniendo historial:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// GET /api/workouts/categories - Obtener categorías disponibles
router.get('/categories', (req, res) => {
  const categories = [
    { value: 'cardio', label: 'Cardio', description: 'Ejercicios cardiovasculares' },
    { value: 'strength', label: 'Fuerza', description: 'Entrenamiento de fuerza y resistencia' },
    { value: 'flexibility', label: 'Flexibilidad', description: 'Estiramientos y yoga' },
    { value: 'sports', label: 'Deportes', description: 'Actividades deportivas específicas' },
    { value: 'other', label: 'Otros', description: 'Otros tipos de entrenamiento' }
  ];

  res.json({
    success: true,
    data: {
      categories
    }
  });
});

module.exports = router;
