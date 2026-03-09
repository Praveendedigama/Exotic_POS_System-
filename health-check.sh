#!/bin/bash

# Exotic POS - Health Check Script
# Usage: ./health-check.sh

echo "🏥 Exotic POS Health Check"
echo "=========================="

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Configuration
PM2_APP_NAME="exotic-backend"
BACKEND_URL="http://localhost:5000"

# Check PM2 status
echo ""
echo -e "${BLUE}1. PM2 Process Status:${NC}"
if command -v pm2 &> /dev/null; then
    if pm2 list | grep -q $PM2_APP_NAME; then
        STATUS=$(pm2 jlist | jq -r ".[] | select(.name==\"$PM2_APP_NAME\") | .pm2_env.status")
        if [ "$STATUS" == "online" ]; then
            echo -e "${GREEN}✅ Backend process is running${NC}"
        else
            echo -e "${RED}❌ Backend process status: $STATUS${NC}"
        fi
    else
        echo -e "${RED}❌ Backend process not found in PM2${NC}"
    fi
else
    echo -e "${RED}❌ PM2 is not installed${NC}"
fi

# Check backend API
echo ""
echo -e "${BLUE}2. Backend API Health:${NC}"
if curl -s -f $BACKEND_URL/api/products > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Backend API is responding${NC}"
    
    # Test specific endpoints
    echo "   Testing endpoints..."
    
    if curl -s -f $BACKEND_URL/api/products > /dev/null 2>&1; then
        echo -e "   ${GREEN}✅ /api/products${NC}"
    else
        echo -e "   ${RED}❌ /api/products${NC}"
    fi
    
    if curl -s -f $BACKEND_URL/api/sales > /dev/null 2>&1; then
        echo -e "   ${GREEN}✅ /api/sales${NC}"
    else
        echo -e "   ${RED}❌ /api/sales${NC}"
    fi
    
    if curl -s -f $BACKEND_URL/api/stock-requests/count > /dev/null 2>&1; then
        echo -e "   ${GREEN}✅ /api/stock-requests/count${NC}"
    else
        echo -e "   ${RED}❌ /api/stock-requests/count${NC}"
    fi
    
    if curl -s -f $BACKEND_URL/api/deletion-requests/count > /dev/null 2>&1; then
        echo -e "   ${GREEN}✅ /api/deletion-requests/count${NC}"
    else
        echo -e "   ${RED}❌ /api/deletion-requests/count${NC}"
    fi
else
    echo -e "${RED}❌ Backend API is not responding${NC}"
fi

# Check MongoDB connection
echo ""
echo -e "${BLUE}3. MongoDB Connection:${NC}"
if pm2 logs $PM2_APP_NAME --lines 100 --nostream 2>/dev/null | grep -q "MongoDB.*Connected"; then
    echo -e "${GREEN}✅ MongoDB is connected${NC}"
else
    echo -e "${YELLOW}⚠️  Could not verify MongoDB connection${NC}"
fi

# Check memory usage
echo ""
echo -e "${BLUE}4. Memory Usage:${NC}"
if command -v pm2 &> /dev/null; then
    MEMORY=$(pm2 jlist | jq -r ".[] | select(.name==\"$PM2_APP_NAME\") | .monit.memory" 2>/dev/null)
    if [ ! -z "$MEMORY" ]; then
        MEMORY_MB=$((MEMORY / 1024 / 1024))
        echo "   Backend: ${MEMORY_MB}MB"
        if [ $MEMORY_MB -gt 400 ]; then
            echo -e "   ${YELLOW}⚠️  High memory usage${NC}"
        else
            echo -e "   ${GREEN}✅ Normal${NC}"
        fi
    fi
fi

# Check CPU usage
echo ""
echo -e "${BLUE}5. CPU Usage:${NC}"
if command -v pm2 &> /dev/null; then
    CPU=$(pm2 jlist | jq -r ".[] | select(.name==\"$PM2_APP_NAME\") | .monit.cpu" 2>/dev/null)
    if [ ! -z "$CPU" ]; then
        echo "   Backend: ${CPU}%"
        if [ $CPU -gt 80 ]; then
            echo -e "   ${YELLOW}⚠️  High CPU usage${NC}"
        else
            echo -e "   ${GREEN}✅ Normal${NC}"
        fi
    fi
fi

# Check uptime
echo ""
echo -e "${BLUE}6. Uptime:${NC}"
if command -v pm2 &> /dev/null; then
    UPTIME=$(pm2 jlist | jq -r ".[] | select(.name==\"$PM2_APP_NAME\") | .pm2_env.pm_uptime" 2>/dev/null)
    if [ ! -z "$UPTIME" ]; then
        CURRENT_TIME=$(date +%s)000
        UPTIME_SECONDS=$(( (CURRENT_TIME - UPTIME) / 1000 ))
        UPTIME_HOURS=$(( UPTIME_SECONDS / 3600 ))
        echo "   Backend: ${UPTIME_HOURS} hours"
        echo -e "   ${GREEN}✅ Running${NC}"
    fi
fi

# Check recent errors
echo ""
echo -e "${BLUE}7. Recent Errors:${NC}"
ERROR_COUNT=$(pm2 logs $PM2_APP_NAME --lines 100 --nostream 2>/dev/null | grep -i "error" | wc -l)
if [ $ERROR_COUNT -eq 0 ]; then
    echo -e "${GREEN}✅ No recent errors${NC}"
else
    echo -e "${YELLOW}⚠️  Found $ERROR_COUNT error(s) in recent logs${NC}"
    echo "   Run 'pm2 logs $PM2_APP_NAME' to view details"
fi

# Summary
echo ""
echo "=========================="
echo -e "${BLUE}Health Check Complete${NC}"
echo "=========================="
echo ""
echo "For detailed logs, run:"
echo "  pm2 logs $PM2_APP_NAME"
echo ""
