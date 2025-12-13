# File Transfer System - Docker Commands
# Usage: make <target>

.PHONY: help build up down logs restart clean scale-clients

# Docker Compose command (v2 uses 'docker compose' instead of 'docker-compose')
DOCKER_COMPOSE := docker compose

# Load environment variables if .env exists
-include .env
export

# Default target
help:
	@echo "File Transfer System - Available Commands:"
	@echo ""
	@echo "Development:"
	@echo "  make build          - Build Docker images"
	@echo "  make up             - Start all services"
	@echo "  make down           - Stop all services"
	@echo "  make restart        - Restart all services"
	@echo "  make logs           - View logs (all services)"
	@echo "  make logs-server    - View server logs only"
	@echo "  make logs-client    - View client logs only"
	@echo ""
	@echo "Management:"
	@echo "  make ps             - List running containers"
	@echo "  make stats          - Show container resource usage"
	@echo "  make shell-server   - Enter server container shell"
	@echo "  make shell-client   - Enter client container shell"
	@echo "  make cli-list       - List connected clients"
	@echo "  make cli-files CLIENT_ID=<id>  - List files on client"
	@echo "  make cli-download CLIENT_ID=<id> FILENAME=<file>  - Download file"
	@echo ""
	@echo "Scaling:"
	@echo "  make scale-clients N=5  - Scale to N clients"
	@echo ""
	@echo "Production:"
	@echo "  make prod-build     - Build production images"
	@echo "  make prod-up        - Start production environment"
	@echo "  make prod-down      - Stop production environment"
	@echo "  make prod-logs      - View production logs"
	@echo ""
	@echo "Cleanup:"
	@echo "  make clean          - Remove containers and volumes"
	@echo "  make clean-all      - Remove everything including images"

# Development commands
build:
	$(DOCKER_COMPOSE) build

up:
	$(DOCKER_COMPOSE) up -d
	@echo "Services started. Use 'make logs' to view logs"

down:
	$(DOCKER_COMPOSE) down

restart:
	$(DOCKER_COMPOSE) restart

logs:
	$(DOCKER_COMPOSE) logs -f

logs-server:
	$(DOCKER_COMPOSE) logs -f server

logs-client:
	$(DOCKER_COMPOSE) logs -f client-1 client-2

# Management commands
ps:
	$(DOCKER_COMPOSE) ps

stats:
	docker stats

shell-server:
	$(DOCKER_COMPOSE) exec server sh

shell-client:
	$(DOCKER_COMPOSE) exec client-1 sh

cli-list:
	$(DOCKER_COMPOSE) exec server node cli.js clients

cli-files:
	@if [ -z "$(CLIENT_ID)" ]; then \
		echo "Error: CLIENT_ID not specified"; \
		echo "Usage: make cli-files CLIENT_ID=restaurant-001"; \
		exit 1; \
	fi
	$(DOCKER_COMPOSE) exec server node cli.js files $(CLIENT_ID)

cli-download:
	@if [ -z "$(CLIENT_ID)" ]; then \
		echo "Error: CLIENT_ID not specified"; \
		echo "Usage: make cli-download CLIENT_ID=restaurant-001 FILENAME=data.bin"; \
		exit 1; \
	fi
	@if [ -z "$(FILENAME)" ]; then \
		echo "Error: FILENAME not specified"; \
		echo "Usage: make cli-download CLIENT_ID=restaurant-001 FILENAME=data.bin"; \
		exit 1; \
	fi
	$(DOCKER_COMPOSE) exec server node cli.js download $(CLIENT_ID) $(FILENAME)

# Scaling
scale-clients:
	@if [ -z "$(N)" ]; then \
		echo "Error: N not specified"; \
		echo "Usage: make scale-clients N=5"; \
		exit 1; \
	fi
	$(DOCKER_COMPOSE) up -d --scale client-1=$(N)

# Production commands
prod-build:
	$(DOCKER_COMPOSE) -f docker-compose.prod.yml build

prod-up:
	$(DOCKER_COMPOSE) -f docker-compose.prod.yml up -d
	@echo "Production services started"

prod-down:
	$(DOCKER_COMPOSE) -f docker-compose.prod.yml down

prod-logs:
	$(DOCKER_COMPOSE) -f docker-compose.prod.yml logs -f

prod-restart:
	$(DOCKER_COMPOSE) -f docker-compose.prod.yml restart

# Cleanup commands
clean:
	$(DOCKER_COMPOSE) down -v
	@echo "Containers and volumes removed"

clean-all: clean
	$(DOCKER_COMPOSE) down --rmi all
	@echo "Containers, volumes, and images removed"

# Health check
health:
	@echo "Checking server health..."
	@curl -s http://localhost:3000/health | jq '.' || echo "Server not responding"

# View downloads
downloads:
	@echo "Downloaded files:"
	@ls -lh server/downloads/ 2>/dev/null || echo "No downloads directory found"

# Initialize environment
init:
	@echo "Initializing environment..."
	@cp -n .env.docker.example .env 2>/dev/null || echo ".env already exists"
	@cp -n server/.env.example server/.env 2>/dev/null || echo "server/.env already exists"
	@cp -n client/.env.example client/.env 2>/dev/null || echo "client/.env already exists"
	@mkdir -p server/downloads
	@echo "Environment initialized. Please edit .env files before starting."

# Check Docker Compose version
check:
	@echo "Checking Docker Compose..."
	@$(DOCKER_COMPOSE) version || (echo "Docker Compose not found. Please install Docker Desktop or Docker Compose V2" && exit 1)