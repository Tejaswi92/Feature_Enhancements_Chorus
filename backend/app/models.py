from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Text, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    flat_number = Column(String, nullable=False, unique=True, index=True)
    email = Column(String, unique=True, index=True)
    phone = Column(String, unique=True, index=True, nullable=False)
    google_id = Column(String, unique=True, index=True, nullable=True)  # For Google OAuth
    auth_method = Column(String, default="otp")  # otp or google
    wallet_balance = Column(Float, default=0.0)  # Credits in wallet (1 credit = 1 rupee)
    persona = Column(String, default="user")  # user or organizer
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    payments = relationship("Payment", back_populates="user")
    wallet_transactions = relationship("WalletTransaction", back_populates="user")


class OTPVerification(Base):
    __tablename__ = "otp_verifications"

    id = Column(Integer, primary_key=True, index=True)
    phone = Column(String, nullable=False, index=True)
    otp = Column(String, nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    verified = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class Activity(Base):
    __tablename__ = "activities"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    description = Column(Text)
    per_head_cost = Column(Float, nullable=False)
    is_concluded = Column(Boolean, default=False)  # Activity has been concluded
    concluded_at = Column(DateTime(timezone=True), nullable=True)  # When activity was concluded
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    payments = relationship("Payment", back_populates="activity", cascade="all, delete-orphan")
    expenses = relationship("Expense", back_populates="activity", cascade="all, delete-orphan")


class Payment(Base):
    __tablename__ = "payments"

    id = Column(Integer, primary_key=True, index=True)
    activity_id = Column(Integer, ForeignKey("activities.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)  # Nullable for guest payments
    resident_name = Column(String, nullable=False)
    flat_number = Column(String, nullable=False)
    email = Column(String)
    phone = Column(String)
    amount = Column(Float, nullable=False)  # Total amount for this payment
    credits_used = Column(Float, default=0.0)  # Credits used from wallet
    amount_paid = Column(Float, default=0.0)  # Actual amount paid via Razorpay
    number_of_people = Column(Integer, default=1)  # Number of people for this payment
    razorpay_order_id = Column(String, unique=True, index=True)
    razorpay_payment_id = Column(String, unique=True, index=True)
    razorpay_signature = Column(String)
    payment_status = Column(String, default="pending")  # pending, completed, failed
    is_verified = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    activity = relationship("Activity", back_populates="payments")
    user = relationship("User", back_populates="payments")


class Expense(Base):
    __tablename__ = "expenses"

    id = Column(Integer, primary_key=True, index=True)
    activity_id = Column(Integer, ForeignKey("activities.id"), nullable=False)
    description = Column(String, nullable=False)
    amount = Column(Float, nullable=False)
    category = Column(String)  # e.g., food, transport, venue, etc.
    image_url = Column(String, nullable=True)  # URL to uploaded bill image
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    activity = relationship("Activity", back_populates="expenses")


class WalletTransaction(Base):
    __tablename__ = "wallet_transactions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    activity_id = Column(Integer, ForeignKey("activities.id"), nullable=True)  # Optional, for refunds
    transaction_type = Column(String, nullable=False)  # credit, debit
    amount = Column(Float, nullable=False)
    description = Column(String, nullable=False)  # e.g., "Refund from Diwali Party", "Used for Holi Celebration"
    balance_after = Column(Float, nullable=False)  # Balance after this transaction
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="wallet_transactions")

