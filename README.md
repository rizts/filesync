# Cloud-to-Client File Transfer System

This project is a proof-of-concept intended to demonstrate system design and communication patterns, not a production-ready system.

A robust solution for downloading files from on-premise clients to a cloud server using WebSocket reverse connections with Fastify.

## Architecture Overview

This system uses a **reverse connection pattern** where clients establish persistent WebSocket connections to the server. This allows the server to send commands to clients behind NAT/firewalls without requiring port forwarding.

```
┌─────────────────┐         WebSocket          ┌──────────────────┐
│  Cloud Server   │◄────────────────────────────│  On-Premise      │
│  (Public IP)    │         Connection          │  Client          │
│                 │                             │  (Private Net)   │
│  - API/CLI      │─────── File Request ───────►│                  │
│  - File Store   │◄────── File Chunks ─────────│  - data.bin      │
└─────────────────┘                             └──────────────────┘
```

## Design Trade-offs

This implementation uses WebSocket-based reverse connections to simplify NAT traversal and enable server-initiated actions. 
Alternative approaches such as message queues (MQTT, AMQP) or polling-based agents were considered but not implemented to keep the solution lightweight and focused.

WebSocket was chosen for:
- Low latency bidirectional communication
- Simpler operational overhead for a proof-of-concept
- Suitability for long-lived client connections

In a large-scale production environment, message brokers or event-driven architectures could be introduced for better scalability and resilience.


## Features

- ✅ **Environment-based Configuration**: All settings via .env files
- ✅ Persistent WebSocket connections from clients to server
- ✅ Support for large files (100MB+) with chunked transfer
- ✅ Multiple simultaneous client connections
- ✅ RESTful API to trigger file downloads
- ✅ CLI command for file downloads
- ✅ Connection health monitoring
- ✅ Automatic reconnection on client side
- ✅ Progress tracking and error handling
- ✅ Configurable chunk sizes and timeouts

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
├── client/
│   ├── index.js           # Client application
│   ├── package.json
│   ├── .env               # Client configuration (create from .env.example)
│   ├── .env.example       # Client configuration template
│   └── data.bin           # File to be transferred
└── README.md
```

## Installation

### Method 1: Docker (Recommended)

Docker installation is the easiest way to get started. Both server and client can run as containers.

#### Prerequisites
- Docker installed ([Get Docker](https://docs.docker.com/get-docker/))
- Docker Compose installed (included with Docker Desktop)

#### Quick Start with Docker

```bash
# Clone or create the project structure
mkdir file-transfer-system
cd file-transfer-system

# Create configuration files
cp server/.env.example server/.env
cp client/.env.example client/.env

# Edit configuration files
nano server/.env
nano client/.env

# Start everything with Docker Compose
docker compose up -d

# View logs
docker compose logs -f

# Stop everything
docker compose down
```

#### Running Individual Containers

**Server:**
```bash
cd server

# Build image
docker build -t file-transfer-server .

# Run container
docker run -d \
  --name transfer-server \
  -p 3000:3000 \
  -v $(pwd)/downloads:/app/downloads \
  --env-file .env \
  file-transfer-server

# View logs
docker logs -f transfer-server
```

**Client:**
```bash
cd client

# Build image
docker build -t file-transfer-client .

# Run container
docker run -d \
  --name transfer-client-001 \
  --env-file .env \
  -e CLIENT_ID=restaurant-001 \
  file-transfer-client

# View logs
docker logs -f transfer-client-001
```

**Multiple Clients:**
```bash
# Start multiple clients with different IDs
docker run -d --name client-001 -e CLIENT_ID=restaurant-001 --env-file .env file-transfer-client
docker run -d --name client-002 -e CLIENT_ID=restaurant-002 --env-file .env file-transfer-client
docker run -d --name client-003 -e CLIENT_ID=restaurant-003 --env-file .env file-transfer-client
```

### Method 2: Manual Installation (Node.js)

#### Server Setup

```bash
cd server
npm install

# Create configuration file
cp .env.example .env
# Edit .env with your settings
nano .env
```

#### Client Setup

```bash
cd client
npm install

