# Society Payment Collection and Group Activities App

A comprehensive web application for managing group activities, collecting payments from residents, tracking expenses, and calculating pro-rata refunds.

## Features

1. **Activity Management**
   - Create activities with per-head cost
   - View and manage all activities
   - Track activity details and participants

2. **Payment Collection**
   - Collect payments online from residents
   - Capture resident details (name, flat number, email, phone)
   - Integrated with Razorpay for secure online payments
   - Payment verification and tracking

3. **Expense Tracking**
   - Add and track expenses for each activity
   - Categorize expenses (food, transport, venue, etc.)
   - View total expenses per activity

4. **Balance Calculation**
   - Automatic calculation of balance (Total Collection - Total Expenses)
   - Pro-rata refund distribution
   - Detailed refund breakdown per participant
   - Alerts for deficit scenarios

## Tech Stack

### Backend
- **FastAPI** - Modern Python web framework
- **PostgreSQL** - Database
- **SQLAlchemy** - ORM
- **Razorpay** - Payment gateway integration

### Frontend
- **React** - UI framework
- **React Router** - Routing
- **Axios** - HTTP client
- **Razorpay Checkout** - Payment integration

## Prerequisites

- Docker and Docker Compose
- Razorpay account with API keys (for payment processing)

## Setup Instructions

### 1. Clone the repository

```bash
git clone <repository-url>
cd societyapp
```

### 2. Configure Environment Variables

Create a `.env` file in the root directory:

```env
SECRET_KEY=your-secret-key-here
RAZORPAY_KEY_ID=your-razorpay-key-id
RAZORPAY_KEY_SECRET=your-razorpay-key-secret
REACT_APP_API_URL=http://localhost:8000
REACT_APP_RAZORPAY_KEY_ID=your-razorpay-key-id
```

### 3. Start the Application

```bash
docker-compose up --build
```

This will start:
- PostgreSQL database on port 5432
- Backend API on port 8000
- Frontend on port 3000

### 4. Access the Application

- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- API Documentation: http://localhost:8000/docs

## Development

### Backend Development

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload
```

### Frontend Development

```bash
cd frontend
npm install
npm start
```

## API Endpoints

### Activities
- `GET /api/activities/` - List all activities
- `POST /api/activities/` - Create new activity
- `GET /api/activities/{id}` - Get activity details
- `PUT /api/activities/{id}` - Update activity
- `DELETE /api/activities/{id}` - Delete activity

### Payments
- `POST /api/payments/create-order` - Create Razorpay order
- `POST /api/payments/verify` - Verify payment
- `GET /api/payments/activity/{activity_id}` - Get activity payments
- `GET /api/payments/{payment_id}` - Get payment details

### Expenses
- `POST /api/expenses/` - Create expense
- `GET /api/expenses/activity/{activity_id}` - Get activity expenses
- `GET /api/expenses/{expense_id}` - Get expense details
- `PUT /api/expenses/{expense_id}` - Update expense
- `DELETE /api/expenses/{expense_id}` - Delete expense

### Balance
- `GET /api/balance/activity/{activity_id}` - Calculate balance and refunds

## Usage Guide

### Creating an Activity

1. Navigate to "Create Activity"
2. Enter activity name, description, and per-head cost
3. Click "Create Activity"

### Collecting Payments

1. Go to the activity detail page
2. Click "Collect Payment"
3. Fill in resident details (name, flat number, email, phone)
4. Click "Pay" to open Razorpay checkout
5. Complete the payment

### Adding Expenses

1. Go to the activity detail page
2. Click on "Expenses" tab or navigate to expense tracking
3. Click "Add Expense"
4. Enter description, amount, and category
5. Save the expense

### Viewing Balance and Refunds

1. Go to the activity detail page
2. Click on "Balance" tab or navigate to balance calculation
3. View the summary and participant refund breakdown
4. The system automatically calculates pro-rata refunds

## Pro-Rata Refund Calculation

The app calculates refunds as follows:

1. **Total Collection** = Sum of all verified payments
2. **Total Expenses** = Sum of all expenses
3. **Balance** = Total Collection - Total Expenses
4. **Per Head Refund** = Balance / Number of Participants

Each participant receives an equal share of the remaining balance.

## Production Deployment

### Environment Variables

Ensure all environment variables are set in your production environment:
- `DATABASE_URL` - PostgreSQL connection string
- `SECRET_KEY` - Secret key for application
- `RAZORPAY_KEY_ID` - Razorpay API key ID
- `RAZORPAY_KEY_SECRET` - Razorpay API secret
- `REACT_APP_API_URL` - Backend API URL
- `REACT_APP_RAZORPAY_KEY_ID` - Razorpay key for frontend

### Database Migrations

For production, use Alembic for database migrations:

```bash
cd backend
alembic init alembic
alembic revision --autogenerate -m "Initial migration"
alembic upgrade head
```

## Security Notes

- Never commit `.env` files to version control
- Use strong secret keys in production
- Enable HTTPS in production
- Configure CORS properly for production
- Use Razorpay's webhook verification for production payments

## License

MIT License

## Support

For issues and questions, please open an issue in the repository.

