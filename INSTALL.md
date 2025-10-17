# 🚀 Quick Installation Guide

This guide will help you get PizzaPenny up and running quickly.

## ⚡ Quick Start (5 minutes)

### 1. Prerequisites Check

```bash
# Check Node.js version (need 18+)
node --version

# Check MySQL
mysql --version

# Check npm
npm --version
```

### 2. Database Setup

```bash
# Login to MySQL
mysql -u root -p

# Run these commands in MySQL:
CREATE DATABASE pizzapenny_db;
CREATE USER 'pizzapenny_user'@'localhost' IDENTIFIED BY 'YourSecurePassword123!';
GRANT ALL PRIVILEGES ON pizzapenny_db.* TO 'pizzapenny_user'@'localhost';
FLUSH PRIVILEGES;
exit;

# Import the schema
mysql -u pizzapenny_user -p pizzapenny_db < database/schema.sql
```

### 3. Backend Setup

```bash
cd backend

# Install dependencies
npm install

# Create .env file
cp .env.example .env

# Edit .env - IMPORTANT: Configure all values!
nano .env
```

**Minimum required configuration in `.env`:**

```env
DB_PASSWORD=YourSecurePassword123!
JWT_SECRET=your_random_32_character_secret_key_here
TELEGRAM_BOT_TOKEN=your_bot_token_from_botfather
TON_API_KEY=your_ton_api_key
```

```bash
# Build and start
npm run build
npm start
```

### 4. Frontend Setup

```bash
cd ../frontend

# Install dependencies
npm install

# Create .env file
cp .env.example .env

# Edit .env
nano .env
```

**Minimum required configuration in `.env`:**

```env
VITE_API_URL=http://localhost:5000
VITE_TELEGRAM_BOT_USERNAME=your_bot_username
```

```bash
# For development
npm run dev

# For production
npm run build
# Then serve the 'dist' folder with nginx or any static server
```

### 5. Get Your API Keys

#### Telegram Bot Token
1. Message [@BotFather](https://t.me/botfather) on Telegram
2. Send `/newbot` and follow instructions
3. Copy the bot token

#### TON API Key
1. Go to [TON Center](https://toncenter.com)
2. Get your API key

### 6. Verify Installation

```bash
# Check backend is running
curl http://localhost:5000/api/health

# Check frontend (if running dev server)
# Open browser: http://localhost:5173
```

## 🔐 Security Checklist

- [ ] Changed all default passwords
- [ ] Generated strong JWT_SECRET (min 32 chars)
- [ ] Configured firewall (only allow necessary ports)
- [ ] Set up HTTPS with SSL certificate
- [ ] Never committed `.env` files to git
- [ ] Configured CORS to your domain only

## 🚨 Troubleshooting

### Backend won't start
- Check MySQL is running: `systemctl status mysql`
- Verify database credentials in `.env`
- Check port 5000 is not in use: `lsof -i :5000`

### Frontend can't connect to backend
- Verify CORS settings in backend
- Check `VITE_API_URL` in frontend `.env`
- Ensure backend is running

### Database connection errors
- Test MySQL connection: `mysql -u pizzapenny_user -p`
- Verify database exists: `SHOW DATABASES;`
- Check user permissions

## 📚 Next Steps

1. Read the full [README.md](README.md) for detailed documentation
2. Configure PM2 for production deployment
3. Set up nginx reverse proxy
4. Configure your Telegram Bot menu
5. Test all features

## 🆘 Need Help?

- Check the main [README.md](README.md)
- Search [GitHub Issues](https://github.com/yourusername/pizzapenny/issues)
- Join our Telegram community

---

**Installation complete! 🎉** You can now access your PizzaPenny app!