# Create configuration file
cp .env.example .env
# Edit .env with your settings
nano .env
```

## Configuration

### Server Configuration (server/.env)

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

### Client Configuration (client/.env)

```bash
# Server Connection
SERVER_URL=ws://localhost:3000/ws    # WebSocket URL

# Client Configuration
CLIENT_ID=restaurant-001             # Unique client identifier

# File Configuration
FILE_DIR=./data                      # Directory to scan for files (auto-created)
FILE_PATH=./data/data.bin            # Default file path
CHUNK_SIZE=1048576                   # Chunk size (1MB)

# Auto-create file
AUTO_CREATE_FILE=true                # Create sample file if missing
AUTO_CREATE_FILE_SIZE=104857600      # File size (100MB)

# Reconnection Settings
MAX_RECONNECT_ATTEMPTS=10            # Max reconnection attempts
RECONNECT_BASE_DELAY=1000            # Base delay in ms
```

## Usage

### Using Docker

#### Starting the System

```bash
# Start all services (server + clients)
docker compose up -d

# Start only server
docker compose up -d server

# Start specific client
docker compose up -d client-1

# View logs
docker compose logs -f server
docker compose logs -f client-1

# Check status
docker compose ps
```

#### Scaling Clients

```bash
# Scale to multiple clients
docker compose up -d --scale client-1=3

# Or add more clients in docker-compose.yml
```

#### Accessing the Server API

```bash
# From host machine
curl http://localhost:3000/api/clients

# From another container
docker exec -it <container-name> curl http://server:3000/api/clients
```

#### Using CLI Tool in Docker

```bash
# Execute CLI commands inside server container
docker exec -it transfer-server node cli.js clients
docker exec -it transfer-server node cli.js files restaurant-001
docker exec -it transfer-server node cli.js download restaurant-001 data.bin

# Or enter the container
docker exec -it transfer-server sh
node cli.js clients
```

#### Managing Docker Containers

```bash
# Stop all containers
docker compose down

# Stop and remove volumes
docker compose down -v

# Restart specific service
docker compose restart server

# View resource usage
docker stats

# Remove all stopped containers
docker container prune

# View downloaded files
ls -la server/downloads/
```

### Using Node.js (Manual Installation)

#### Starting the Server

```bash
cd server
node index.js
```

The server will start using settings from `.env` file.

### Starting Clients

You can start multiple clients with different configurations:

**Option 1: Using separate .env files**

```bash
# Create different .env files for each client
cd client

# Client 1
cp .env.example .env.restaurant-001
# Edit CLIENT_ID=restaurant-001 in .env.restaurant-001

# Client 2
cp .env.example .env.restaurant-002
# Edit CLIENT_ID=restaurant-002 in .env.restaurant-002

# Start them
node -r dotenv/config index.js dotenv_config_path=.env.restaurant-001
node -r dotenv/config index.js dotenv_config_path=.env.restaurant-002
```

**Option 2: Using environment variables**

```bash
# Terminal 1 - Restaurant 1
cd client
CLIENT_ID=restaurant-001 node index.js

# Terminal 2 - Restaurant 2
cd client
CLIENT_ID=restaurant-002 node index.js
```

**Option 3: Using .env file (single client)**

```bash
cd client
# Edit .env and set CLIENT_ID=restaurant-001
node index.js
```

### Triggering File Downloads

#### Method 1: REST API

```bash
# List connected clients
curl http://localhost:3000/api/clients

# List files on a specific client
curl -X POST http://localhost:3000/api/list-files \
  -H "Content-Type: application/json" \
  -d '{"clientId": "restaurant-001"}'

# Download specific file from client
curl -X POST http://localhost:3000/api/download \
  -H "Content-Type: application/json" \
  -d '{"clientId": "restaurant-001", "filename": "sales-2024.csv"}'
```

#### Method 2: CLI Command

```bash
cd server

# List all connected clients
node cli.js clients

# List files on a specific client
node cli.js files restaurant-001

# Download specific file from client
node cli.js download restaurant-001 sales-2024.csv

