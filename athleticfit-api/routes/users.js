const express = require('express');
const bcrypt = require('bcryptjs');
const { body, validationResult } = require('express-validator');
const { executeQuery } = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// GET /api/users/profile - Obtener perfil del usuario
router.get('/profile', authenticateToken, async (req, res) => {
  try {
    const userData = await executeQuery(
      `SELECT id, email, first_name, last_name, role, date_of_birth, gender, height, weight, 
              fitness_level, profile_image, created_at, updated_at 
       FROM users WHERE id = ?`,
      [req.user.id]
    );

    if (userData.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado'
      });
    }

    res.json({
      success: true,
      data: {
        user: userData[0]
      }
    });

  } catch (error) {
    console.error('Error obteniendo perfil:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// PUT /api/users/profile - Actualizar perfil del usuario
router.put('/profile', [
  authenticateToken,
  body('first_name').optional().trim().isLength({ min: 2 }).withMessage('Nombre debe tener al menos 2 caracteres'),
  body('last_name').optional().trim().isLength({ min: 2 }).withMessage('Apellido debe tener al menos 2 caracteres'),
  body('email').optional().isEmail().normalizeEmail().withMessage('Email válido requerido'),
  body('height').optional().isFloat({ min: 50, max: 300 }).withMessage('Altura debe estar entre 50 y 300 cm'),
  body('weight').optional().isFloat({ min: 20, max: 500 }).withMessage('Peso debe estar entre 20 y 500 kg'),
  body('gender').optional().isIn(['male', 'female', 'other']).withMessage('Género debe ser male, female u other'),
  body('fitness_level').optional().isIn(['beginner', 'intermediate', 'advanced']).withMessage('Nivel debe ser beginner, intermediate o advanced')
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

    const { first_name, last_name, email, date_of_birth, gender, height, weight, fitness_level, profile_image } = req.body;

    // Si se está actualizando el email, verificar que no exista
    if (email) {
      const existingUser = await executeQuery(
        'SELECT id FROM users WHERE email = ? AND id != ?',
        [email, req.user.id]
      );

      if (existingUser.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'El email ya está en uso'
        });
      }
    }

    // Construir query dinámicamente
    const updateFields = [];
    const updateValues = [];

    if (first_name !== undefined) {
      updateFields.push('first_name = ?');
      updateValues.push(first_name);
    }
    if (last_name !== undefined) {
      updateFields.push('last_name = ?');
      updateValues.push(last_name);
    }
    if (email !== undefined) {
      updateFields.push('email = ?');
      updateValues.push(email);
    }
    if (date_of_birth !== undefined) {
      updateFields.push('date_of_birth = ?');
      updateValues.push(date_of_birth);
    }
    if (gender !== undefined) {
      updateFields.push('gender = ?');
      updateValues.push(gender);
    }
    if (height !== undefined) {
      updateFields.push('height = ?');
      updateValues.push(height);
    }
    if (weight !== undefined) {
      updateFields.push('weight = ?');
      updateValues.push(weight);
    }
    if (fitness_level !== undefined) {
      updateFields.push('fitness_level = ?');
      updateValues.push(fitness_level);
    }
    if (profile_image !== undefined) {
      updateFields.push('profile_image = ?');
      updateValues.push(profile_image);
    }

    if (updateFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No hay campos para actualizar'
      });
    }

    updateValues.push(req.user.id);

    await executeQuery(
      `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`,
      updateValues
    );

    // Obtener datos actualizados
    const updatedUser = await executeQuery(
      `SELECT id, email, first_name, last_name, role, date_of_birth, gender, height, weight, 
              fitness_level, profile_image, created_at, updated_at 
       FROM users WHERE id = ?`,
      [req.user.id]
    );

    res.json({
      success: true,
      message: 'Perfil actualizado exitosamente',
      data: {
        user: updatedUser[0]
      }
    });

  } catch (error) {
    console.error('Error actualizando perfil:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// PUT /api/users/password - Cambiar contraseña
router.put('/password', [
  authenticateToken,
  body('current_password').notEmpty().withMessage('Contraseña actual requerida'),
  body('new_password').isLength({ min: 6 }).withMessage('Nueva contraseña debe tener al menos 6 caracteres')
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

    const { current_password, new_password } = req.body;

    // Obtener contraseña actual
    const userData = await executeQuery(
      'SELECT password FROM users WHERE id = ?',
      [req.user.id]
    );

    if (userData.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado'
      });
    }

    // Verificar contraseña actual
    const isCurrentPasswordValid = await bcrypt.compare(current_password, userData[0].password);
    if (!isCurrentPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Contraseña actual incorrecta'
      });
    }

    // Encriptar nueva contraseña
    const saltRounds = 12;
    const hashedNewPassword = await bcrypt.hash(new_password, saltRounds);

    // Actualizar contraseña
    await executeQuery(
      'UPDATE users SET password = ? WHERE id = ?',
      [hashedNewPassword, req.user.id]
    );

    res.json({
      success: true,
      message: 'Contraseña actualizada exitosamente'
    });

  } catch (error) {
    console.error('Error cambiando contraseña:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// DELETE /api/users/account - Desactivar cuenta
router.delete('/account', authenticateToken, async (req, res) => {
  try {
    await executeQuery(
      'UPDATE users SET is_active = false WHERE id = ?',
      [req.user.id]
    );

    res.json({
      success: true,
      message: 'Cuenta desactivada exitosamente'
    });

  } catch (error) {
    console.error('Error desactivando cuenta:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// GET /api/users/stats - Estadísticas del usuario
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    // Obtener estadísticas básicas
    const workoutStats = await executeQuery(
      `SELECT 
        COUNT(*) as total_workouts,
        SUM(duration_minutes) as total_minutes,
        SUM(calories_burned) as total_calories,
        AVG(rating) as average_rating
       FROM user_workouts 
       WHERE user_id = ?`,
      [req.user.id]
    );

    // Entrenamientos por mes (últimos 6 meses)
    const monthlyStats = await executeQuery(
      `SELECT 
        DATE_FORMAT(date_completed, '%Y-%m') as month,
        COUNT(*) as workouts_count,
        SUM(duration_minutes) as total_minutes
       FROM user_workouts 
       WHERE user_id = ? AND date_completed >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
       GROUP BY DATE_FORMAT(date_completed, '%Y-%m')
       ORDER BY month DESC`,
      [req.user.id]
    );

    // Objetivos activos
    const activeGoals = await executeQuery(
      `SELECT goal_type, target_value, current_value, target_date, 
              ROUND((current_value / target_value) * 100, 2) as progress_percentage
       FROM user_goals 
       WHERE user_id = ? AND is_achieved = false
       ORDER BY created_at DESC`,
      [req.user.id]
    );

    res.json({
      success: true,
      data: {
        workout_stats: workoutStats[0],
        monthly_stats: monthlyStats,
        active_goals: activeGoals
      }
    });

  } catch (error) {
    console.error('Error obteniendo estadísticas:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

module.exports = router;
