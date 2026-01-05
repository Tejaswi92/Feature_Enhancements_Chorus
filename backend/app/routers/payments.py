import os
import razorpay
import hmac
import hashlib
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database import get_db
from app import models, schemas
from app.auth import get_current_user_optional

router = APIRouter()

# Initialize Razorpay client
RAZORPAY_KEY_ID = os.getenv("RAZORPAY_KEY_ID", "")
RAZORPAY_KEY_SECRET = os.getenv("RAZORPAY_KEY_SECRET", "")

if RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET:
    razorpay_client = razorpay.Client(auth=(RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET))
else:
    razorpay_client = None


@router.post("/create-order", response_model=schemas.RazorpayOrderResponse)
def create_razorpay_order(
    order_data: schemas.RazorpayOrderCreate,
    db: Session = Depends(get_db),
    current_user: Optional[models.User] = Depends(get_current_user_optional)
):
    """Create a Razorpay order for payment, using wallet credits if available"""
    # Verify activity exists
    activity = db.query(models.Activity).filter(models.Activity.id == order_data.activity_id).first()
    if not activity:
        raise HTTPException(status_code=404, detail="Activity not found")
    
    if activity.is_concluded:
        raise HTTPException(status_code=400, detail="Activity has been concluded. No more payments accepted.")
    
    # If user is logged in, use their details
    if current_user:
        resident_name = current_user.name
        flat_number = current_user.flat_number
        email = order_data.email or current_user.email
        phone = order_data.phone or current_user.phone
    else:
        # For guest users, validate required fields
        if not order_data.resident_name or not order_data.flat_number:
            raise HTTPException(
                status_code=400, 
                detail="Resident name and flat number are required for guest users"
            )
        resident_name = order_data.resident_name
        flat_number = order_data.flat_number
        email = order_data.email
        phone = order_data.phone
    
    # Calculate total amount
    total_amount = order_data.amount * order_data.number_of_people
    
    # Calculate credits to use
    credits_used = 0.0
    amount_to_pay = total_amount
    
    if current_user and order_data.use_credits and current_user.wallet_balance > 0:
        # Use credits from wallet
        credits_used = min(current_user.wallet_balance, total_amount)
        amount_to_pay = total_amount - credits_used
    
    # If fully paid by credits
    if amount_to_pay <= 0:
        # Deduct credits from wallet
        current_user.wallet_balance -= credits_used
        
        # Create wallet transaction
        wallet_txn = models.WalletTransaction(
            user_id=current_user.id,
            activity_id=activity.id,
            transaction_type="debit",
            amount=credits_used,
            description=f"Payment for {activity.name}",
            balance_after=current_user.wallet_balance
        )
        db.add(wallet_txn)
        
        # Create payment record as completed
        payment = models.Payment(
            activity_id=order_data.activity_id,
            user_id=current_user.id,
            resident_name=resident_name,
            flat_number=flat_number,
            email=email,
            phone=phone,
            amount=total_amount,
            credits_used=credits_used,
            amount_paid=0.0,
            number_of_people=order_data.number_of_people,
            payment_status="completed",
            is_verified=True
        )
        db.add(payment)
        db.commit()
        
        return {
            "order_id": None,
            "amount": total_amount,
            "credits_used": credits_used,
            "amount_to_pay": 0.0,
            "currency": "INR",
            "key": RAZORPAY_KEY_ID,
            "fully_paid_by_credits": True
        }
    
    # Need to pay via Razorpay
    if not razorpay_client:
        raise HTTPException(status_code=500, detail="Razorpay credentials not configured")
    
    # Create order in Razorpay for remaining amount
    amount_in_paise = int(amount_to_pay * 100)  # Convert to paise
    order_data_dict = {
        "amount": amount_in_paise,
        "currency": "INR",
        "receipt": f"activity_{order_data.activity_id}_{flat_number}_{order_data.number_of_people}",
        "notes": {
            "activity_id": order_data.activity_id,
            "resident_name": resident_name,
            "flat_number": flat_number,
            "number_of_people": order_data.number_of_people,
            "credits_used": credits_used,
            "total_amount": total_amount,
        }
    }
    
    try:
        razorpay_order = razorpay_client.order.create(data=order_data_dict)
        
        # Create payment record in database
        payment = models.Payment(
            activity_id=order_data.activity_id,
            user_id=current_user.id if current_user else None,
            resident_name=resident_name,
            flat_number=flat_number,
            email=email,
            phone=phone,
            amount=total_amount,
            credits_used=credits_used,
            amount_paid=amount_to_pay,
            number_of_people=order_data.number_of_people,
            razorpay_order_id=razorpay_order["id"],
            payment_status="pending"
        )
        db.add(payment)
        db.commit()
        db.refresh(payment)
        
        return {
            "order_id": razorpay_order["id"],
            "amount": total_amount,
            "credits_used": credits_used,
            "amount_to_pay": amount_to_pay,
            "currency": "INR",
            "key": RAZORPAY_KEY_ID,
            "fully_paid_by_credits": False
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create order: {str(e)}")


@router.post("/verify")
def verify_payment(verification: schemas.PaymentVerification, db: Session = Depends(get_db)):
    """Verify Razorpay payment signature"""
    if not razorpay_client:
        raise HTTPException(status_code=500, detail="Razorpay credentials not configured")
    
    # Get payment record
    payment = db.query(models.Payment).filter(
        models.Payment.razorpay_order_id == verification.razorpay_order_id
    ).first()
    
    if not payment:
        raise HTTPException(status_code=404, detail="Payment record not found")
    
    # Verify signature
    message = f"{verification.razorpay_order_id}|{verification.razorpay_payment_id}"
    generated_signature = hmac.new(
        RAZORPAY_KEY_SECRET.encode(),
        message.encode(),
        hashlib.sha256
    ).hexdigest()
    
    if generated_signature != verification.razorpay_signature:
        payment.payment_status = "failed"
        db.commit()
        raise HTTPException(status_code=400, detail="Invalid payment signature")
    
    # Update payment record
    payment.razorpay_payment_id = verification.razorpay_payment_id
    payment.razorpay_signature = verification.razorpay_signature
    payment.payment_status = "completed"
    payment.is_verified = True
    
    # If credits were used, deduct them from user's wallet
    if payment.credits_used > 0 and payment.user_id:
        user = db.query(models.User).filter(models.User.id == payment.user_id).first()
        if user:
            user.wallet_balance -= payment.credits_used
            
            # Get activity name for description
            activity = db.query(models.Activity).filter(
                models.Activity.id == payment.activity_id
            ).first()
            activity_name = activity.name if activity else f"Activity #{payment.activity_id}"
            
            # Create wallet transaction
            wallet_txn = models.WalletTransaction(
                user_id=user.id,
                activity_id=payment.activity_id,
                transaction_type="debit",
                amount=payment.credits_used,
                description=f"Payment for {activity_name}",
                balance_after=user.wallet_balance
            )
            db.add(wallet_txn)
    
    db.commit()
    db.refresh(payment)
    
    return {"message": "Payment verified successfully", "payment": payment}


@router.get("/activity/{activity_id}", response_model=List[schemas.PaymentResponse])
def get_activity_payments(activity_id: int, db: Session = Depends(get_db)):
    """Get all payments for a specific activity"""
    payments = db.query(models.Payment).filter(
        models.Payment.activity_id == activity_id
    ).all()
    return payments


@router.get("/{payment_id}", response_model=schemas.PaymentResponse)
def get_payment(payment_id: int, db: Session = Depends(get_db)):
    """Get a specific payment by ID"""
    payment = db.query(models.Payment).filter(models.Payment.id == payment_id).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    return payment

