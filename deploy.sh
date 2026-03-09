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
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration - UPDATE THESE PATHS
PROJECT_DIR="$HOME/exotic-pos"  # Default to home directory
BACKEND_DIR="$PROJECT_DIR/backend"
FRONTEND_DIR="$PROJECT_DIR/frontend"
PM2_APP_NAME="exotic-backend"

# Function to print colored messages
print_step() {
    echo -e "${BLUE}==>${NC} ${YELLOW}$1${NC}"
}

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

# Check if project directory exists
if [ ! -d "$PROJECT_DIR" ]; then
    print_error "Project directory not found: $PROJECT_DIR"
    echo "Please update PROJECT_DIR in the script"
    exit 1
fi

# Step 1: Code Sync
print_step "Step 1: Syncing code from repository..."
cd $PROJECT_DIR

# Check for uncommitted changes
if [[ -n $(git status -s) ]]; then
    echo -e "${YELLOW}Warning: You have uncommitted changes${NC}"
    git status -s
    read -p "Continue anyway? (y/n) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

git fetch origin
git pull origin main
print_success "Code synced successfully"

# Step 2: Backend Update
print_step "Step 2: Updating backend..."
cd $BACKEND_DIR

# Check if package.json exists
if [ ! -f "package.json" ]; then
    print_error "package.json not found in backend directory"
    exit 1
fi

# Install dependencies
echo "Installing backend dependencies..."
npm install --production

# Check if PM2 is installed
if ! command -v pm2 &> /dev/null; then
    print_error "PM2 is not installed. Installing globally..."
    npm install -g pm2
fi

# Check if PM2 process exists
if pm2 list | grep -q $PM2_APP_NAME; then
    echo "Restarting backend with PM2..."
    pm2 restart $PM2_APP_NAME
else
    echo "Starting backend with PM2 for the first time..."
    pm2 start server.js --name $PM2_APP_NAME
    pm2 save
    pm2 startup
fi

print_success "Backend updated and restarted"

# Step 3: Frontend Build
print_step "Step 3: Building frontend..."
cd $FRONTEND_DIR

# Check if package.json exists
if [ ! -f "package.json" ]; then
    print_error "package.json not found in frontend directory"
    exit 1
fi

# Install dependencies
echo "Installing frontend dependencies..."
npm install

# Build production bundle
echo "Creating production build..."
npm run build

# Check if build was successful
if [ ! -d "dist" ]; then
    print_error "Build failed - dist directory not created"
    exit 1
fi

print_success "Frontend built successfully"

# Step 4: Verification
print_step "Step 4: Verifying deployment..."

# Wait for backend to start
echo "Waiting for backend to start..."
sleep 5

# Check PM2 status
echo ""
echo "PM2 Process Status:"
pm2 status

# Check if backend is responding
echo ""
echo "Testing backend API..."
if curl -s -f http://localhost:5000/api/products > /dev/null 2>&1; then
    print_success "Backend API is responding"
else
    print_error "Backend API is not responding"
    echo "Showing recent logs:"
    pm2 logs $PM2_APP_NAME --lines 20 --nostream
    exit 1
fi

# Check MongoDB connection
echo ""
echo "Checking MongoDB connection..."
if pm2 logs $PM2_APP_NAME --lines 50 --nostream | grep -q "MongoDB.*Connected"; then
    print_success "MongoDB connected successfully"
else
    echo -e "${YELLOW}Warning: Could not verify MongoDB connection${NC}"
fi

# Show recent logs
echo ""
echo "Recent backend logs:"
echo "-------------------"
pm2 logs $PM2_APP_NAME --lines 15 --nostream

echo ""
echo -e "${GREEN}=================================="
echo "✅ Deployment completed successfully!"
echo "==================================${NC}"
echo ""
echo -e "${BLUE}Next steps:${NC}"
echo "1. Test admin login and verify 'Direct Delete' button (red, filled)"
echo "2. Test staff login and verify 'Request Delete' button (amber, outlined)"
echo "3. Check deletion request workflow and approval process"
echo "4. Verify stock reversal happens on deletion approval"
echo "5. Test stock update request system"
echo ""
echo -e "${BLUE}Useful commands:${NC}"
echo "  pm2 logs $PM2_APP_NAME       - View real-time logs"
echo "  pm2 restart $PM2_APP_NAME    - Restart backend"
echo "  pm2 stop $PM2_APP_NAME       - Stop backend"
echo "  pm2 monit                    - Monitor all processes"
echo "  pm2 save                     - Save current process list"
echo ""
echo -e "${BLUE}Application URLs:${NC}"
echo "  Backend API: http://localhost:5000"
echo "  Frontend: Check your web server configuration"
echo ""
