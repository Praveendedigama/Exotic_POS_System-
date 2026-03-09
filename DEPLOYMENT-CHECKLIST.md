# Exotic POS - Deployment Checklist

## Pre-Deployment

### Local Testing

- [ ] All features tested locally
- [ ] No console errors in browser
- [ ] Backend API responding correctly
- [ ] MongoDB connection working
- [ ] All new endpoints tested

### Code Quality

- [ ] Code committed to Git
- [ ] No sensitive data in code
- [ ] Environment variables properly configured
- [ ] Dependencies updated in package.json

### Documentation

- [ ] DEPLOYMENT.md reviewed
- [ ] QUICKSTART.md updated
- [ ] API endpoints documented

## Deployment Steps

### 1. SSH Connection

```bash
gcloud compute ssh YOUR_VM_INSTANCE --zone=YOUR_ZONE
# OR
ssh user@your-server-ip
```

- [ ] Successfully connected to VM

### 2. Navigate to Project

```bash
cd /path/to/exotic-pos
```

- [ ] In correct directory
- [ ] Git repository accessible

### 3. Backup Current State

```bash
# Create backup
tar -czf backup-$(date +%Y%m%d-%H%M%S).tar.gz backend frontend

# Or just commit hash
git log -1 --oneline > last-deployment.txt
```

- [ ] Backup created
- [ ] Current commit hash saved

### 4. Pull Latest Code

```bash
git fetch origin
git pull origin main
```

- [ ] Code pulled successfully
- [ ] No merge conflicts

### 5. Backend Update

```bash
cd backend
npm install --production
```

- [ ] Dependencies installed
- [ ] No installation errors

### 6. Restart Backend

```bash
pm2 restart exotic-backend
# OR
pm2 start ecosystem.config.js
```

- [ ] Backend restarted
- [ ] No PM2 errors

### 7. Frontend Build

```bash
cd ../frontend
npm install
npm run build
```

- [ ] Dependencies installed
- [ ] Build completed successfully
- [ ] dist folder created

### 8. Verify Deployment

```bash
# Check PM2 status
pm2 status

# Check logs
pm2 logs exotic-backend --lines 20

# Test API
curl http://localhost:5000/api/products
```

- [ ] Backend process running
- [ ] No errors in logs
- [ ] API responding

### 9. Run Health Check

```bash
./health-check.sh
```

- [ ] All health checks passing
- [ ] MongoDB connected
- [ ] All endpoints responding

## Post-Deployment Testing

### Admin User Testing

- [ ] Login as Admin successful
- [ ] Dashboard loads correctly
- [ ] Red "Delete" button visible in Transaction History
- [ ] Can see pending deletion requests panel
- [ ] "End Batch" button visible
- [ ] Can approve deletion request
- [ ] Stock reversal works on approval
- [ ] Can approve stock update request
- [ ] Inventory management working

### Staff User Testing

- [ ] Login as Staff successful
- [ ] Dashboard hidden (redirects to Sales)
- [ ] Amber "Request" button visible in Transaction History
- [ ] Can submit deletion request
- [ ] "Pending" badge appears after request
- [ ] Can see own request history
- [ ] Can submit stock update request
- [ ] "End Batch" button hidden
- [ ] Limited to last 7 days of transactions

### Feature Testing

- [ ] Create new sale
- [ ] Add payment to credit sale
- [ ] Edit transaction note
- [ ] Request deletion (Staff)
- [ ] Approve deletion (Admin)
- [ ] Verify stock increased after deletion
- [ ] Request stock update (Staff)
- [ ] Approve stock update (Admin)
- [ ] End batch (Admin)
- [ ] View batch history

### Performance Testing

- [ ] Page load times acceptable
- [ ] No memory leaks (check PM2 monit)
- [ ] API response times < 500ms
- [ ] Frontend responsive on mobile

## Rollback Plan

If issues occur:

### Quick Rollback

```bash
./rollback.sh
```

### Manual Rollback

```bash
# Get previous commit
git log --oneline -5

# Rollback to specific commit
git reset --hard COMMIT_HASH

# Reinstall and restart
cd backend && npm install && pm2 restart exotic-backend
cd ../frontend && npm install && npm run build
```

## Monitoring

### First Hour

- [ ] Check logs every 15 minutes
- [ ] Monitor memory usage
- [ ] Watch for errors
- [ ] Test critical features

### First Day

- [ ] Check logs every hour
- [ ] Monitor user feedback
- [ ] Check database performance
- [ ] Verify batch operations

### First Week

- [ ] Daily health checks
- [ ] Monitor error rates
- [ ] Check system resources
- [ ] Gather user feedback

## Common Issues & Solutions

### Backend Not Starting

```bash
pm2 logs exotic-backend --lines 50
pm2 delete exotic-backend
pm2 start ecosystem.config.js
```

### MongoDB Connection Failed

```bash
# Check .env
cat backend/.env | grep MONGO_URI

# Verify IP whitelist in MongoDB Atlas
# Restart backend
pm2 restart exotic-backend
```

### High Memory Usage

```bash
pm2 restart exotic-backend
pm2 monit
```

### API Not Responding

```bash
# Check if port is in use
lsof -i :5000

# Restart backend
pm2 restart exotic-backend

# Check firewall
sudo ufw status
```

## Emergency Contacts

- **System Admin**: [Contact Info]
- **Database Admin**: [Contact Info]
- **Developer**: [Contact Info]

## Deployment Log

| Date       | Version | Deployed By | Status     | Notes                   |
| ---------- | ------- | ----------- | ---------- | ----------------------- |
| 2024-03-09 | v2.0    | [Name]      | ✅ Success | Added deletion requests |
|            |         |             |            |                         |

## Sign-Off

- [ ] Deployment completed successfully
- [ ] All tests passing
- [ ] Documentation updated
- [ ] Team notified
- [ ] Monitoring in place

**Deployed By**: ******\_\_\_******  
**Date**: ******\_\_\_******  
**Time**: ******\_\_\_******  
**Commit Hash**: ******\_\_\_******

## Notes

Additional notes or observations:

---

**Next Deployment**: [Date]  
**Scheduled Maintenance**: [Date]
