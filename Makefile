.PHONY: help install setup dev dev-backend dev-frontend test test-backend test-frontend build clean db-setup db-reset db-studio check-env

# Default target
.DEFAULT_GOAL := help

# Colors for output
CYAN := \033[0;36m
GREEN := \033[0;32m
YELLOW := \033[0;33m
RED := \033[0;31m
NC := \033[0m # No Color

help: ## Show this help message
	@echo "$(CYAN)Telegram Uniswap Community - Available Commands$(NC)"
	@echo ""
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  $(GREEN)%-20s$(NC) %s\n", $$1, $$2}'
	@echo ""

# Installation & Setup
install: ## Install all dependencies (backend + frontend)
	@echo "$(CYAN)Installing dependencies...$(NC)"
	@cd packages/backend && npm install
	@cd packages/frontend && npm install
	@echo "$(GREEN)✓ Dependencies installed$(NC)"

check-env: ## Check if required environment variables are set
	@echo "$(CYAN)Checking environment variables...$(NC)"
	@if [ ! -f packages/backend/.env ]; then \
		echo "$(RED)✗ Backend .env file not found$(NC)"; \
		echo "$(YELLOW)Creating .env template...$(NC)"; \
		echo "TELEGRAM_BOT_TOKEN=your_bot_token_here" > packages/backend/.env; \
		echo "DATABASE_URL=\"file:./dev.db\"" >> packages/backend/.env; \
		echo "PRIVATE_KEY=0x0000000000000000000000000000000000000000000000000000000000000000" >> packages/backend/.env; \
		echo "$(YELLOW)⚠ Please update packages/backend/.env with your actual values$(NC)"; \
		exit 1; \
	fi
	@if ! grep -q "TELEGRAM_BOT_TOKEN=.*[^_]" packages/backend/.env; then \
		echo "$(RED)✗ TELEGRAM_BOT_TOKEN not set in .env$(NC)"; \
		echo "$(YELLOW)Get your token from @BotFather on Telegram$(NC)"; \
		exit 1; \
	fi
	@echo "$(GREEN)✓ Environment variables configured$(NC)"

db-setup: check-env ## Set up the database (generate Prisma client + run migrations)
	@echo "$(CYAN)Setting up database...$(NC)"
	@cd packages/backend && npx prisma generate
	@cd packages/backend && npx prisma migrate dev --name init
	@echo "$(GREEN)✓ Database ready$(NC)"

setup: install db-setup ## Complete setup (install + database)
	@echo ""
	@echo "$(GREEN)✓ Setup complete!$(NC)"
	@echo "$(CYAN)Next steps:$(NC)"
	@echo "  1. Update $(YELLOW)packages/backend/.env$(NC) with your Telegram bot token"
	@echo "  2. Run $(GREEN)make dev$(NC) to start the application"
	@echo ""

# Development
dev: check-env ## Start both backend and frontend in parallel
	@echo "$(CYAN)Starting development servers...$(NC)"
	@echo "$(YELLOW)Backend: http://localhost:3000$(NC)"
	@echo "$(YELLOW)Frontend: http://localhost:5173$(NC)"
	@echo ""
	@trap 'kill 0' EXIT; \
	(cd packages/backend && npm run dev) & \
	(cd packages/frontend && npm run dev) & \
	wait

dev-backend: check-env ## Start only the backend
	@echo "$(CYAN)Starting backend...$(NC)"
	@cd packages/backend && npm run dev

dev-frontend: ## Start only the frontend
	@echo "$(CYAN)Starting frontend...$(NC)"
	@cd packages/frontend && npm run dev

# Testing
test: ## Run all tests (backend + frontend)
	@echo "$(CYAN)Running all tests...$(NC)"
	@$(MAKE) test-backend
	@$(MAKE) test-frontend
	@echo "$(GREEN)✓ All tests passed$(NC)"

test-backend: ## Run backend tests
	@echo "$(CYAN)Running backend tests...$(NC)"
	@cd packages/backend && npm test

test-frontend: ## Run frontend tests
	@echo "$(CYAN)Running frontend tests...$(NC)"
	@cd packages/frontend && npm test

test-coverage: ## Run tests with coverage report
	@echo "$(CYAN)Running tests with coverage...$(NC)"
	@cd packages/backend && npm test -- --coverage
	@echo "$(GREEN)✓ Coverage report generated$(NC)"

# Build
build: ## Build both backend and frontend for production
	@echo "$(CYAN)Building for production...$(NC)"
	@cd packages/frontend && npm run build
	@echo "$(GREEN)✓ Build complete$(NC)"

# Database Management
db-reset: ## Reset the database (WARNING: deletes all data)
	@echo "$(RED)⚠ This will delete all data!$(NC)"
	@read -p "Are you sure? [y/N] " -n 1 -r; \
	echo; \
	if [[ $$REPLY =~ ^[Yy]$$ ]]; then \
		cd packages/backend && npx prisma migrate reset --force; \
		echo "$(GREEN)✓ Database reset$(NC)"; \
	else \
		echo "$(YELLOW)Cancelled$(NC)"; \
	fi

db-studio: ## Open Prisma Studio (database GUI)
	@echo "$(CYAN)Opening Prisma Studio...$(NC)"
	@cd packages/backend && npx prisma studio

db-migrate: ## Create a new database migration
	@read -p "Migration name: " name; \
	cd packages/backend && npx prisma migrate dev --name $$name

# Cleanup
clean: ## Clean all dependencies and build artifacts
	@echo "$(CYAN)Cleaning...$(NC)"
	@rm -rf packages/backend/node_modules
	@rm -rf packages/frontend/node_modules
	@rm -rf packages/frontend/dist
	@rm -rf packages/backend/dev.db
	@rm -rf packages/backend/test.db
	@echo "$(GREEN)✓ Cleaned$(NC)"

clean-db: ## Remove database files only
	@echo "$(CYAN)Removing database files...$(NC)"
	@rm -rf packages/backend/dev.db
	@rm -rf packages/backend/test.db
	@echo "$(GREEN)✓ Database files removed$(NC)"

# Utilities
lint: ## Run linters
	@echo "$(CYAN)Running linters...$(NC)"
	@cd packages/frontend && npm run lint

format: ## Format code (if formatter is configured)
	@echo "$(CYAN)Formatting code...$(NC)"
	@echo "$(YELLOW)No formatter configured yet$(NC)"

logs: ## Show application logs (requires running dev servers)
	@echo "$(CYAN)Showing logs...$(NC)"
	@echo "$(YELLOW)Run 'make dev' to see live logs$(NC)"

kill-port: ## Kill any process using port 3000
	@echo "$(CYAN)Killing processes on port 3000...$(NC)"
	@lsof -ti:3000 | xargs kill -9 2>/dev/null || echo "$(YELLOW)No process found on port 3000$(NC)"
	@echo "$(GREEN)✓ Port 3000 is now free$(NC)"

# Quick commands
quick-start: setup dev ## Complete setup and start (one command to rule them all!)

restart: kill-port ## Restart development servers
	@echo "$(CYAN)Restarting...$(NC)"
	@sleep 1
	@$(MAKE) dev

# Information
info: ## Show project information
	@echo "$(CYAN)Project Information$(NC)"
	@echo ""
	@echo "$(GREEN)Backend:$(NC)"
	@cd packages/backend && node -v | sed 's/^/  Node: /'
	@cd packages/backend && npm -v | sed 's/^/  npm: /'
	@echo ""
	@echo "$(GREEN)Frontend:$(NC)"
	@cd packages/frontend && node -v | sed 's/^/  Node: /'
	@cd packages/frontend && npm -v | sed 's/^/  npm: /'
	@echo ""
	@echo "$(GREEN)Database:$(NC)"
	@if [ -f packages/backend/dev.db ]; then \
		echo "  Status: $(GREEN)Initialized$(NC)"; \
	else \
		echo "  Status: $(RED)Not initialized$(NC)"; \
	fi
	@echo ""
