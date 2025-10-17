# 🍕 PizzaPenny - Telegram Mini App

A comprehensive Telegram Mini App featuring token economy, gaming, staking, farming, and social features built with React and Node.js.

## 📋 Features

- 🎮 **Gaming System** - Interactive Pizza Runner game with rewards
- 💰 **Token Economy** - Complete token management and transactions
- 🌾 **Farming System** - Passive income through token farming
- 💎 **Staking** - Stake tokens for rewards with multiple APY tiers
- 👥 **Referral System** - Earn rewards by inviting friends
- 🏆 **Achievements** - Unlock achievements and track progress
- 📊 **Leaderboard** - Compete with other players
- 🎯 **Tasks System** - Complete tasks for token rewards
- 🔗 **Blockchain Integration** - TON blockchain wallet integration
- ⭐ **Telegram Stars** - In-app purchases with Telegram Stars
- 🎁 **Premium Benefits** - Enhanced rewards and multipliers
- 📱 **Responsive Design** - Mobile-first, optimized for Telegram

## 🏗️ Project Structure

```
pizzapenny/
├── backend/           # Node.js/Express backend
│   ├── src/          # TypeScript source files
│   ├── dist/         # Compiled JavaScript (generated)
│   └── .env.example  # Environment variables template
├── frontend/          # React frontend
│   ├── src/          # React source files
│   ├── public/       # Static assets
│   └── .env.example  # Frontend environment template
├── database/          # SQL schema and migrations
│   └── schema.sql    # Database structure
└── ecosystem.config.js # PM2 configuration
```

## 🚀 Installation

### Prerequisites

- Node.js 18+ and npm
- MySQL 8.0+
- Redis (optional, for caching)
- Telegram Bot Token (from [@BotFather](https://t.me/botfather))
- TON API Key (from [TON Center](https://toncenter.com))

### 1. Clone the Repository

```bash
git clone https://github.com/yourusername/pizzapenny.git
cd pizzapenny
```

### 2. Database Setup

Create the database and import the schema:

```bash
# Login to MySQL
mysql -u root -p

# Create database
CREATE DATABASE pizzapenny_db;

# Create user (optional but recommended)
CREATE USER 'pizzapenny_user'@'localhost' IDENTIFIED BY 'your_secure_password';
GRANT ALL PRIVILEGES ON pizzapenny_db.* TO 'pizzapenny_user'@'localhost';
FLUSH PRIVILEGES;

# Exit MySQL
exit;

# Import schema
mysql -u root -p pizzapenny_db < database/schema.sql
```

### 3. Backend Setup

```bash
cd backend

# Install dependencies
npm install

# Copy environment template
cp .env.example .env

# Edit .env with your configuration
nano .env
```

#### Required Backend Environment Variables

Edit `backend/.env` and configure:

```env
# Database
DB_HOST=127.0.0.1
DB_USER=pizzapenny_user
DB_PASSWORD=your_secure_password
DB_NAME=pizzapenny_db
DB_PORT=3306

# JWT Secret (generate a strong random string - minimum 32 characters)
JWT_SECRET=your_ultra_secret_jwt_key_minimum_32_characters

# Server
PORT=5000
NODE_ENV=production

# Telegram Bot
TELEGRAM_BOT_TOKEN=your_bot_token_from_botfather
TELEGRAM_CHAT_ID=your_chat_id
BOT_USERNAME=your_bot_username
WEBHOOK_URL=https://api.yourdomain.com

# TON Blockchain
TON_API_KEY=your_ton_api_key
RECIPIENT_ADDRESS=your_ton_wallet_address
PREMIUM_WALLET_ADDRESS=your_premium_wallet_address

# Frontend URL (for CORS)
FRONTEND_URL=https://yourdomain.com
```

#### Build and Start Backend

```bash
# Build TypeScript
npm run build

# Start server
npm start

# Or for development with auto-reload
npm run dev
```

### 4. Frontend Setup

```bash
cd ../frontend

# Install dependencies
npm install

# Copy environment template
cp .env.example .env

# Edit .env with your configuration
nano .env
```

#### Required Frontend Environment Variables

```env
NODE_ENV=production
VITE_API_URL=https://api.yourdomain.com
VITE_TELEGRAM_BOT_URL=https://t.me/your_bot_username
VITE_TELEGRAM_BOT_USERNAME=your_bot_username
VITE_TONCENTER_API_KEY=your_ton_api_key
VITE_PREMIUM_WALLET_ADDRESS=your_premium_wallet_address
VITE_TELEGRAM_ONLY=false
VITE_REDIRECT_DELAY=3000
```

#### Build Frontend

```bash
# Build for production
npm run build

# The built files will be in the 'dist' folder
# Serve them with any static file server

# Or for development
npm run dev
```

### 5. Telegram Bot Setup

1. Create a bot with [@BotFather](https://t.me/botfather)
2. Get your bot token
3. Set up the Web App and configure menu button

### 6. Production Deployment with PM2

```bash
# Install PM2 globally
npm install -g pm2

# Start the application
pm2 start ecosystem.config.js

# Save configuration
pm2 save

# Set PM2 to start on boot
pm2 startup
```

## 🔒 Security

- ⚠️ **Never commit `.env` files** - They contain sensitive credentials
- 🔑 Use strong JWT secrets (minimum 32 random characters)
- 🔐 Enable HTTPS with SSL certificates
- 🛡️ Configure strong database passwords
- 🚦 Rate limiting is pre-configured
- ✅ Input validation included

## 🛠️ Development

### Running Tests

```bash
# Backend tests
cd backend
npm test

# Frontend tests
cd frontend
npm test
```

### Development Mode

```bash
# Backend with hot reload
cd backend
npm run dev

# Frontend with hot reload
cd frontend
npm run dev
```

## 📊 Tech Stack

### Backend
- Node.js + Express + TypeScript
- MySQL 8.0
- Redis (caching)
- Socket.io (WebSocket)
- JWT Authentication
- Winston (logging)

### Frontend
- React 18 + TypeScript
- Vite
- TailwindCSS
- Framer Motion
- TON Connect
- Telegram WebApp SDK

## 📝 Key API Endpoints

- `POST /api/auth/login` - Telegram authentication
- `GET /api/user/profile` - Get user profile
- `POST /api/farming/start` - Start farming
- `POST /api/farming/claim` - Claim rewards
- `POST /api/staking/stake` - Create stake
- `GET /api/tasks` - Get tasks
- `POST /api/games/:id/start` - Start game

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

MIT License

## 🆘 Support

- GitHub Issues: [Create an issue](https://github.com/yourusername/pizzapenny/issues)
- Telegram Community: Join for support

---

**Made with ❤️ for the Telegram community**