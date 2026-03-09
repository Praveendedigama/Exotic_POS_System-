# Exotic POS - Command Reference

## Quick Commands

### Deployment

```bash
# Full deployment
./deploy.sh

# Check system health
./health-check.sh

# Rollback to previous version
./rollback.sh

# Rollback to specific commit
./rollback.sh abc1234
```

### PM2 Process Management

```bash
# Start backend
pm2 start ecosystem.config.js

# Restart backend
pm2 restart exotic-backend

# Stop backend
pm2 stop exotic-backend

# Delete process
pm2 delete exotic-backend

# View status
pm2 status

# View logs (real-time)
pm2 logs exotic-backend

# View last 100 lines
pm2 logs exotic-backend --lines 100

# Monitor all processes
pm2 monit

# Save current process list
pm2 save

# Setup PM2 to start on boot
pm2 startup
```

### Git Operations

```bash
# Pull latest changes
git pull origin main

# Check current status
git status

# View commit history
git log --oneline -10

# Reset to specific commit
git reset --hard abc1234

# Discard local changes
git reset --hard HEAD
```

### Backend Operations

```bash
# Navigate to backend
cd backend

# Install dependencies
npm install

# Install production dependencies only
npm install --production

# Start backend (development)
npm start

# Check backend is running
curl http://localhost:5000/api/products

# Test specific endpoints
curl http://localhost:5000/api/stock-requests/count
curl http://localhost:5000/api/deletion-requests/count
```

### Frontend Operations

```bash
# Navigate to frontend
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview

# Clean build
rm -rf dist node_modules
npm install
npm run build
```

### System Monitoring

```bash
# Check disk space
df -h

# Check memory usage
free -h

# Check CPU usage
top

# Check process list
ps aux | grep node

# Check port usage
netstat -tulpn | grep 5000
lsof -i :5000

# Check system logs
journalctl -u pm2-root -n 50
```

### Database Operations

```bash
# Connect to MongoDB (if local)
mongo

# Check MongoDB connection from logs
pm2 logs exotic-backend | grep MongoDB

# Backup database (if using mongodump)
mongodump --uri="mongodb+srv://..." --out=./backup

# Restore database
mongorestore --uri="mongodb+srv://..." ./backup
```

### Troubleshooting Commands

```bash
# Kill process on port 5000
lsof -ti:5000 | xargs kill -9

# Clear PM2 logs
pm2 flush

# Restart PM2 daemon
pm2 kill
pm2 resurrect

# Check Node.js version
node --version

# Check npm version
npm --version

# Check PM2 version
pm2 --version

# Update PM2
npm install -g pm2@latest
pm2 update
```

### File Operations

```bash
# Make scripts executable
chmod +x deploy.sh health-check.sh rollback.sh

# View file contents
cat backend/.env
cat frontend/.env

# Edit files
nano backend/.env
vim backend/server.js

# Find files
find . -name "*.log"
find . -name "package.json"

# Check file sizes
du -sh backend/node_modules
du -sh frontend/dist
```

### Network & Firewall

```bash
# Check if port is open
nc -zv localhost 5000

# Allow port through firewall (if needed)
sudo ufw allow 5000

# Check firewall status
sudo ufw status

# Test external connectivity
curl -I https://your-domain.com
```

### Logs & Debugging

```bash
# View PM2 logs
pm2 logs exotic-backend --lines 100 --nostream

# View error logs only
pm2 logs exotic-backend --err --lines 50

# View output logs only
pm2 logs exotic-backend --out --lines 50

# Follow logs in real-time
tail -f logs/backend-combined.log

# Search logs for errors
pm2 logs exotic-backend --lines 500 | grep -i error

# Search logs for specific text
pm2 logs exotic-backend --lines 500 | grep "MongoDB"
```

### Performance Monitoring

```bash
# PM2 monitoring dashboard
pm2 monit

# Get process info
pm2 info exotic-backend

# Get process metrics
pm2 describe exotic-backend

# Check memory leaks
pm2 logs exotic-backend | grep "memory"
```

### Backup & Restore

```bash
# Backup entire project
tar -czf exotic-pos-backup-$(date +%Y%m%d).tar.gz exotic-pos/

# Backup only important files
tar -czf exotic-pos-config-$(date +%Y%m%d).tar.gz \
  backend/.env \
  frontend/.env \
  ecosystem.config.js

# Extract backup
tar -xzf exotic-pos-backup-20240309.tar.gz

# List backup contents
tar -tzf exotic-pos-backup-20240309.tar.gz
```

### Quick Fixes

#### Backend won't start

```bash
pm2 delete exotic-backend
cd backend
npm install
pm2 start ecosystem.config.js
pm2 save
```

#### High memory usage

```bash
pm2 restart exotic-backend
pm2 logs exotic-backend --lines 50
```

#### MongoDB connection failed

```bash
# Check .env file
cat backend/.env

# Test connection
pm2 logs exotic-backend | grep MongoDB

# Restart backend
pm2 restart exotic-backend
```

#### Port already in use

```bash
# Find process using port
lsof -ti:5000

# Kill process
lsof -ti:5000 | xargs kill -9

# Restart backend
pm2 restart exotic-backend
```

### One-Liner Commands

```bash
# Full deployment in one command
git pull && cd backend && npm install && pm2 restart exotic-backend && cd ../frontend && npm install && npm run build

# Quick restart
pm2 restart exotic-backend && pm2 logs exotic-backend --lines 20

# Check everything
pm2 status && curl -s http://localhost:5000/api/products | head -n 5

# Clean and rebuild frontend
cd frontend && rm -rf dist node_modules && npm install && npm run build && cd ..

# View recent errors
pm2 logs exotic-backend --lines 100 --nostream | grep -i error | tail -n 10
```

### Scheduled Tasks (Cron)

```bash
# Edit crontab
crontab -e

# Example: Health check every hour
0 * * * * /path/to/exotic-pos/health-check.sh >> /path/to/exotic-pos/logs/health-check.log 2>&1

# Example: Backup database daily at 2 AM
0 2 * * * mongodump --uri="mongodb+srv://..." --out=/path/to/backups/$(date +\%Y\%m\%d)

# Example: Restart PM2 daily at 3 AM
0 3 * * * pm2 restart exotic-backend
```

### Environment Setup

```bash
# Install Node.js (if not installed)
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PM2 globally
npm install -g pm2

# Setup PM2 startup script
pm2 startup
# Run the command it outputs

# Install Git (if not installed)
sudo apt-get install git

# Configure Git
git config --global user.name "Your Name"
git config --global user.email "your@email.com"
```

## Emergency Procedures

### Complete System Reset

```bash
# Stop all processes
pm2 stop all

# Pull latest code
git reset --hard HEAD
git pull origin main

# Reinstall everything
cd backend && npm install && cd ../frontend && npm install && npm run build && cd ..

# Restart
pm2 restart all

# Verify
./health-check.sh
```

### Database Issues

```bash
# Check MongoDB connection
pm2 logs exotic-backend | grep MongoDB

# Verify .env file
cat backend/.env | grep MONGO_URI

# Test connection manually
node -e "const mongoose = require('mongoose'); mongoose.connect('YOUR_MONGO_URI').then(() => console.log('Connected')).catch(err => console.error(err));"
```

### Performance Issues

```bash
# Check resource usage
pm2 monit

# Restart with fresh state
pm2 restart exotic-backend

# Clear logs
pm2 flush

# Check for memory leaks
pm2 logs exotic-backend | grep "memory"
```
