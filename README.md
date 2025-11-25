# Telegram Uniswap Community App

A Telegram-integrated community platform with social scoring and Uniswap v4 integration.

## Quick Start

### One-Command Setup & Run

```bash
make quick-start
```

This will:
1. Install all dependencies
2. Set up the database
3. Start both backend and frontend servers

### Manual Setup

```bash
# Install dependencies
make install

# Set up database
make db-setup

# Start development servers
make dev
```

## Available Commands

Run `make help` to see all available commands:

```bash
make help
```

### Common Commands

- `make dev` - Start both backend and frontend
- `make test` - Run all tests
- `make build` - Build for production
- `make db-studio` - Open database GUI
- `make clean` - Clean all build artifacts

## Environment Setup

The Makefile will create a template `.env` file. Update it with your values:

```bash
# packages/backend/.env
TELEGRAM_BOT_TOKEN=your_bot_token_here  # Get from @BotFather
DATABASE_URL="file:./dev.db"
PRIVATE_KEY=0x...  # Optional, for swap signatures
```

## Project Structure

```
telegram-uniswap-community/
├── Makefile                 # Build automation
├── packages/
│   ├── backend/            # Express + Prisma + Telegraf
│   └── frontend/           # React + Vite + Wagmi
```

## Documentation

- [Running Locally Guide](./docs/RUNNING_LOCALLY.md)
- [Architecture Overview](./docs/architecture.md)
- [API Documentation](./packages/backend/README.md)

## Tech Stack

**Backend:**
- Express.js
- Prisma (SQLite)
- Telegraf (Telegram Bot)
- Socket.io

**Frontend:**
- React 19
- Vite
- Wagmi (Ethereum)
- TailwindCSS

## Development

```bash
# Start development
make dev

# Run tests
make test

# View database
make db-studio

# Reset database
make db-reset
```

## License

MIT
