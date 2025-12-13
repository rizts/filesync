# Cloud-to-Client File Transfer System

A robust solution for downloading files from on-premise clients to a cloud server using WebSocket reverse connections with Fastify.

## Project Structure

```
project/
├── server/
│   ├── index.js           # Main server application
│   ├── cli.js             # CLI tool
│   ├── package.json
│   ├── .env               # Server configuration (create from .env.example)
│   ├── .env.example       # Server configuration template
│   └── downloads/         # Downloaded files storage
└── README.md
```

## Installation

```bash
cd server
npm install

# Create configuration file
cp .env.example .env
# Edit .env with your settings
nano .env
```

## Configuration

```bash
# Server Configuration
PORT=3000                      # Server port
HOST=0.0.0.0                   # Server host (0.0.0.0 for all interfaces)

# Download Directory
DOWNLOAD_DIR=./downloads       # Where to store downloaded files

# File Transfer Settings
FILE_TRANSFER_TIMEOUT=300000   # Timeout in ms (5 minutes)

# CORS Settings
ENABLE_CORS=true               # Enable CORS
CORS_ORIGIN=*                  # Allowed origins

# Logging
ENABLE_LOGGING=true            # Enable detailed logging
```

### Starting the Server

```bash
cd server
node index.js
```

The server will start using settings from `.env` file.

### Triggering File Downloads

```bash
# Download file from a specific client
curl -X POST http://localhost:3000/api/download \
  -H "Content-Type: application/json" \
  -d '{"clientId": "restaurant-001"}'

# List connected clients
curl http://localhost:3000/api/clients
```

## API Endpoints

### GET `/api/clients`
Returns list of connected clients.

**Response:**
```json
{
  "clients": ["restaurant-001", "restaurant-002"],
  "count": 2
}
```

### POST `/api/download`
Initiates file download from a specific client.

**Request Body:**
```json
{
  "clientId": "restaurant-001"
}
```

**Response:**
```json
{
  "success": true,
  "message": "File downloaded successfully",
  "clientId": "restaurant-001",
  "filename": "data.bin",
  "path": "/path/to/downloads/restaurant-001_data.bin",
  "size": 104857600
}
```

### GET `/health`
Health check endpoint.

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "connectedClients": 2
}
```

## Configuration Options Explained

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | 3000 | Port number for the server |
| `HOST` | 0.0.0.0 | Host address (0.0.0.0 = all interfaces) |
| `DOWNLOAD_DIR` | ./downloads | Directory for downloaded files |
| `FILE_TRANSFER_TIMEOUT` | 300000 | Transfer timeout in milliseconds |
| `ENABLE_CORS` | true | Enable Cross-Origin Resource Sharing |
| `CORS_ORIGIN` | * | Allowed CORS origins |
| `ENABLE_LOGGING` | true | Enable detailed logging |

## License

MIT