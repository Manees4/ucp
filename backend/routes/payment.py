from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/payment", tags=["payment"])

class VisaTokenPaymentRequest(BaseModel):
    network_token: str = Field(..., description="UCP Secure Payment Token (e.g., Visa Network Token)")
    cryptogram: str = Field(..., description="Transaction cryptogram (TAVV/CAVV) for authentication")
    amount: float = Field(..., description="Amount to charge")

@router.post("/visa")
async def process_visa_payment(payment: VisaTokenPaymentRequest):
    # Mock Token Validation 
    # In UCP, merchants do NOT handle raw PANs. We expect a secure token.
    
    token_clean = payment.network_token.strip()
    
    if not token_clean.startswith("tok_"):
        raise HTTPException(
            status_code=400, 
            detail="Invalid UCP Token format. Mock tokens should start with 'tok_'."
        )
        
    if not payment.cryptogram:
         raise HTTPException(
            status_code=400, 
            detail="Missing cryptographic authentication (cryptogram)."
        )

    # In a real app, here you would integrate with the actual Visa Payment Handler API
    # e.g., using Visa Direct or CyberSource APIs.
    
    return {
        "status": "success",
        "message": "Payment processed successfully via Mock Visa Handler",
        "transaction_id": "VMD-849204-1029",
        "amount_charged": payment.amount
    }