# Show help
node cli.js help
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

### POST `/api/list-files`
Get list of files available on a specific client.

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
  "clientId": "restaurant-001",
  "files": [
    {
      "name": "data.bin",
      "size": 104857600,
      "modified": "2024-01-15T10:30:00.000Z",
      "path": "/app/data.bin"
    },
    {
      "name": "sales-2024.csv",
      "size": 2048576,
      "modified": "2024-01-15T09:00:00.000Z",
      "path": "/app/sales-2024.csv"
    }
  ]
}
```

### POST `/api/download`
Initiates file download from a specific client.

**Request Body:**
```json
{
  "clientId": "restaurant-001",
  "filename": "sales-2024.csv"
}
```

**Response:**
```json
{
  "success": true,
  "message": "File downloaded successfully",
  "clientId": "restaurant-001",
  "filename": "sales-2024.csv",
  "path": "/path/to/downloads/restaurant-001_sales-2024.csv",
  "size": 2048576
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

### Server Options

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | 3000 | Port number for the server |
| `HOST` | 0.0.0.0 | Host address (0.0.0.0 = all interfaces) |
| `DOWNLOAD_DIR` | ./downloads | Directory for downloaded files |
| `FILE_TRANSFER_TIMEOUT` | 300000 | Transfer timeout in milliseconds |
| `ENABLE_CORS` | true | Enable Cross-Origin Resource Sharing |
| `CORS_ORIGIN` | * | Allowed CORS origins |
| `ENABLE_LOGGING` | true | Enable detailed logging |

### Client Options

| Variable | Default | Description |
|----------|---------|-------------|
| `SERVER_URL` | ws://localhost:3000/ws | Server WebSocket URL |
| `CLIENT_ID` | Auto-generated | Unique client identifier |
| `FILE_DIR` | ./data | Directory to scan for files (auto-created) |
| `FILE_PATH` | ./data/data.bin | Path to default file |
| `CHUNK_SIZE` | 1048576 | Transfer chunk size (1MB) |
| `AUTO_CREATE_FILE` | true | Create sample file if missing |
| `AUTO_CREATE_FILE_SIZE` | 104857600 | Sample file size (100MB) |
| `MAX_RECONNECT_ATTEMPTS` | 10 | Maximum reconnection attempts |
| `RECONNECT_BASE_DELAY` | 1000 | Base reconnection delay in ms |

### Chunk Size Recommendations

- **Small files (<10MB)**: 512KB - 1MB
- **Medium files (10-100MB)**: 1MB - 2MB
- **Large files (>100MB)**: 2MB - 5MB

Larger chunks provide faster transfer but use more memory.

## File Transfer Protocol

The system uses a custom protocol over WebSocket:

1. **Registration**: Client registers with server
```json
{
  "type": "register",
  "clientId": "restaurant-001",
  "timestamp": "2024-01-15T10:00:00.000Z"
}
```

2. **File List Request**: Server requests list of available files
```json
{
  "type": "file_list_request",
  "requestId": "req_1234567890_abc123"
}
```

3. **File List Response**: Client responds with available files
```json
{
  "type": "file_list",
  "requestId": "req_1234567890_abc123",
  "files": [
    {
      "name": "data.bin",
      "size": 104857600,
      "modified": "2024-01-15T10:00:00.000Z",
      "path": "/app/data.bin"
    }
  ]
}
```

4. **File Request**: Server requests specific file
```json
{
  "type": "file_request",
  "requestId": "req_1234567890_def456",
  "filename": "sales-2024.csv"
}
```

5. **Metadata**: Client responds with file info
```json
{
  "type": "file_metadata",
  "requestId": "req_1234567890_def456",
  "filename": "sales-2024.csv",
  "size": 2048576,
  "chunks": 2
}
```

6. **Chunks**: Client sends file in chunks
```json
{
  "type": "file_chunk",
  "requestId": "req_1234567890_def456",
  "chunkIndex": 0,
  "data": "base64-encoded-data"
}
```

7. **Complete**: Final confirmation
```json
{
  "type": "file_complete",
  "requestId": "req_1234567890_def456"
}
```

8. **Error**: Error notification
```json
{
  "type": "error",
  "requestId": "req_1234567890_def456",
  "message": "File not found"
}
```

## Production Deployment

### Docker Production Deployment

#### 1. Server Deployment with Docker

**Create production docker-compose.yml:**

```yaml
version: '3.8'

services:
  server:
    image: file-transfer-server:latest
    build:
      context: ./server
      dockerfile: Dockerfile
    ports:
      - "443:3000"
    environment:
      - PORT=3000
      - HOST=0.0.0.0
      - DOWNLOAD_DIR=/app/downloads
      - FILE_TRANSFER_TIMEOUT=600000
      - ENABLE_CORS=true
      - CORS_ORIGIN=https://yourdomain.com
      - ENABLE_LOGGING=true
    volumes:
      - ./downloads:/app/downloads
      - ./logs:/app/logs
    restart: unless-stopped
    networks:
      - file-transfer-net
    healthcheck:
      test: ["CMD", "node", "-e", "require('http').get('http://localhost:3000/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s

networks:
  file-transfer-net:
    driver: bridge
```

**Deploy:**
```bash
# Build and start
docker compose -f docker-compose.prod.yml up -d

# View logs
docker compose -f docker-compose.prod.yml logs -f

# Update deployment
docker compose -f docker-compose.prod.yml pull
docker compose -f docker-compose.prod.yml up -d
```

#### 2. Client Deployment with Docker

**Create client Dockerfile with environment:**

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .

# Healthcheck
HEALTHCHECK --interval=60s --timeout=10s --start-period=10s --retries=3 \
  CMD pgrep -f "node index.js" || exit 1

CMD ["node", "index.js"]
```

**Deploy multiple clients:**

```bash
# Build image
docker build -t file-transfer-client:latest ./client

# Deploy to different locations
docker run -d \
  --name client-tokyo-001 \
  --restart unless-stopped \
  -e SERVER_URL=wss://api.yourdomain.com/ws \
  -e CLIENT_ID=restaurant-tokyo-001 \
  -e FILE_PATH=/app/data/export.bin \
  -v /path/to/data:/app/data \
  file-transfer-client:latest

docker run -d \
  --name client-osaka-001 \
  --restart unless-stopped \
  -e SERVER_URL=wss://api.yourdomain.com/ws \
  -e CLIENT_ID=restaurant-osaka-001 \
  -e FILE_PATH=/app/data/export.bin \
  -v /path/to/data:/app/data \
  file-transfer-client:latest
```

#### 3. Using Docker Swarm (Multi-host)

**Initialize Swarm:**
```bash
# On manager node
docker swarm init

# Get join token
docker swarm join-token worker
```

**Create stack file (docker-stack.yml):**

```yaml
version: '3.8'

services:
  server:
    image: your-registry/file-transfer-server:latest
    ports:
      - "443:3000"
    environment:
      - PORT=3000
      - HOST=0.0.0.0
    volumes:
      - downloads:/app/downloads
    deploy:
      replicas: 2
      update_config:
        parallelism: 1
        delay: 10s
      restart_policy:
        condition: on-failure
    networks:
      - transfer-net

  client:
    image: your-registry/file-transfer-client:latest
    environment:
      - SERVER_URL=wss://api.yourdomain.com/ws
    deploy:
      replicas: 5
      restart_policy:
        condition: on-failure
    networks:
      - transfer-net

volumes:
  downloads:

networks:
  transfer-net:
    driver: overlay
```

**Deploy stack:**
```bash
docker stack deploy -c docker-stack.yml file-transfer
```

#### 4. Using Kubernetes

**Create Deployment:**

```yaml
# server-deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: transfer-server
spec:
  replicas: 2
  selector:
    matchLabels:
      app: transfer-server
  template:
    metadata:
      labels:
        app: transfer-server
    spec:
      containers:
      - name: server
        image: your-registry/file-transfer-server:latest
        ports:
        - containerPort: 3000
        env:
        - name: PORT
          value: "3000"
        - name: HOST
          value: "0.0.0.0"
        volumeMounts:
        - name: downloads
          mountPath: /app/downloads
      volumes:
      - name: downloads
        persistentVolumeClaim:
          claimName: downloads-pvc

---
apiVersion: v1
kind: Service
metadata:
  name: transfer-server-service
spec:
  selector:
    app: transfer-server
  ports:
  - protocol: TCP
    port: 80
    targetPort: 3000
  type: LoadBalancer
```

```yaml
# client-deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: transfer-client
spec:
  replicas: 3
  selector:
    matchLabels:
      app: transfer-client
  template:
    metadata:
      labels:
        app: transfer-client
    spec:
      containers:
      - name: client
        image: your-registry/file-transfer-client:latest
        env:
        - name: SERVER_URL
          value: "ws://transfer-server-service/ws"
        - name: CLIENT_ID
          valueFrom:
            fieldRef:
              fieldPath: metadata.name
```

**Deploy to Kubernetes:**
```bash
kubectl apply -f server-deployment.yaml
kubectl apply -f client-deployment.yaml

# Check status
kubectl get pods
kubectl logs -f deployment/transfer-server
```

### Manual Installation Production Deployment

#### 1. Server Deployment (Traditional)
```bash
# Production .env
PORT=443
HOST=0.0.0.0
DOWNLOAD_DIR=/var/app/downloads
FILE_TRANSFER_TIMEOUT=600000
ENABLE_CORS=true
CORS_ORIGIN=https://yourdomain.com
ENABLE_LOGGING=true
```

2. **Use process manager (PM2)**
```bash
npm install -g pm2
pm2 start index.js --name file-transfer-server
pm2 save
pm2 startup
```

3. **Setup reverse proxy (Nginx)**
```nginx
server {
    listen 443 ssl;
    server_name your-server.com;

    location /ws {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }

    location /api {
        proxy_pass http://localhost:3000;
    }
}
```

### Client Deployment

1. **Configure production settings**
```bash
# Production .env
SERVER_URL=wss://your-server.com/ws
CLIENT_ID=restaurant-001
FILE_PATH=/opt/app/data.bin
CHUNK_SIZE=2097152
AUTO_CREATE_FILE=false
MAX_RECONNECT_ATTEMPTS=50
RECONNECT_BASE_DELAY=2000
```

2. **Run as system service (systemd)**
```ini
[Unit]
Description=File Transfer Client
After=network.target

[Service]
Type=simple
User=app
WorkingDirectory=/opt/file-transfer-client
EnvironmentFile=/opt/file-transfer-client/.env
ExecStart=/usr/bin/node index.js
Restart=always

[Install]
WantedBy=multi-user.target
```

## Security Considerations

⚠️ **Important**: This example is for demonstration. For production:

1. **Use WSS (WebSocket Secure)**: Configure TLS/SSL certificates
2. **Implement Authentication**: Add JWT tokens or API keys
3. **Validate Inputs**: Sanitize all client inputs
4. **Rate Limiting**: Prevent abuse
5. **File Validation**: Check file types and sizes
6. **Encryption**: Encrypt sensitive data
7. **Audit Logging**: Track all file transfers
8. **Access Control**: Implement user permissions

This project focuses on demonstrating architecture and data flow. 
Authentication, authorization, and encryption strategies are intentionally simplified and should be enhanced for real-world production use.


## Troubleshooting

### Client Cannot Connect

**Check environment variables:**
```bash
# Verify .env file exists
cat client/.env

# Check SERVER_URL is correct
# Should match server's ws://HOST:PORT/ws
```

**Check server is running:**
```bash
curl http://localhost:3000/health
```

### File Transfer Fails

**Verify file permissions:**
```bash
# Client side - check read permissions
ls -la client/data.bin

# Server side - check write permissions
ls -ld server/downloads
```

**Check configuration:**
- Ensure `FILE_PATH` in client .env points to existing file
- Verify `DOWNLOAD_DIR` in server .env is writable
- Check `FILE_TRANSFER_TIMEOUT` is sufficient for large files

### Configuration Not Loading

**Verify .env file:**
```bash
# Check .env file exists
ls -la server/.env client/.env

# Verify format (no spaces around =)
cat server/.env

# Correct:   PORT=3000
# Incorrect: PORT = 3000
```

### Docker-Specific Issues

#### Cannot Connect Between Containers

**Problem:** Client in Docker can't connect to server

**Solution:**
```bash
# Make sure both are in same network
docker network ls
docker network inspect file-transfer-net

# Use service name instead of localhost
# In client .env:
SERVER_URL=ws://server:3000/ws  # Not localhost!
```

#### Port Already in Use

**Problem:** `Error: bind EADDRINUSE :::3000`

**Solution:**
```bash
# Find what's using the port
docker ps
lsof -i :3000

# Change port in docker-compose.yml
ports:
  - "8080:3000"  # Use different host port
```

#### Volume Permission Issues

**Problem:** Can't write to mounted volumes

**Solution:**
```bash
# Fix permissions
sudo chown -R 1000:1000 server/downloads

# Or in Dockerfile
RUN chown -R node:node /app/downloads
USER node
```

#### Container Keeps Restarting

**Check logs:**
```bash
docker logs transfer-server
docker logs --tail 100 transfer-client-001

# Check container status
docker ps -a
docker inspect transfer-server
```

**Common causes:**
- Wrong environment variables
- Port conflicts
- Missing files
- Network issues

#### High Memory Usage in Docker

**Monitor usage:**
```bash
docker stats

# Limit memory in docker-compose.yml
services:
  server:
    deploy:
      resources:
        limits:
          memory: 512M
```

**Solution:**
```bash
# Reduce chunk size in client
CHUNK_SIZE=524288  # 512KB
```

#### Image Build Fails

**Problem:** `npm install` fails during build

**Solution:**
```bash
# Clear Docker cache
docker builder prune -a

# Rebuild without cache
docker build --no-cache -t file-transfer-server ./server

# Check Dockerfile path
docker build -f server/Dockerfile -t file-transfer-server ./server
```

#### Cannot Access Server from Host

**Problem:** Can't access http://localhost:3000

**Solution:**
```bash
# Check port mapping
docker ps

# Ensure HOST=0.0.0.0 in server .env
# Not HOST=localhost

# Check firewall
sudo ufw allow 3000
```

### Docker Debugging Tips

```bash
# Enter running container
docker exec -it transfer-server sh

# Check environment variables
docker exec transfer-server env

# Check network connectivity
docker exec transfer-client-001 ping server

# View container filesystem
docker exec transfer-server ls -la /app

# Copy files from container
docker cp transfer-server:/app/downloads ./local-downloads

# Restart specific service
docker compose restart server

# Force recreate containers
docker compose up -d --force-recreate

# Remove everything and start fresh
docker compose down -v
docker system prune -a
docker compose up -d
```

## Environment Variables Priority

Configuration is loaded in this order (later overrides earlier):

1. Default values in code
2. `.env` file
3. Environment variables
4. Command line arguments

Example:
```bash
# .env has PORT=3000
# This command overrides it to use PORT=8080
PORT=8080 node index.js
```

## Examples

### Docker Development Setup

**docker-compose.yml:**
```yaml
version: '3.8'

services:
  server:
    build: ./server
    ports:
      - "3000:3000"
    environment:
      - PORT=3000
      - HOST=0.0.0.0
      - DOWNLOAD_DIR=/app/downloads
      - ENABLE_LOGGING=true
    volumes:
      - ./server/downloads:/app/downloads
    networks:
      - dev-net

  client-1:
    build: ./client
    environment:
      - SERVER_URL=ws://server:3000/ws
      - CLIENT_ID=dev-client-001
      - AUTO_CREATE_FILE=true
    depends_on:
      - server
    networks:
      - dev-net

  client-2:
    build: ./client
    environment:
      - SERVER_URL=ws://server:3000/ws
      - CLIENT_ID=dev-client-002
      - AUTO_CREATE_FILE=true
    depends_on:
      - server
    networks:
      - dev-net

networks:
  dev-net:
    driver: bridge
```

**Start development environment:**
```bash
docker compose up -d
docker compose logs -f
```

### Docker Production Setup

**docker-compose.prod.yml:**
```yaml
version: '3.8'

services:
  server:
    image: your-registry.com/file-transfer-server:latest
    ports:
      - "443:3000"
    environment:
      - PORT=3000
      - HOST=0.0.0.0
      - DOWNLOAD_DIR=/app/downloads
      - FILE_TRANSFER_TIMEOUT=600000
      - ENABLE_CORS=true
      - CORS_ORIGIN=https://app.example.com
      - ENABLE_LOGGING=true
    volumes:
      - /var/app/data/downloads:/app/downloads
      - /var/app/logs:/app/logs
    restart: unless-stopped
    deploy:
      resources:
        limits:
          memory: 1G
          cpus: '1.0'
    networks:
      - prod-net
    healthcheck:
      test: ["CMD", "wget", "--quiet", "--tries=1", "--spider", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3

networks:
  prod-net:
    driver: bridge
```

**Deploy:**
```bash
docker compose -f docker-compose.prod.yml up -d
```

### Multiple Locations with Docker

**Location 1 (Tokyo):**
```bash
# Tokyo server
docker run -d \
  --name server-tokyo \
  -p 3000:3000 \
  -e PORT=3000 \
  -e HOST=0.0.0.0 \
  -v /data/tokyo/downloads:/app/downloads \
  file-transfer-server

# Tokyo clients
for i in {1..5}; do
  docker run -d \
    --name client-tokyo-00$i \
    -e SERVER_URL=ws://server-tokyo:3000/ws \
    -e CLIENT_ID=tokyo-restaurant-00$i \
    file-transfer-client
done
```

**Location 2 (Osaka):**
```bash
# Osaka clients connecting to Tokyo server
for i in {1..3}; do
  docker run -d \
    --name client-osaka-00$i \
    -e SERVER_URL=wss://tokyo-server.example.com/ws \
    -e CLIENT_ID=osaka-restaurant-00$i \
    file-transfer-client
done
```

### CI/CD with Docker

**GitHub Actions (.github/workflows/deploy.yml):**
```yaml
name: Deploy File Transfer System

on:
  push:
    branches: [ main ]

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      
      - name: Build Server Image
        run: |
          docker build -t ${{ secrets.REGISTRY }}/file-transfer-server:latest ./server
          docker push ${{ secrets.REGISTRY }}/file-transfer-server:latest
      
      - name: Build Client Image
        run: |
          docker build -t ${{ secrets.REGISTRY }}/file-transfer-client:latest ./client
          docker push ${{ secrets.REGISTRY }}/file-transfer-client:latest
      
      - name: Deploy to Production
        run: |
          ssh ${{ secrets.PROD_SERVER }} "
            cd /opt/file-transfer &&
            docker compose pull &&
            docker compose up -d
          "
```

### Development Setup (Node.js)

```bash
# Server .env
PORT=3000
HOST=localhost
DOWNLOAD_DIR=./downloads
ENABLE_LOGGING=true

# Client .env
SERVER_URL=ws://localhost:3000/ws
CLIENT_ID=dev-client-001
AUTO_CREATE_FILE=true
```

### Production Setup (Node.js)

```bash
# Server .env
PORT=443
HOST=0.0.0.0
DOWNLOAD_DIR=/var/app/data/downloads
FILE_TRANSFER_TIMEOUT=600000
ENABLE_CORS=true
CORS_ORIGIN=https://app.example.com
ENABLE_LOGGING=true

# Client .env
SERVER_URL=wss://api.example.com/ws
CLIENT_ID=prod-restaurant-tokyo-001
FILE_PATH=/opt/restaurant/data/export.bin
CHUNK_SIZE=2097152
AUTO_CREATE_FILE=false
MAX_RECONNECT_ATTEMPTS=100
```

## License

MIT

## Contributing

Contributions are welcome! Please submit pull requests or open issues for bugs and feature requests.