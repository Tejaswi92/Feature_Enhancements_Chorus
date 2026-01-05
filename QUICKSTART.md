# Quick Start Guide - Preview the Application

## Option 1: Using Docker Compose (Recommended - Easiest)

### Prerequisites
- Docker and Docker Compose installed
- Razorpay account (optional for testing - you can use test keys)

### Steps

1. **Navigate to the project directory:**
   ```bash
   cd /Users/tejaswi/societyapp
   ```

2. **Create a `.env` file in the root directory** (optional - defaults will work for basic testing):
   ```bash
   # Create .env file
   cat > .env << EOF
   SECRET_KEY=dev-secret-key-change-in-production-12345
   RAZORPAY_KEY_ID=your-razorpay-key-id
   RAZORPAY_KEY_SECRET=your-razorpay-key-secret
   REACT_APP_API_URL=http://localhost:8000
   REACT_APP_RAZORPAY_KEY_ID=your-razorpay-key-id
   EOF
   ```

   **Note:** For testing without Razorpay, you can leave the Razorpay keys empty. The app will work but payment collection won't function.

3. **Start all services:**
   ```bash
   docker-compose up --build
   ```

   This will:
   - Start PostgreSQL database
   - Build and start the backend API
   - Build and start the frontend

4. **Wait for services to be ready** (you'll see logs indicating services are running)

5. **Access the application:**
   - **Frontend:** http://localhost:3000
   - **Backend API:** http://localhost:8000
   - **API Documentation:** http://localhost:8000/docs

6. **To stop the application:**
   ```bash
   docker-compose down
   ```

---

## Option 2: Run Locally (Without Docker)

### Prerequisites
- Python 3.12+
- Node.js 18+
- PostgreSQL 15+

### Backend Setup

1. **Navigate to backend directory:**
   ```bash
   cd backend
   ```

2. **Create virtual environment:**
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Set up PostgreSQL database:**
   - Create a database named `societyapp`
   - Or update the DATABASE_URL in the code

5. **Set environment variables:**
   ```bash
   export DATABASE_URL="postgresql://postgres:postgres@localhost:5432/societyapp"
   export SECRET_KEY="dev-secret-key"
   export RAZORPAY_KEY_ID="your-key"
   export RAZORPAY_KEY_SECRET="your-secret"
   ```

6. **Run the backend:**
   ```bash
   uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
   ```

### Frontend Setup

1. **Open a new terminal and navigate to frontend:**
   ```bash
   cd frontend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Create `.env` file:**
   ```bash
   echo "REACT_APP_API_URL=http://localhost:8000" > .env
   echo "REACT_APP_RAZORPAY_KEY_ID=your-razorpay-key-id" >> .env
   ```

4. **Start the frontend:**
   ```bash
   npm start
   ```

5. **Access the application:**
   - Frontend will open automatically at http://localhost:3000
   - Backend API: http://localhost:8000

---

## Testing the Application

### Without Razorpay (Basic Testing)

You can test most features without Razorpay:
1. Create activities ✅
2. View activities ✅
3. Add expenses ✅
4. View balance calculations ✅
5. Payment collection ❌ (requires Razorpay)

### With Razorpay (Full Testing)

1. **Get Razorpay test keys:**
   - Sign up at https://razorpay.com
   - Go to Settings → API Keys
   - Generate test keys
   - Add them to your `.env` file

2. **Test payment flow:**
   - Create an activity
   - Click "Collect Payment"
   - Fill in resident details
   - Use Razorpay test card: `4111 1111 1111 1111`
   - Use any future expiry date and any CVV

---

## Quick Test Flow

1. **Create an Activity:**
   - Go to http://localhost:3000
   - Click "Create New Activity"
   - Enter name: "Society Picnic 2024"
   - Enter per-head cost: 500
   - Click "Create Activity"

2. **Add Expenses:**
   - Go to the activity detail page
   - Click "Expenses" tab
   - Click "Add Expense"
   - Add expenses (e.g., Food: ₹2000, Transport: ₹1500)

3. **Collect Payments** (if Razorpay is configured):
   - Click "Collect Payment"
   - Fill in resident details
   - Complete payment

4. **View Balance:**
   - Click "Balance" tab
   - See total collection, expenses, and pro-rata refunds

---

## Troubleshooting

### Port Already in Use
If port 3000 or 8000 is already in use:
- **Docker:** Change ports in `docker-compose.yml`
- **Local:** Kill the process using the port or use different ports

### Database Connection Error
- Make sure PostgreSQL is running
- Check DATABASE_URL is correct
- For Docker: Wait for database to be healthy before backend starts

### Frontend Can't Connect to Backend
- Check `REACT_APP_API_URL` is set correctly
- Make sure backend is running on port 8000
- Check CORS settings in backend

### Payment Not Working
- Verify Razorpay keys are correct
- Check browser console for errors
- Make sure Razorpay checkout script is loaded

---

## Next Steps

Once previewing works:
1. Set up Razorpay account for real payments
2. Configure production environment variables
3. Deploy to production (see DEPLOY.md)

