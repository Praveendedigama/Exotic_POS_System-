# Exotic POS - Quick Start Guide

A modern Point of Sale system for exotic product businesses with inventory management, sales tracking, payment handling, and advanced request-approval workflows.

## Prerequisites

- Node.js (v16 or higher)
- MongoDB (local or cloud)
- PM2 (for production)
- Git

## Local Development

### Backend Setup

```bash
cd backend
npm install
npm start  # Runs on port 5000
```

### Frontend Setup

```bash
cd frontend
npm install
npm run dev  # Runs on port 5173
```

Access the app at `http://localhost:5173`

## Production Deployment (GCP VM)

### Prerequisites

- SSH access to GCP VM
- Git repository configured
- PM2 installed globally (`npm install -g pm2`)
- Node.js and npm installed

### Quick Deploy

```bash
# Make scripts executable
chmod +x deploy.sh health-check.sh rollback.sh

# Run deployment
./deploy.sh
```

### Manual Deployment Steps

See [DEPLOYMENT.md](./DEPLOYMENT.md) for detailed instructions.

### Useful Scripts

- `./deploy.sh` - Automated deployment with verification
- `./health-check.sh` - Check system health and API endpoints
- `./rollback.sh [commit-hash]` - Rollback to previous version

### PM2 Commands

```bash
pm2 status                  # Check process status
pm2 logs exotic-backend     # View real-time logs
pm2 restart exotic-backend  # Restart backend
pm2 monit                   # Monitor all processes
pm2 save                    # Save current process list
```

## Key Features

### Admin Features

- **Direct Delete**: Immediately delete transactions with automatic stock reversal
- **Approve/Reject Requests**: Review and approve deletion and stock update requests
- **End Batch**: Archive current sales period and view history
- **Full Inventory Control**: Add, edit, delete products
- **Financial Reports**: View batch summaries and customer debts

### Staff Features

- **Request Deletion**: Submit transaction deletion requests (requires admin approval)
- **Request Stock Updates**: Submit stock adjustment requests (requires admin approval)
- **View Request History**: Track status of submitted requests
- **Limited Access**: View last 7 days of transactions only
- **POS System**: Record sales and manage transactions

### New Features (Latest Update)

- ✅ Transaction deletion with automatic stock reversal
- ✅ Request-approval workflow for staff actions
- ✅ Batch financial tracking and adjustments
- ✅ Customer debt management
- ✅ Pending request badges and notifications
- ✅ Role-based UI (Admin vs Staff)

## First Steps

1. **Login**: Use Clerk authentication (Admin or Staff role)
2. **Add Products**: Go to Inventory tab and add products (colors, weights, prices)
3. **Make Sales**: Use Sales/POS tab to record transactions
4. **Track Payments**: Support for full payment, partial payment, or credit sales
5. **Manage Requests**: Admin reviews and approves staff requests

## API Endpoints

### Products

- `GET /api/products` - Get all products
- `POST /api/products` - Add new product
- `PUT /api/products/:id` - Update product
- `DELETE /api/products/:id` - Delete product

### Transactions

- `GET /api/sales` - Get all transactions
- `POST /api/transactions` - Record new sale
- `PUT /api/transactions/:id/repay` - Add payment
- `PUT /api/transactions/:id/note` - Update note
- `PUT /api/transactions/:id/delete` - Soft delete (legacy)

### Stock Update Requests

- `POST /api/stock-requests` - Create stock update request
- `GET /api/stock-requests/pending` - Get pending requests (Admin)
- `GET /api/stock-requests/my/:username` - Get staff's own requests
- `GET /api/stock-requests/count` - Get pending count
- `PUT /api/stock-requests/:id/approve` - Approve request
- `PUT /api/stock-requests/:id/reject` - Reject request

### Deletion Requests

- `POST /api/deletion-requests` - Create deletion request
- `GET /api/deletion-requests/pending` - Get pending requests (Admin)
- `GET /api/deletion-requests/my/:username` - Get staff's own requests
- `GET /api/deletion-requests/count` - Get pending count
- `PUT /api/deletion-requests/:id/approve` - Approve with stock reversal
- `PUT /api/deletion-requests/:id/reject` - Reject request

### Batches

- `GET /api/batches` - Get all batches
- `POST /api/batches/end` - End current batch
- `GET /api/batches/:id` - Get batch details
- `POST /api/batches/:id/settle` - Settle customer debt

### System

- `POST /api/reset` - Factory reset (Admin only)
- `POST /api/login` - User authentication

## Environment Variables

### Backend (.env)

```
MONGO_URI=mongodb+srv://username:password@cluster.mongodb.net/dbname
PORT=5000
```

### Frontend (.env)

```
VITE_CLERK_PUBLISHABLE_KEY=pk_test_your_clerk_key
```

## Tech Stack

- **Frontend**: React, Vite, Tailwind CSS, Clerk Auth, Lucide Icons
- **Backend**: Node.js, Express, MongoDB, Mongoose
- **Deployment**: PM2, GCP VM
- **Authentication**: Clerk (Role-based access control)

## Troubleshooting

### Backend not responding

```bash
pm2 logs exotic-backend --lines 50
pm2 restart exotic-backend
```

### MongoDB connection issues

- Check MONGO_URI in backend/.env
- Verify MongoDB Atlas IP whitelist
- Check network connectivity

### Frontend build fails

```bash
cd frontend
rm -rf node_modules dist
npm install
npm run build
```

### Port conflicts

- Backend default: 5000
- Frontend dev: 5173
- Change in respective config files if needed

### PM2 process not starting

```bash
pm2 delete exotic-backend
pm2 start ecosystem.config.js
pm2 save
```

## Health Check

Run the health check script to verify system status:

```bash
./health-check.sh
```

This checks:

- PM2 process status
- Backend API endpoints
- MongoDB connection
- Memory and CPU usage
- Recent errors

## Rollback

If deployment fails, rollback to previous version:

```bash
# Rollback to previous commit
./rollback.sh

# Rollback to specific commit
./rollback.sh abc1234
```

## Support

For issues or questions:

1. Check logs: `pm2 logs exotic-backend --lines 100`
2. Run health check: `./health-check.sh`
3. Review [DEPLOYMENT.md](./DEPLOYMENT.md) for detailed troubleshooting

## Post-Deployment Verification

After deployment, verify:

**Admin User:**

- ✅ Red "Delete" button in Transaction History
- ✅ Pending deletion requests panel appears
- ✅ "End Batch" button visible in Dashboard
- ✅ Can approve/reject requests

**Staff User:**

- ✅ Amber "Request" button in Transaction History
- ✅ "Pending" badge on transactions with active requests
- ✅ "End Batch" button hidden
- ✅ Can view own request history
