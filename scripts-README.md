# Deployment Scripts Guide

This directory contains automated scripts for deploying and managing the Exotic POS application on GCP VM.

## Available Scripts

### 1. deploy.sh

**Purpose**: Automated deployment with verification

**Usage**:

```bash
./deploy.sh
```

**What it does**:

- Pulls latest code from Git
- Installs backend dependencies
- Restarts backend with PM2
- Builds frontend production bundle
- Verifies deployment success
- Shows recent logs

**Requirements**:

- Git repository configured
- PM2 installed globally
- Node.js and npm installed

**Configuration**:
Edit these variables at the top of the script:

```bash
PROJECT_DIR="$HOME/exotic-pos"
BACKEND_DIR="$PROJECT_DIR/backend"
FRONTEND_DIR="$PROJECT_DIR/frontend"
PM2_APP_NAME="exotic-backend"
```

---

### 2. health-check.sh

**Purpose**: System health verification

**Usage**:

```bash
./health-check.sh
```

**What it checks**:

- PM2 process status
- Backend API endpoints
- MongoDB connection
- Memory usage
- CPU usage
- Process uptime
- Recent errors

**Output**:

- ✅ Green checkmarks for passing checks
- ❌ Red X for failing checks
- ⚠️ Yellow warnings for issues

---

### 3. rollback.sh

**Purpose**: Rollback to previous version

**Usage**:

```bash
# Rollback to previous commit
./rollback.sh

# Rollback to specific commit
./rollback.sh abc1234
```

**What it does**:

- Shows current and target commits
- Asks for confirmation
- Resets code to target commit
- Reinstalls dependencies
- Restarts backend
- Rebuilds frontend
- Verifies rollback success

**Safety**:

- Requires confirmation before proceeding
- Shows commit details before rollback
- Verifies backend is responding after rollback

---

### 4. ecosystem.config.js

**Purpose**: PM2 process configuration

**Usage**:

```bash
pm2 start ecosystem.config.js
```

**Configuration**:

```javascript
{
  name: 'exotic-backend',
  script: './backend/server.js',
  instances: 1,
  autorestart: true,
  max_memory_restart: '500M',
  env: {
    NODE_ENV: 'production',
    PORT: 5000
  }
}
```

**Features**:

- Auto-restart on crash
- Memory limit monitoring
- Log file management
- Environment variables

---

## First-Time Setup

### 1. Make Scripts Executable

```bash
chmod +x deploy.sh health-check.sh rollback.sh
```

### 2. Update Configuration

Edit each script and update the paths:

```bash
PROJECT_DIR="/path/to/your/exotic-pos"
```

### 3. Install PM2 (if not installed)

```bash
npm install -g pm2
```

### 4. Setup PM2 Startup

```bash
pm2 startup
# Run the command it outputs
```

### 5. Initial Deployment

```bash
./deploy.sh
```

---

## Common Workflows

### Regular Deployment

```bash
# 1. Pull latest code and deploy
./deploy.sh

# 2. Verify deployment
./health-check.sh

# 3. Monitor logs
pm2 logs exotic-backend
```

### Emergency Rollback

```bash
# 1. Rollback to previous version
./rollback.sh

# 2. Verify system
./health-check.sh

# 3. Check logs
pm2 logs exotic-backend --lines 50
```

### Troubleshooting

```bash
# 1. Check system health
./health-check.sh

# 2. View logs
pm2 logs exotic-backend --lines 100

# 3. Restart if needed
pm2 restart exotic-backend

# 4. Verify again
./health-check.sh
```

---

## Script Customization

### Adding Custom Checks to health-check.sh

```bash
# Add after existing checks
echo ""
echo -e "${BLUE}8. Custom Check:${NC}"
if your_custom_check; then
    echo -e "${GREEN}✅ Custom check passed${NC}"
else
    echo -e "${RED}❌ Custom check failed${NC}"
fi
```

### Adding Pre-Deployment Steps to deploy.sh

```bash
# Add before Step 1
echo -e "${YELLOW}Pre-deployment checks...${NC}"
# Your custom checks here
```

### Adding Post-Rollback Steps to rollback.sh

```bash
# Add after verification
echo -e "${YELLOW}Running post-rollback tasks...${NC}"
# Your custom tasks here
```

---

## Troubleshooting Scripts

### Script Won't Execute

```bash
# Check permissions
ls -la *.sh

# Make executable
chmod +x deploy.sh health-check.sh rollback.sh

# Check for Windows line endings
dos2unix deploy.sh health-check.sh rollback.sh
```

### PM2 Commands Not Found

```bash
# Install PM2 globally
npm install -g pm2

# Verify installation
which pm2
pm2 --version
```

### Git Commands Failing

```bash
# Check Git configuration
git config --list

# Verify remote
git remote -v

# Check branch
git branch
```

### Path Issues

```bash
# Verify paths in scripts
echo $PROJECT_DIR
ls -la $PROJECT_DIR

# Update paths in scripts
nano deploy.sh
# Update PROJECT_DIR variable
```

---

## Best Practices

### Before Deployment

1. Test locally first
2. Commit all changes
3. Review what's being deployed
4. Backup current state
5. Notify team

### During Deployment

1. Monitor logs in real-time
2. Watch for errors
3. Verify each step
4. Don't interrupt the process

### After Deployment

1. Run health check
2. Test critical features
3. Monitor for 1 hour
4. Document any issues
5. Update deployment log

---

## Monitoring & Alerts

### Setup Monitoring

```bash
# Add to crontab for hourly health checks
crontab -e

# Add this line:
0 * * * * /path/to/exotic-pos/health-check.sh >> /path/to/logs/health.log 2>&1
```

### Setup Alerts

```bash
# Create alert script
cat > alert.sh << 'EOF'
#!/bin/bash
if ! curl -s -f http://localhost:5000/api/products > /dev/null; then
    echo "Backend is down!" | mail -s "Alert: Backend Down" admin@example.com
fi
EOF

chmod +x alert.sh

# Add to crontab (every 5 minutes)
*/5 * * * * /path/to/exotic-pos/alert.sh
```

---

## Security Notes

### Environment Variables

- Never commit .env files
- Use secure MongoDB connection strings
- Rotate credentials regularly

### File Permissions

```bash
# Secure .env files
chmod 600 backend/.env frontend/.env

# Secure scripts
chmod 700 deploy.sh health-check.sh rollback.sh
```

### Access Control

- Limit SSH access
- Use SSH keys instead of passwords
- Enable firewall rules
- Keep system updated

---

## Support

For issues with scripts:

1. Check script logs
2. Verify configuration
3. Test commands manually
4. Review documentation
5. Contact system admin

For application issues:

1. Run health check
2. Check PM2 logs
3. Review error messages
4. Test API endpoints
5. Contact developer
