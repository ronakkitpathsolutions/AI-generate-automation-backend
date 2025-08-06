# Testing Automation Backend

A Node.js Express API for managing testing automation actions with MongoDB integration.

## Features

- ✅ RESTful API for managing automation actions
- ✅ MongoDB integration with Mongoose ODM
- ✅ Input validation and error handling
- ✅ CORS support for cross-origin requests
- ✅ Environment-based configuration
- ✅ Comprehensive logging and monitoring

## Prerequisites

- Node.js (v14 or higher)
- MongoDB instance (local or cloud)
- npm or yarn package manager

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd testing-automation-backend
```

2. Install dependencies:
```bash
npm install
```

3. Create environment file:
```bash
cp .env.example .env
```

4. Update the `.env` file with your configuration:
```env
PORT=3001
NODE_ENV=development
DATABASE_URL=mongodb://localhost:27017/testing_automation_db
JWT_SECRET=your_super_secret_jwt_key_here
JWT_EXPIRATION=1h
HASH_SALT_ROUNDS=10
```

## Usage

### Start the server:
```bash
npm start
```

### Development mode with auto-restart:
```bash
npm run dev
```

The server will start on `http://localhost:3001` (or the port specified in your `.env` file).

## API Endpoints

### Health Check
- **GET** `/api/health` - Check API health status

### API Information
- **GET** `/api` - Get API information and available endpoints

### Actions Management
- **GET** `/api/actions` - Get all actions (with pagination)
- **POST** `/api/actions` - Create a new action
- **GET** `/api/actions/:id` - Get a specific action by ID
- **PUT** `/api/actions/:id` - Update an action
- **DELETE** `/api/actions/:id` - Delete an action

## Action Schema

```json
{
  "name": "string (required, max 100 chars)",
  "description": "string (required, max 500 chars)",
  "type": "string (required, enum: ['click', 'input', 'navigate', 'wait', 'assertion', 'custom'])",
  "selector": "string (required for click, input, assertion)",
  "value": "mixed (required for input, assertion)",
  "timeout": "number (default: 5000, max: 60000)",
  "isActive": "boolean (default: true)",
  "priority": "number (1-10, default: 1)",
  "tags": ["array of strings"],
  "metadata": "object (key-value pairs)"
}
```

## Example Requests

### Create an Action
```bash
curl -X POST http://localhost:3001/api/actions \
  -H "Content-Type: application/json" \
  -d '{
    "name": "click submit button",
    "description": "Click the submit button on the form",
    "type": "click",
    "selector": "#submit-btn",
    "timeout": 5000,
    "priority": 1,
    "tags": ["form", "submit"]
  }'
```

### Get All Actions
```bash
curl http://localhost:3001/api/actions
```

### Get Actions with Query Parameters
```bash
curl "http://localhost:3001/api/actions?page=1&limit=5&type=click&isActive=true&sortBy=name&sortOrder=asc"
```

### Update an Action
```bash
curl -X PUT http://localhost:3001/api/actions/:id \
  -H "Content-Type: application/json" \
  -d '{
    "name": "updated action name",
    "description": "Updated description"
  }'
```

### Delete an Action
```bash
curl -X DELETE http://localhost:3001/api/actions/:id
```

## Query Parameters for GET /api/actions

- `page` - Page number (default: 1)
- `limit` - Items per page (default: 10)
- `type` - Filter by action type
- `isActive` - Filter by active status (true/false)
- `sortBy` - Sort field (default: createdAt)
- `sortOrder` - Sort order: asc/desc (default: desc)

## Response Format

### Success Response
```json
{
  "success": true,
  "message": "Success message",
  "data": { ... },
  "pagination": { ... } // For list endpoints
}
```

### Error Response
```json
{
  "success": false,
  "message": "Error message",
  "error": "Detailed error information",
  "errors": ["Array of validation errors"] // For validation failures
}
```

## Development

### Project Structure
```
├── index.js                 # Main application file
├── src/
│   ├── configs/
│   │   ├── databse.js       # Database configuration
│   │   └── env.js           # Environment variables
│   ├── controllers/
│   │   └── actions.controller.js
│   ├── middlewares/
│   │   └── actions.middleware.js
│   ├── models/
│   │   ├── actions.model.js
│   │   └── index.js
│   ├── routes/
│   │   ├── actions.routes.js
│   │   └── index.js
│   └── utils/
│       ├── helper.js
│       └── constants/
│           └── index.js
├── test-api.js             # API testing script
├── package.json
└── README.md
```

### Testing

Run the included test script:
```bash
node test-api.js
```

This will test all the main API endpoints and verify functionality.

## Database

The application uses MongoDB with Mongoose ODM. The database connection is automatically established when the server starts.

### Connection Features:
- Automatic reconnection
- Connection pooling
- Graceful shutdown handling
- Connection status monitoring

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | 3000 |
| `NODE_ENV` | Environment | development |
| `DATABASE_URL` | MongoDB connection string | mongodb://localhost:27017/testing_automation_db |
| `JWT_SECRET` | JWT secret key | your_jwt_secret |
| `JWT_EXPIRATION` | JWT expiration time | 1h |
| `HASH_SALT_ROUNDS` | Bcrypt salt rounds | 10 |

## Error Handling

The API includes comprehensive error handling for:
- Validation errors
- Database connection issues
- Invalid ObjectId formats
- Missing resources (404)
- Server errors (500)

## Logging

The application logs:
- Database connection status
- Server startup information
- Request information (in development)
- Error details with stack traces (in development)

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the ISC License.
