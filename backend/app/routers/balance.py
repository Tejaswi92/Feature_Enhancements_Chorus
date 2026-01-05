from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.database import get_db
from app import models, schemas

router = APIRouter()


@router.get("/activity/{activity_id}", response_model=schemas.BalanceResponse)
def calculate_balance(activity_id: int, db: Session = Depends(get_db)):
    """Calculate balance and pro-rata refunds for an activity"""
    # Verify activity exists
    activity = db.query(models.Activity).filter(models.Activity.id == activity_id).first()
    if not activity:
        raise HTTPException(status_code=404, detail="Activity not found")
    
    # Calculate total collection (only verified payments)
    total_collection_result = db.query(func.sum(models.Payment.amount)).filter(
        models.Payment.activity_id == activity_id,
        models.Payment.payment_status == "completed",
        models.Payment.is_verified == True
    ).scalar()
    
    total_collection = total_collection_result if total_collection_result else 0.0
    
    # Calculate total expenses
    total_expenses_result = db.query(func.sum(models.Expense.amount)).filter(
        models.Expense.activity_id == activity_id
    ).scalar()
    
    total_expenses = total_expenses_result if total_expenses_result else 0.0
    
    # Calculate balance
    balance = total_collection - total_expenses
    
    # Get all verified payments
    payments = db.query(models.Payment).filter(
        models.Payment.activity_id == activity_id,
        models.Payment.payment_status == "completed",
        models.Payment.is_verified == True
    ).all()
    
    total_participants = len(payments)
    
    # Calculate pro-rata refund per participant
    per_head_refund = balance / total_participants if total_participants > 0 else 0.0
    
    # Calculate refund for each participant
    participant_refunds = []
    for payment in payments:
        participant_refunds.append(schemas.ParticipantRefund(
            payment_id=payment.id,
            resident_name=payment.resident_name,
            flat_number=payment.flat_number,
            amount_paid=payment.amount,
            refund_amount=per_head_refund
        ))
    
    activity_balance = schemas.ActivityBalance(
        activity_id=activity_id,
        total_collection=total_collection,
        total_expenses=total_expenses,
        balance=balance,
        per_head_refund=per_head_refund,
        total_participants=total_participants
    )
    
    return schemas.BalanceResponse(
        activity=activity_balance,
        participant_refunds=participant_refunds
    )

