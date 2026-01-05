import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.database import engine, Base
from app.routers import activities, payments, expenses, balance, auth, wallet

# Create database tables
Base.metadata.create_all(bind=engine)

# Create uploads directory
os.makedirs("uploads/expenses", exist_ok=True)

app = FastAPI(title="Society Payment Collection App", version="1.0.0")

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify your frontend URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(activities.router, prefix="/api/activities", tags=["activities"])
app.include_router(payments.router, prefix="/api/payments", tags=["payments"])
app.include_router(expenses.router, prefix="/api/expenses", tags=["expenses"])
app.include_router(balance.router, prefix="/api/balance", tags=["balance"])
app.include_router(wallet.router, prefix="/api/wallet", tags=["wallet"])

# Mount static files for uploaded images
app.mount("/api/uploads", StaticFiles(directory="uploads"), name="uploads")


@app.get("/")
def read_root():
    return {"message": "Society Payment Collection API"}


@app.get("/api/health")
def health_check():
    return {"status": "healthy"}

