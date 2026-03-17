from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter(prefix="/.well-known", tags=["discovery"])

@router.get("/ucp-profile.json")
async def get_ucp_profile():
    """
    Returns the UCP (Universal Checkout Protocol) Merchant Profile.
    This allows external AI agents to programmatically discover this store's 
    capabilities, supported endpoints, and payment handler configurations.
    """
    profile = {
        "version": "1.0.0",
        "merchant": {
            "name": "UCP eCommerce Agent Demo",
            "description": "A fully-featured demo store supporting Visa TAP and UCP standard capabilities.",
            "url": "http://localhost:5174"
        },
        "capabilities": {
            "cart_operations": True,
            "dynamic_pricing": False,
            "shipping_negotiation": False,
            "human_in_the_loop": False,
            "order_status_tracking": False
        },
        "endpoints": {
            "m2m_agent_api": "/api/agent-to-agent/"
        },
        "security": {
            "authentication_protocol": "Visa Trusted Agent Protocol (TAP)",
            "signature_algorithm": "Ed25519",
            "message_signatures_required": True,
        },
        "payment_handlers": [
            {
                "id": "visa",
                "name": "Visa Handler",
                "supported_methods": ["credit_card"],
                "endpoint": "/api/payment/visa"
            }
        ]
    }
    return profile
