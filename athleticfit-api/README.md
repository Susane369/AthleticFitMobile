# 🏋️ AthleticFit API

API Backend para la aplicación móvil AthleticFitMobile desarrollada con Node.js + Express + MySQL.

## 🚀 Instalación y Configuración

### 1. Instalar Dependencias
```bash
npm install
```

### 2. Configurar Base de Datos
- Asegúrate de tener MySQL corriendo en `127.0.0.1:3306`
- La base de datos `athleticfit_db` debe existir
- Configuración en `.env`:
  ```
  DB_HOST=127.0.0.1
  DB_PORT=3306
  DB_USER=root
  DB_PASSWORD=
  DB_NAME=athleticfit_db
  ```

### 3. Iniciar Servidor
```bash
# Desarrollo
npm run dev

# Producción
npm start
```

El servidor estará disponible en: `http://localhost:3000`

## 📊 Estructura de la Base de Datos

### Tablas Principales

#### `users` - Usuarios
- `id` (PK)
- `email` (UNIQUE)
- `password` (encriptada)
- `first_name`, `last_name`
- `date_of_birth`, `gender`
- `height`, `weight`
- `fitness_level` (beginner/intermediate/advanced)
- `profile_image`
- `is_active`
- `created_at`, `updated_at`

#### `workouts` - Entrenamientos
- `id` (PK)
- `name`, `description`
- `category` (cardio/strength/flexibility/sports/other)
- `difficulty` (easy/medium/hard)
- `duration_minutes`
- `calories_burned`
- `equipment_needed`
- `instructions`
- `created_by` (FK users)
- `is_public`

#### `user_workouts` - Historial de Entrenamientos
- `id` (PK)
- `user_id` (FK users)
- `workout_id` (FK workouts)
- `date_completed`
- `duration_minutes`
- `calories_burned`
- `notes`
- `rating` (1-5)

#### `user_goals` - Objetivos de Usuario
- `id` (PK)
- `user_id` (FK users)
- `goal_type` (weight_loss/muscle_gain/endurance/strength/other)
- `target_value`, `current_value`
- `target_date`
- `is_achieved`

## 🛠️ Endpoints de la API

### Autenticación (`/api/auth`)
- `POST /register` - Registro de usuario
- `POST /login` - Inicio de sesión
- `GET /me` - Información del usuario actual
- `POST /refresh` - Renovar token

### Usuarios (`/api/users`)
- `GET /profile` - Obtener perfil
- `PUT /profile` - Actualizar perfil
- `PUT /password` - Cambiar contraseña
- `DELETE /account` - Desactivar cuenta
- `GET /stats` - Estadísticas del usuario

### Entrenamientos (`/api/workouts`)
- `GET /` - Lista de entrenamientos (con filtros)
- `GET /:id` - Entrenamiento específico
- `POST /` - Crear entrenamiento
- `POST /:id/complete` - Marcar como completado
- `GET /user/history` - Historial del usuario
- `GET /categories` - Categorías disponibles

## 🔐 Autenticación

La API utiliza JWT (JSON Web Tokens) para autenticación:

1. **Registro/Login**: Devuelve un token JWT
2. **Rutas protegidas**: Requieren header `Authorization: Bearer <token>`
3. **Expiración**: Tokens expiran en 7 días por defecto

## 📝 Ejemplos de Uso

### Registro
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "usuario@example.com",
    "password": "password123",
    "first_name": "Juan",
    "last_name": "Pérez"
  }'
```

### Login
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "usuario@example.com",
    "password": "password123"
  }'
```

### Obtener Entrenamientos
```bash
curl -X GET "http://localhost:3000/api/workouts?category=cardio&difficulty=medium"
```

## 🔧 Configuración de Desarrollo

### Variables de Entorno
```env
# Base de Datos
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=athleticfit_db

# Servidor
PORT=3000
NODE_ENV=development

# Seguridad
JWT_SECRET=tu_jwt_secret_key
JWT_EXPIRES_IN=7d

# CORS
CORS_ORIGIN=*
```

### Scripts Disponibles
- `npm start` - Iniciar servidor en producción
- `npm run dev` - Iniciar servidor en desarrollo con nodemon
- `npm test` - Ejecutar tests (por implementar)

## 🛡️ Seguridad

- **Helmet**: Headers de seguridad HTTP
- **Rate Limiting**: Máximo 100 requests por 15 minutos por IP
- **CORS**: Configurado para permitir requests desde el frontend
- **Bcrypt**: Encriptación de contraseñas con salt rounds 12
- **JWT**: Tokens seguros con expiración
- **Validación**: Express-validator para validar datos de entrada

## 📱 Integración con React Native

Para conectar desde React Native, instala axios:
```bash
npm install axios
```

Ejemplo de servicio API:
```javascript
import axios from 'axios';

const API_BASE_URL = 'http://localhost:3000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
});

export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (userData) => api.post('/auth/register', userData),
};
```

## 🚨 Health Check

Verifica que la API esté funcionando:
```bash
curl http://localhost:3000/api/health
```

Respuesta esperada:
```json
{
  "status": "OK",
  "message": "AthleticFit API está funcionando correctamente",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "version": "1.0.0"
}
```
