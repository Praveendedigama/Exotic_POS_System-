#!/bin/bash

# Exotic POS - Rollback Script
# Usage: ./rollback.sh [commit-hash]
# If no commit hash provided, rolls back to previous commit

set -e

echo "🔄 Exotic POS Rollback Script"
echo "=============================="

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Configuration
PROJECT_DIR="$HOME/exotic-pos"
BACKEND_DIR="$PROJECT_DIR/backend"
FRONTEND_DIR="$PROJECT_DIR/frontend"
PM2_APP_NAME="exotic-backend"

# Get commit hash to rollback to
if [ -z "$1" ]; then
    echo -e "${YELLOW}No commit hash provided. Rolling back to previous commit...${NC}"
    COMMIT_HASH="HEAD~1"
else
    COMMIT_HASH="$1"
    echo -e "${YELLOW}Rolling back to commit: $COMMIT_HASH${NC}"
fi

# Confirm rollback
echo ""
echo "Current commit:"
cd $PROJECT_DIR
git log -1 --oneline
echo ""
echo "Target commit:"
git log -1 --oneline $COMMIT_HASH
echo ""
read -p "Are you sure you want to rollback? (y/n) " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "Rollback cancelled"
    exit 0
fi

# Perform rollback
echo -e "${YELLOW}Performing rollback...${NC}"
cd $PROJECT_DIR
git reset --hard $COMMIT_HASH

# Reinstall backend dependencies
echo -e "${YELLOW}Reinstalling backend dependencies...${NC}"
cd $BACKEND_DIR
npm install --production

# Restart backend
echo -e "${YELLOW}Restarting backend...${NC}"
pm2 restart $PM2_APP_NAME

# Rebuild frontend
echo -e "${YELLOW}Rebuilding frontend...${NC}"
cd $FRONTEND_DIR
npm install
npm run build

# Verify
sleep 3
if curl -s -f http://localhost:5000/api/products > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Rollback completed successfully${NC}"
    pm2 logs $PM2_APP_NAME --lines 10 --nostream
else
    echo -e "${RED}❌ Rollback completed but backend is not responding${NC}"
    pm2 logs $PM2_APP_NAME --lines 20 --nostream
    exit 1
fi

echo ""
echo "Current commit after rollback:"
cd $PROJECT_DIR
git log -1 --oneline
