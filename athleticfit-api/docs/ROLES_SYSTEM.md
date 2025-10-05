# Sistema de Roles - AthleticFit API

## Descripción General

Se ha implementado un sistema de roles completo para diferenciar entre tres tipos de usuarios:
- **Admin**: Administrador del gimnasio con acceso completo
- **Trainer**: Entrenador que puede gestionar clientes y rutinas
- **Client**: Usuario/cliente del gimnasio

## Cambios en la Base de Datos

### Tabla `users`
Se agregó el campo `role`:
```sql
role ENUM('admin', 'trainer', 'client') DEFAULT 'client'
```

### Nueva Tabla `trainer_clients`
Gestiona la relación entre entrenadores y clientes:
```sql
CREATE TABLE trainer_clients (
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
```

## Cambios en Autenticación

### JWT Token
El token JWT ahora incluye el rol del usuario:
```javascript
{
  userId: 123,
  role: 'trainer'
}
```

### Endpoints Actualizados

#### POST `/api/auth/register`
**Nuevo campo opcional:**
- `role` (string, opcional): 'admin', 'trainer' o 'client'. Default: 'client'

**Ejemplo:**
```json
{
  "email": "trainer@gym.com",
  "password": "password123",
  "first_name": "Juan",
  "last_name": "Pérez",
  "role": "trainer"
}
```

#### POST `/api/auth/login`
**Respuesta actualizada incluye el rol:**
```json
{
  "success": true,
  "message": "Inicio de sesión exitoso",
  "data": {
    "user": {
      "id": 1,
      "email": "trainer@gym.com",
      "first_name": "Juan",
      "last_name": "Pérez",
      "role": "trainer",
      ...
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

## Nuevo Middleware

### `authorizeRoles(...roles)`
Middleware para proteger rutas por rol:

```javascript
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

// Solo entrenadores y admins
router.get('/clients', 
  authenticateToken, 
  authorizeRoles('trainer', 'admin'), 
  handler
);
```

**Respuesta de error (403):**
```json
{
  "success": false,
  "message": "No tienes permisos para acceder a este recurso",
  "required_role": ["trainer", "admin"],
  "your_role": "client"
}
```

## Nuevos Endpoints - Gestión de Entrenadores

### Base URL: `/api/trainers`

Todos los endpoints requieren autenticación y rol de `trainer` o `admin`.

---

### 1. GET `/api/trainers/clients`
Obtener lista de clientes asignados al entrenador.

**Query Parameters:**
- `is_active` (boolean, opcional): Filtrar por estado activo. Default: true
- `page` (number, opcional): Página actual. Default: 1
- `limit` (number, opcional): Resultados por página. Default: 20

**Respuesta exitosa (200):**
```json
{
  "success": true,
  "data": {
    "clients": [
      {
        "id": 5,
        "email": "cliente@example.com",
        "first_name": "María",
        "last_name": "González",
        "date_of_birth": "1990-05-15",
        "gender": "female",
        "height": 165.00,
        "weight": 60.00,
        "fitness_level": "intermediate",
        "profile_image": null,
        "assigned_at": "2025-10-01T10:30:00.000Z",
        "is_active": true,
        "notes": "Cliente motivada, enfoque en pérdida de peso"
      }
    ],
    "pagination": {
      "current_page": 1,
      "per_page": 20,
      "total": 15,
      "total_pages": 1
    }
  }
}
```

---

### 2. POST `/api/trainers/clients`
Asignar un cliente al entrenador.

**Body:**
```json
{
  "client_id": 5,
  "notes": "Cliente nuevo, enfoque en fuerza"
}
```

**Respuesta exitosa (201):**
```json
{
  "success": true,
  "message": "Cliente asignado exitosamente"
}
```

**Errores posibles:**
- 404: Cliente no encontrado
- 400: El usuario no tiene rol de cliente
- 409: El cliente ya está asignado

---

### 3. GET `/api/trainers/clients/:clientId`
Obtener detalle completo de un cliente específico.

**Respuesta exitosa (200):**
```json
{
  "success": true,
  "data": {
    "client": {
      "id": 5,
      "email": "cliente@example.com",
      "first_name": "María",
      "last_name": "González",
      "date_of_birth": "1990-05-15",
      "gender": "female",
      "height": 165.00,
      "weight": 60.00,
      "fitness_level": "intermediate",
      "assigned_at": "2025-10-01T10:30:00.000Z",
      "is_active": true,
      "notes": "Cliente motivada"
    },
    "stats": {
      "total_workouts": 45,
      "total_minutes": 2250,
      "total_calories": 15000,
      "average_rating": 4.5
    },
    "goals": [
      {
        "goal_type": "weight_loss",
        "target_value": 55.00,
        "current_value": 58.00,
        "target_date": "2025-12-31",
        "progress_percentage": 50.00
      }
    ]
  }
}
```

---

### 4. DELETE `/api/trainers/clients/:clientId`
Desasignar un cliente (marca como inactivo).

**Respuesta exitosa (200):**
```json
{
  "success": true,
  "message": "Cliente desasignado exitosamente"
}
```

---

### 5. PUT `/api/trainers/clients/:clientId/notes`
Actualizar notas del cliente.

**Body:**
```json
{
  "notes": "Progreso excelente, aumentar intensidad"
}
```

**Respuesta exitosa (200):**
```json
{
  "success": true,
  "message": "Notas actualizadas exitosamente"
}
```

---

### 6. GET `/api/trainers/stats`
Obtener estadísticas generales del entrenador.

**Respuesta exitosa (200):**
```json
{
  "success": true,
  "data": {
    "active_clients": 12,
    "total_clients": 15,
    "recent_workouts": 78
  }
}
```

## Migración de Datos

Si ya tienes usuarios en la base de datos, ejecuta el script de migración:

```bash
node athleticfit-api/scripts/migrate-add-roles.js
```

Este script:
1. Verifica si la columna `role` existe
2. Si no existe, la agrega a la tabla `users`
3. Actualiza todos los usuarios existentes con rol 'client'

## Ejemplos de Uso

### Crear un entrenador
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "trainer@gym.com",
    "password": "password123",
    "first_name": "Juan",
    "last_name": "Pérez",
    "role": "trainer"
  }'
```

### Asignar cliente a entrenador
```bash
curl -X POST http://localhost:3000/api/trainers/clients \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TRAINER_TOKEN" \
  -d '{
    "client_id": 5,
    "notes": "Cliente nuevo"
  }'
```

### Listar clientes del entrenador
```bash
curl -X GET http://localhost:3000/api/trainers/clients \
  -H "Authorization: Bearer YOUR_TRAINER_TOKEN"
```

## Próximos Pasos

Con el sistema de roles implementado, ahora puedes continuar con:

1. **Fase 2**: Biblioteca de Ejercicios
2. **Fase 3**: Sistema de Rutinas Personalizadas
3. **Fase 4**: Seguimiento de Progreso Mejorado

## Notas Importantes

- Los usuarios existentes se migran automáticamente como 'client'
- El rol 'admin' debe asignarse manualmente en la base de datos por seguridad
- Los entrenadores solo pueden ver y gestionar sus propios clientes
- La relación entrenador-cliente se marca como inactiva, no se elimina
