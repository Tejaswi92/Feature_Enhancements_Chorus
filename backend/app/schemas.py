from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime


# User Schemas
class UserBase(BaseModel):
    name: str
    flat_number: str
    email: Optional[EmailStr] = None
    phone: str


class UserCreate(UserBase):
    pass


class UserResponse(UserBase):
    id: int
    auth_method: str
    wallet_balance: float = 0.0
    persona: str = "user"  # user or organizer
    created_at: datetime

    class Config:
        from_attributes = True


class PersonaUpdate(BaseModel):
    persona: str  # user or organizer


# OTP Schemas
class OTPRequest(BaseModel):
    phone: str


class OTPVerify(BaseModel):
    phone: str
    otp: str
    name: Optional[str] = None
    flat_number: Optional[str] = None
    email: Optional[str] = None


# Google Auth Schemas
class GoogleAuthRequest(BaseModel):
    id_token: str


# Auth Response
class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse


# Activity Schemas
class ActivityBase(BaseModel):
    name: str
    description: Optional[str] = None
    per_head_cost: float


class ActivityCreate(ActivityBase):
    pass


class ActivityResponse(ActivityBase):
    id: int
    is_concluded: bool = False
    concluded_at: Optional[datetime] = None
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# Payment Schemas
class PaymentBase(BaseModel):
    resident_name: str
    flat_number: str
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    amount: float
    number_of_people: int = 1


class PaymentCreate(PaymentBase):
    activity_id: int


class PaymentResponse(PaymentBase):
    id: int
    activity_id: int
    user_id: Optional[int] = None
    credits_used: float = 0.0
    amount_paid: float = 0.0
    razorpay_order_id: Optional[str] = None
    razorpay_payment_id: Optional[str] = None
    payment_status: str
    is_verified: bool
    created_at: datetime

    class Config:
        from_attributes = True


class RazorpayOrderCreate(BaseModel):
    activity_id: int
    amount: float
    resident_name: Optional[str] = None  # Optional for logged-in users
    flat_number: Optional[str] = None    # Optional for logged-in users
    email: Optional[str] = None
    phone: Optional[str] = None
    number_of_people: int = 1
    use_credits: bool = True  # Whether to use wallet credits


class RazorpayOrderResponse(BaseModel):
    order_id: Optional[str] = None  # None if fully paid by credits
    amount: float  # Total amount
    credits_used: float = 0.0  # Amount paid from wallet
    amount_to_pay: float  # Amount to pay via Razorpay
    currency: str
    key: str
    fully_paid_by_credits: bool = False


class PaymentVerification(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


# Expense Schemas
class ExpenseBase(BaseModel):
    description: str
    amount: float
    category: Optional[str] = None
    image_url: Optional[str] = None


class ExpenseCreate(ExpenseBase):
    activity_id: int


class ExpenseResponse(ExpenseBase):
    id: int
    activity_id: int
    image_url: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


# Balance Schemas
class ActivityBalance(BaseModel):
    activity_id: int
    total_collection: float
    total_expenses: float
    balance: float
    per_head_refund: float
    total_participants: int


class ParticipantRefund(BaseModel):
    payment_id: int
    resident_name: str
    flat_number: str
    amount_paid: float
    refund_amount: float


class BalanceResponse(BaseModel):
    activity: ActivityBalance
    participant_refunds: list[ParticipantRefund]


# Wallet Schemas
class WalletTransactionResponse(BaseModel):
    id: int
    transaction_type: str  # credit, debit
    amount: float
    description: str
    balance_after: float
    activity_id: Optional[int] = None
    created_at: datetime

    class Config:
        from_attributes = True


class WalletBalanceResponse(BaseModel):
    balance: float
    transactions: list[WalletTransactionResponse]


class ConcludeActivityRequest(BaseModel):
    activity_id: int


class ConcludeActivityResponse(BaseModel):
    message: str
    total_collection: float
    total_expenses: float
    balance: float
    refunds_distributed: int
    refund_per_person: float

