import os
import random
import string
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.orm import Session
from authlib.integrations.httpx_client import AsyncOAuth2Client
from jose import jwt
import httpx
from pydantic import BaseModel
from app.database import get_db
from app import models, schemas
from app.auth import create_access_token, ACCESS_TOKEN_EXPIRE_MINUTES, get_current_user

router = APIRouter()

# Google OAuth Configuration
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")
GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET", "")


class GoogleCompleteRequest(BaseModel):
    flat_number: str

# In-memory OTP storage (for development)
# In production, use Redis or a database
otp_storage = {}


def generate_otp(length=6):
    """Generate a random OTP"""
    return ''.join(random.choices(string.digits, k=length))


async def send_otp_sms(phone: str, otp: str):
    """
    Send OTP via SMS
    For development, we'll just store it. In production, integrate with SMS service like Twilio
    """
    # TODO: Integrate with SMS service (Twilio, AWS SNS, etc.)
    print(f"OTP for {phone}: {otp}")  # For development only
    return True


@router.post("/otp/send")
async def send_otp(request: schemas.OTPRequest, db: Session = Depends(get_db)):
    """Send OTP to phone number"""
    phone = request.phone.strip()
    
    # Generate OTP
    otp = generate_otp()
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=10)
    
    # Store OTP in database
    db_otp = models.OTPVerification(
        phone=phone,
        otp=otp,
        expires_at=expires_at,
        verified=False
    )
    db.add(db_otp)
    db.commit()
    
    # Store in memory for quick access (optional)
    otp_storage[phone] = {
        "otp": otp,
        "expires_at": expires_at
    }
    
    # Send OTP via SMS
    await send_otp_sms(phone, otp)
    
    return {"message": "OTP sent successfully", "phone": phone}


@router.post("/otp/verify", response_model=schemas.Token)
async def verify_otp(verify_data: schemas.OTPVerify, db: Session = Depends(get_db)):
    """Verify OTP and create/login user"""
    phone = verify_data.phone.strip()
    
    # Check OTP from database
    db_otp = db.query(models.OTPVerification).filter(
        models.OTPVerification.phone == phone,
        models.OTPVerification.verified == False
    ).order_by(models.OTPVerification.created_at.desc()).first()
    
    if not db_otp:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="OTP not found or already used"
        )
    
    if db_otp.expires_at < datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="OTP has expired"
        )
    
    if db_otp.otp != verify_data.otp:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid OTP"
        )
    
    # Check if user exists
    user = db.query(models.User).filter(models.User.phone == phone).first()
    
    if user:
        # User exists, just login - mark OTP as verified
        db_otp.verified = True
        db.commit()
        
        access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
        access_token = create_access_token(
            data={"sub": str(user.id)}, expires_delta=access_token_expires
        )
        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": user
        }
    else:
        # New user, create account
        if not verify_data.name or not verify_data.flat_number:
            # DON'T mark OTP as verified yet - user needs to provide details
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Name and flat number are required for new users"
            )
        
        # Check if flat number already exists
        existing_user = db.query(models.User).filter(
            models.User.flat_number == verify_data.flat_number
        ).first()
        if existing_user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Flat number already registered"
            )
        
        # Mark OTP as verified and create new user
        db_otp.verified = True
        
        new_user = models.User(
            name=verify_data.name,
            flat_number=verify_data.flat_number,
            phone=phone,
            email=verify_data.email,
            auth_method="otp"
        )
        db.add(new_user)
        db.commit()
        db.refresh(new_user)
        
        # Generate token
        access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
        access_token = create_access_token(
            data={"sub": str(new_user.id)}, expires_delta=access_token_expires
        )
        
        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": new_user
        }


@router.post("/google", response_model=schemas.Token)
async def google_auth(auth_data: schemas.GoogleAuthRequest, db: Session = Depends(get_db)):
    """Authenticate with Google OAuth"""
    if not GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Google OAuth not configured"
        )
    
    try:
        # Verify Google ID token
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"https://www.googleapis.com/oauth2/v3/tokeninfo?id_token={auth_data.id_token}"
            )
            if response.status_code != 200:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid Google token"
                )
            
            google_data = response.json()
            
            # Verify client ID
            if google_data.get("aud") != GOOGLE_CLIENT_ID:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid Google client ID"
                )
            
            google_id = google_data.get("sub")
            email = google_data.get("email")
            name = google_data.get("name", "")
            picture = google_data.get("picture", "")
            
            if not google_id:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid Google token data"
                )
            
            # Check if user exists by Google ID
            user = db.query(models.User).filter(models.User.google_id == google_id).first()
            
            if not user:
                # Check if user exists by email
                if email:
                    user = db.query(models.User).filter(models.User.email == email).first()
                
                if user:
                    # Update existing user with Google ID
                    user.google_id = google_id
                    if not user.name:
                        user.name = name
                    db.commit()
                    db.refresh(user)
                else:
                    # For new Google users, create a temporary user without flat_number
                    # They'll need to complete registration
                    new_user = models.User(
                        name=name,
                        flat_number="",  # Will be set later
                        phone="",  # Not available from Google
                        email=email,
                        google_id=google_id,
                        auth_method="google"
                    )
                    db.add(new_user)
                    db.commit()
                    db.refresh(new_user)
                    user = new_user
                    
                    # Return special response indicating flat_number needed
                    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
                    access_token = create_access_token(
                        data={"sub": str(user.id)}, expires_delta=access_token_expires
                    )
                    
                    return {
                        "access_token": access_token,
                        "token_type": "bearer",
                        "user": user,
                        "requires_flat_number": True
                    }
            
            # Generate token
            access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
            access_token = create_access_token(
                data={"sub": str(user.id)}, expires_delta=access_token_expires
            )
            
            return {
                "access_token": access_token,
                "token_type": "bearer",
                "user": user
            }
            
    except httpx.HTTPError:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to verify Google token"
        )


@router.post("/google/complete", response_model=schemas.Token)
def complete_google_signup(
    request: GoogleCompleteRequest,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Complete Google signup with flat number"""
    # Check if flat number already exists
    existing_user = db.query(models.User).filter(
        models.User.flat_number == request.flat_number,
        models.User.id != current_user.id
    ).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Flat number already registered"
        )
    
    # Update user with flat number
    current_user.flat_number = request.flat_number
    db.commit()
    db.refresh(current_user)
    
    # Return token
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": str(current_user.id)}, expires_delta=access_token_expires
    )
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": current_user
    }


@router.get("/me", response_model=schemas.UserResponse)
def get_current_user_info(current_user: models.User = Depends(get_current_user)):
    """Get current logged-in user information"""
    return current_user


@router.put("/persona", response_model=schemas.UserResponse)
def update_persona(
    persona_update: schemas.PersonaUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Update user persona (user or organizer)"""
    if persona_update.persona not in ["user", "organizer"]:
        raise HTTPException(
            status_code=400,
            detail="Persona must be either 'user' or 'organizer'"
        )
    
    current_user.persona = persona_update.persona
    db.commit()
    db.refresh(current_user)
    return current_user

