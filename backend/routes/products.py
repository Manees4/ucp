from fastapi import APIRouter
from typing import List

router = APIRouter(prefix="/api/products", tags=["products"])

MOCK_PRODUCTS = [
    {
        "id": "p1",
        "name": "Wireless Noise-Canceling Headphones",
        "description": "Premium over-ear headphones with active noise cancellation and 30-hour battery life.",
        "price": 24999,
        "image": "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&q=80"
    },
    {
        "id": "p2",
        "name": "Smart Watch Series 8",
        "description": "Advanced health tracking, water resistant, and seamless smartphone integration.",
        "price": 32900,
        "image": "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500&q=80"
    },
    {
        "id": "p3",
        "name": "Minimalist Leather Backpack",
        "description": "Handcrafted genuine leather backpack perfect for daily commute and travel.",
        "price": 12500,
        "image": "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=500&q=80"
    },
    {
        "id": "p4",
        "name": "Mechanical Gaming Keyboard",
        "description": "RGB backlit mechanical keyboard with tactile switches for precision typing and gaming.",
        "price": 9999,
        "image": "https://images.unsplash.com/photo-1595113316349-9fa4eb24f884?w=500&q=80"
    }
]

@router.get("/")
async def get_products():
    return MOCK_PRODUCTS

@router.get("/{product_id}")
async def get_product(product_id: str):
    for p in MOCK_PRODUCTS:
        if p["id"] == product_id:
            return p
    return {"error": "Product not found"}
