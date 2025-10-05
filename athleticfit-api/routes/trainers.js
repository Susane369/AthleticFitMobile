const express = require('express');
const { body, validationResult } = require('express-validator');
const { executeQuery } = require('../config/database');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

// GET /api/trainers/clients - Obtener lista de clientes asignados al entrenador
router.get('/clients', [authenticateToken, authorizeRoles('trainer', 'admin')], async (req, res) => {
  try {
    const { is_active = true, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE tc.trainer_id = ?';
    const queryParams = [req.user.id];

    if (is_active !== undefined) {
      whereClause += ' AND tc.is_active = ?';
      queryParams.push((is_active === 'true' || is_active === true) ? 1 : 0);
    }

    queryParams.push(parseInt(limit), parseInt(offset));

    const clients = await executeQuery(
      `SELECT u.id, u.email, u.first_name, u.last_name, u.date_of_birth, u.gender, 
              u.height, u.weight, u.fitness_level, u.profile_image,
              tc.assigned_at, tc.is_active, tc.notes
       FROM trainer_clients tc
       JOIN users u ON tc.client_id = u.id
       ${whereClause}
       ORDER BY tc.assigned_at DESC
       LIMIT ? OFFSET ?`,
      queryParams
    );

    // Contar total
    const totalQuery = await executeQuery(
      `SELECT COUNT(*) as total FROM trainer_clients tc ${whereClause}`,
      queryParams.slice(0, -2)
    );

    res.json({
      success: true,
      data: {
        clients,
        pagination: {
          current_page: parseInt(page),
          per_page: parseInt(limit),
          total: totalQuery[0].total,
          total_pages: Math.ceil(totalQuery[0].total / limit)
        }
      }
    });

  } catch (error) {
    console.error('Error obteniendo clientes:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// POST /api/trainers/clients - Asignar cliente a entrenador
router.post('/clients', [
  authenticateToken,
  authorizeRoles('trainer', 'admin'),
  body('client_id').isInt().withMessage('ID de cliente requerido')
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

    const { client_id, notes } = req.body;

    // Verificar que el cliente existe y tiene rol 'client'
    const client = await executeQuery(
      'SELECT id, role FROM users WHERE id = ? AND is_active = true',
      [client_id]
    );

    if (client.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Cliente no encontrado'
      });
    }

    if (client[0].role !== 'client') {
      return res.status(400).json({
        success: false,
        message: 'El usuario debe tener rol de cliente'
      });
    }

    // Verificar si ya existe la relación
    const existingRelation = await executeQuery(
      'SELECT id, is_active FROM trainer_clients WHERE trainer_id = ? AND client_id = ?',
      [req.user.id, client_id]
    );

    if (existingRelation.length > 0) {
      // Si existe pero está inactiva, reactivarla
      if (!existingRelation[0].is_active) {
        await executeQuery(
          'UPDATE trainer_clients SET is_active = true, notes = ? WHERE id = ?',
          [notes || null, existingRelation[0].id]
        );

        return res.json({
          success: true,
          message: 'Relación entrenador-cliente reactivada exitosamente'
        });
      }

      return res.status(409).json({
        success: false,
        message: 'El cliente ya está asignado a este entrenador'
      });
    }

    // Crear nueva relación
    await executeQuery(
      'INSERT INTO trainer_clients (trainer_id, client_id, notes) VALUES (?, ?, ?)',
      [req.user.id, client_id, notes || null]
    );

    res.status(201).json({
      success: true,
      message: 'Cliente asignado exitosamente'
    });

  } catch (error) {
    console.error('Error asignando cliente:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// DELETE /api/trainers/clients/:clientId - Desasignar cliente
router.delete('/clients/:clientId', [authenticateToken, authorizeRoles('trainer', 'admin')], async (req, res) => {
  try {
    const clientId = req.params.clientId;

    const result = await executeQuery(
      'UPDATE trainer_clients SET is_active = false WHERE trainer_id = ? AND client_id = ?',
      [req.user.id, clientId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Relación entrenador-cliente no encontrada'
      });
    }

    res.json({
      success: true,
      message: 'Cliente desasignado exitosamente'
    });

  } catch (error) {
    console.error('Error desasignando cliente:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// GET /api/trainers/clients/:clientId - Obtener detalle de un cliente específico
router.get('/clients/:clientId', [authenticateToken, authorizeRoles('trainer', 'admin')], async (req, res) => {
  try {
    const clientId = req.params.clientId;

    // Verificar que el cliente está asignado al entrenador
    const relation = await executeQuery(
      `SELECT tc.*, u.id, u.email, u.first_name, u.last_name, u.date_of_birth, 
              u.gender, u.height, u.weight, u.fitness_level, u.profile_image, u.created_at
       FROM trainer_clients tc
       JOIN users u ON tc.client_id = u.id
       WHERE tc.trainer_id = ? AND tc.client_id = ? AND tc.is_active = true`,
      [req.user.id, clientId]
    );

    if (relation.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Cliente no encontrado o no asignado'
      });
    }

    // Obtener estadísticas del cliente
    const stats = await executeQuery(
      `SELECT 
        COUNT(*) as total_workouts,
        SUM(duration_minutes) as total_minutes,
        SUM(calories_burned) as total_calories,
        AVG(rating) as average_rating
       FROM user_workouts 
       WHERE user_id = ?`,
      [clientId]
    );

    // Obtener objetivos activos
    const goals = await executeQuery(
      `SELECT goal_type, target_value, current_value, target_date, 
              ROUND((current_value / target_value) * 100, 2) as progress_percentage
       FROM user_goals 
       WHERE user_id = ? AND is_achieved = false
       ORDER BY created_at DESC`,
      [clientId]
    );

    res.json({
      success: true,
      data: {
        client: relation[0],
        stats: stats[0],
        goals
      }
    });

  } catch (error) {
    console.error('Error obteniendo detalle del cliente:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// GET /api/trainers/stats - Estadísticas generales del entrenador
router.get('/stats', [authenticateToken, authorizeRoles('trainer', 'admin')], async (req, res) => {
  try {
    // Total de clientes activos
    const activeClients = await executeQuery(
      'SELECT COUNT(*) as total FROM trainer_clients WHERE trainer_id = ? AND is_active = true',
      [req.user.id]
    );

    // Total de clientes históricos
    const totalClients = await executeQuery(
      'SELECT COUNT(*) as total FROM trainer_clients WHERE trainer_id = ?',
      [req.user.id]
    );

    // Entrenamientos completados por sus clientes (últimos 30 días)
    const recentWorkouts = await executeQuery(
      `SELECT COUNT(*) as total
       FROM user_workouts uw
       JOIN trainer_clients tc ON uw.user_id = tc.client_id
       WHERE tc.trainer_id = ? AND tc.is_active = true
         AND uw.date_completed >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)`,
      [req.user.id]
    );

    res.json({
      success: true,
      data: {
        active_clients: activeClients[0].total,
        total_clients: totalClients[0].total,
        recent_workouts: recentWorkouts[0].total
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

// PUT /api/trainers/clients/:clientId/notes - Actualizar notas del cliente
router.put('/clients/:clientId/notes', [
  authenticateToken,
  authorizeRoles('trainer', 'admin'),
  body('notes').optional().isString().withMessage('Las notas deben ser texto')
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

    const clientId = req.params.clientId;
    const { notes } = req.body;

    const result = await executeQuery(
      'UPDATE trainer_clients SET notes = ? WHERE trainer_id = ? AND client_id = ? AND is_active = true',
      [notes, req.user.id, clientId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Relación entrenador-cliente no encontrada'
      });
    }

    res.json({
      success: true,
      message: 'Notas actualizadas exitosamente'
    });

  } catch (error) {
    console.error('Error actualizando notas:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

module.exports = router;
