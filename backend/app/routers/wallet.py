from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app import models, schemas
from app.auth import get_current_user

router = APIRouter()


@router.get("/balance", response_model=schemas.WalletBalanceResponse)
def get_wallet_balance(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Get current user's wallet balance and transaction history"""
    transactions = db.query(models.WalletTransaction).filter(
        models.WalletTransaction.user_id == current_user.id
    ).order_by(models.WalletTransaction.created_at.desc()).limit(50).all()
    
    return {
        "balance": current_user.wallet_balance,
        "transactions": transactions
    }


@router.get("/transactions", response_model=List[schemas.WalletTransactionResponse])
def get_wallet_transactions(
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Get wallet transaction history"""
    transactions = db.query(models.WalletTransaction).filter(
        models.WalletTransaction.user_id == current_user.id
    ).order_by(models.WalletTransaction.created_at.desc()).offset(skip).limit(limit).all()
    
    return transactions


@router.post("/conclude-activity", response_model=schemas.ConcludeActivityResponse)
def conclude_activity(
    request: schemas.ConcludeActivityRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """
    Conclude an activity and distribute remaining balance as credits to participants.
    Only the organizer (any authenticated user for now) can conclude an activity.
    """
    # Get activity
    activity = db.query(models.Activity).filter(
        models.Activity.id == request.activity_id
    ).first()
    
    if not activity:
        raise HTTPException(status_code=404, detail="Activity not found")
    
    if activity.is_concluded:
        raise HTTPException(status_code=400, detail="Activity has already been concluded")
    
    # Get all verified payments for this activity
    payments = db.query(models.Payment).filter(
        models.Payment.activity_id == request.activity_id,
        models.Payment.payment_status == "completed",
        models.Payment.is_verified == True
    ).all()
    
    if not payments:
        raise HTTPException(status_code=400, detail="No verified payments found for this activity")
    
    # Calculate totals
    total_collection = sum(p.amount for p in payments)
    
    # Get total expenses
    expenses = db.query(models.Expense).filter(
        models.Expense.activity_id == request.activity_id
    ).all()
    total_expenses = sum(e.amount for e in expenses)
    
    # Calculate balance (surplus to distribute)
    balance = total_collection - total_expenses
    
    if balance <= 0:
        # No surplus to distribute
        activity.is_concluded = True
        activity.concluded_at = datetime.now(timezone.utc)
        db.commit()
        
        return {
            "message": "Activity concluded. No surplus to distribute.",
            "total_collection": total_collection,
            "total_expenses": total_expenses,
            "balance": balance,
            "refunds_distributed": 0,
            "refund_per_person": 0
        }
    
    # Calculate total participants (sum of number_of_people across all payments)
    total_participants = sum(p.number_of_people for p in payments)
    
    # Calculate refund per person
    refund_per_person = balance / total_participants if total_participants > 0 else 0
    
    # Distribute refunds as credits to users who have accounts
    refunds_distributed = 0
    
    for payment in payments:
        if payment.user_id:
            # Calculate refund for this payment (based on number of people)
            refund_amount = refund_per_person * payment.number_of_people
            
            if refund_amount > 0:
                # Get user
                user = db.query(models.User).filter(
                    models.User.id == payment.user_id
                ).first()
                
                if user:
                    # Add credits to wallet
                    user.wallet_balance += refund_amount
                    
                    # Create wallet transaction
                    transaction = models.WalletTransaction(
                        user_id=user.id,
                        activity_id=activity.id,
                        transaction_type="credit",
                        amount=refund_amount,
                        description=f"Refund from {activity.name}",
                        balance_after=user.wallet_balance
                    )
                    db.add(transaction)
                    refunds_distributed += 1
    
    # Mark activity as concluded
    activity.is_concluded = True
    activity.concluded_at = datetime.now(timezone.utc)
    
    db.commit()
    
    return {
        "message": f"Activity concluded. Refunds distributed to {refunds_distributed} participants.",
        "total_collection": total_collection,
        "total_expenses": total_expenses,
        "balance": balance,
        "refunds_distributed": refunds_distributed,
        "refund_per_person": refund_per_person
    }


@router.post("/add-credits")
def add_credits_to_user(
    user_id: int,
    amount: float,
    description: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """
    Admin endpoint to manually add credits to a user's wallet.
    In production, this should be restricted to admin users only.
    """
    user = db.query(models.User).filter(models.User.id == user_id).first()
    
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be positive")
    
    # Add credits
    user.wallet_balance += amount
    
    # Create transaction
    transaction = models.WalletTransaction(
        user_id=user.id,
        transaction_type="credit",
        amount=amount,
        description=description,
        balance_after=user.wallet_balance
    )
    db.add(transaction)
    db.commit()
    
    return {
        "message": f"Added ₹{amount} credits to {user.name}'s wallet",
        "new_balance": user.wallet_balance
    }




