# Exotic POS - Production Deployment Guide (GCP VM)

## Prerequisites

- SSH access to GCP VM instance
- Git repository configured
- PM2 installed globally (`npm install -g pm2`)
- Node.js and npm installed

## Manual Deployment Steps

### Step 1: SSH Access & Code Sync

```bash
# Connect to GCP VM via SSH (from GCP Console or local terminal)
gcloud compute ssh YOUR_VM_INSTANCE_NAME --zone=YOUR_ZONE

# Navigate to project directory
cd /path/to/exotic-pos

# Pull latest changes
git pull origin main
```

### Step 2: Backend Update

```bash
# Navigate to backend directory
cd backend

# Install new dependencies
npm install

# Restart backend with PM2
pm2 restart exotic-backend

# Or if not using PM2, restart manually:
# pkill -f "node server.js"
# nohup node server.js > backend.log 2>&1 &

# Check PM2 status
pm2 status

# View logs to verify no errors
pm2 logs exotic-backend --lines 50
```

### Step 3: Frontend Build & Deploy

```bash
# Navigate to frontend directory
cd ../frontend

# Install dependencies
npm install

# Create production build
npm run build

# If serving via separate web server (nginx/apache), copy build files
# sudo cp -r dist/* /var/www/html/exotic-pos/

# If backend serves static files, ensure server.js points to dist folder
```

### Step 4: Verify Deployment

```bash
# Check backend is running
pm2 status

# Check backend logs for errors
pm2 logs exotic-backend --lines 100

# Test API endpoint
curl http://localhost:5000/api/products

# Check MongoDB connection
pm2 logs exotic-backend | grep "MongoDB"
```

### Step 5: Post-Deployment Checks

**Admin User:**

- ✅ "Direct Delete" button (red, filled) in Transaction History
- ✅ "Recycle Bin" button visible
- ✅ Pending deletion requests panel appears when requests exist
- ✅ "End Batch" button visible in Dashboard

**Staff User:**

- ✅ "Request Delete" button (amber, outlined) in Transaction History
- ✅ "Pending" badge shows on transactions with active requests
- ✅ "End Batch" button hidden in Dashboard
- ✅ Stock request system working

---

## Automated Deployment Script

Save this as `deploy.sh` in your project root:

```bash
#!/bin/bash

# Exotic POS - Automated Deployment Script for GCP VM
# Usage: ./deploy.sh

set -e  # Exit on any error

echo "🚀 Starting Exotic POS Deployment..."
echo "=================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
PROJECT_DIR="/path/to/exotic-pos"  # UPDATE THIS PATH
BACKEND_DIR="$PROJECT_DIR/backend"
FRONTEND_DIR="$PROJECT_DIR/frontend"
PM2_APP_NAME="exotic-backend"

# Step 1: Code Sync
echo -e "${YELLOW}Step 1: Syncing code from repository...${NC}"
cd $PROJECT_DIR
git fetch origin
git pull origin main
echo -e "${GREEN}✅ Code synced successfully${NC}"

# Step 2: Backend Update
echo -e "${YELLOW}Step 2: Updating backend...${NC}"
cd $BACKEND_DIR

# Install dependencies
echo "Installing backend dependencies..."
npm install

# Check if PM2 process exists
if pm2 list | grep -q $PM2_APP_NAME; then
    echo "Restarting backend with PM2..."
    pm2 restart $PM2_APP_NAME
else
    echo "Starting backend with PM2 for the first time..."
    pm2 start server.js --name $PM2_APP_NAME
    pm2 save
fi

echo -e "${GREEN}✅ Backend updated and restarted${NC}"

# Step 3: Frontend Build
echo -e "${YELLOW}Step 3: Building frontend...${NC}"
cd $FRONTEND_DIR

# Install dependencies
echo "Installing frontend dependencies..."
npm install

# Build production bundle
echo "Creating production build..."
npm run build

echo -e "${GREEN}✅ Frontend built successfully${NC}"

# Step 4: Verification
echo -e "${YELLOW}Step 4: Verifying deployment...${NC}"

# Wait for backend to start
sleep 3

# Check PM2 status
echo "PM2 Process Status:"
pm2 status

# Check if backend is responding
echo "Testing backend API..."
if curl -s http://localhost:5000/api/products > /dev/null; then
    echo -e "${GREEN}✅ Backend API is responding${NC}"
else
    echo -e "${RED}❌ Backend API is not responding${NC}"
    pm2 logs $PM2_APP_NAME --lines 20
    exit 1
fi

# Show recent logs
echo -e "${YELLOW}Recent backend logs:${NC}"
pm2 logs $PM2_APP_NAME --lines 10 --nostream

echo ""
echo -e "${GREEN}=================================="
echo "✅ Deployment completed successfully!"
echo "==================================${NC}"
echo ""
echo "Next steps:"
echo "1. Test admin login and verify 'Direct Delete' button"
echo "2. Test staff login and verify 'Request Delete' button"
echo "3. Check deletion request workflow"
echo "4. Verify stock reversal on approval"
echo ""
echo "Useful commands:"
echo "  pm2 logs $PM2_APP_NAME       - View logs"
echo "  pm2 restart $PM2_APP_NAME    - Restart backend"
echo "  pm2 monit                    - Monitor processes"
echo ""
```
