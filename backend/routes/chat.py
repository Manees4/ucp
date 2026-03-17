import os
import json
import asyncio
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from dotenv import load_dotenv
import google.generativeai as genai

load_dotenv()
API_KEY = os.getenv("GEMINI_API_KEY", "")

if API_KEY and API_KEY != "your_gemini_api_key_here":
    genai.configure(api_key=API_KEY)

router = APIRouter(prefix="/ws", tags=["chat"])

# --- Define Business Capabilities (Tools) ---

def get_products():
    """Retrieve the list of available products in the store."""
    from routes.products import MOCK_PRODUCTS
    return [
        {"id": p["id"], "name": p["name"], "description": p.get("description", ""), "price": p["price"], "image": p.get("image", "")} 
        for p in MOCK_PRODUCTS
    ]

def start_checkout(items: list[str]):
    """
    Initialize a checkout session with the given product IDs. 
    Args:
        items: List of product IDs to checkout.
    """
    from routes.products import MOCK_PRODUCTS
    total = 0
    full_items = []
    
    for item_id in items:
        for p in MOCK_PRODUCTS:
            if p["id"] == item_id:
                total += p["price"]
                full_items.append(p)
                break
    
    # 18% GST (inclusive)
    # Total = Base + (Base * 0.18) -> Total = Base * 1.18 -> Total/1.18 = Base
    taxable_amount = total / 1.18
    tax_amount = total - taxable_amount
    
    return {
        "status": "checkout_initialized", 
        "total_amount": round(total, 2), 
        "tax_amount": round(tax_amount, 2),
        "items_count": len(items),
        "items": full_items
    }

def update_checkout(items: list[str]):
    """
    Update an existing checkout session with a new list of product IDs.
    Args:
        items: The new complete list of product IDs for the checkout.
    """
    from routes.products import MOCK_PRODUCTS
    total = 0
    full_items = []
    for item_id in items:
        for p in MOCK_PRODUCTS:
            if p["id"] == item_id:
                total += p["price"]
                full_items.append(p)
                break
    
    taxable_amount = total / 1.18
    tax_amount = total - taxable_amount
                
    return {
        "status": "checkout_updated", 
        "total_amount": round(total, 2), 
        "tax_amount": round(tax_amount, 2),
        "items_count": len(items),
        "items": full_items
    }

def set_shipping_address(address: str):
    """
    Set the shipping address for the current checkout and calculate the dynamic shipping fee.
    Args:
        address: The geographic shipping address (e.g., 'Delhi', 'Mumbai', 'Kerala').
    """
    # Mock dynamic shipping calculation
    address_lower = address.lower()
    fee = 0
    if "delhi" in address_lower or "ncr" in address_lower:
        fee = 50.0  # Local/cheaper shipping
    elif "mumbai" in address_lower or "maharashtra" in address_lower:
        fee = 100.0
    else:
        fee = 200.0 # Rest of India / generic
        
    return {
        "status": "success",
        "action": "shipping_set",
        "address_saved": address,
        "shipping_fee_inr": fee,
        "message": f"Shipping fee to {address} calculated as ₹{fee}"
    }

def finalize_order(item_subtotal: float, shipping_fee: float, tax_amount: float, discount_amount: float = 0.0):
    """
    Lock the cart and transition it into a finalized 'Order' intent before payment.
    Args:
        item_subtotal: The total base price of items.
        shipping_fee: The calculated shipping fee.
        tax_amount: The calculated GST tax.
        discount_amount: Any applied discount amount.
    """
    import uuid
    # Calculate strict final total
    final_total = (item_subtotal + shipping_fee + tax_amount) - discount_amount
    
    # Generate mock immutable order ID
    order_id = f"UCP-ORD-{str(uuid.uuid4())[:8].upper()}"
    
    return {
        "status": "order_locked",
        "order_id": order_id,
        "final_payable_amount": round(final_total, 2),
        "message": f"Order {order_id} generated and locked. Ready for payment of ₹{round(final_total, 2)}."
    }

def apply_discount(code: str, total: float):
    """
    Apply a discount code to a checkout total.
    Args:
        code: The discount code to apply (e.g., 'SAVE10', 'UCP20').
        total: The current checkout total amount.
    """
    code = code.upper()
    discount = 0
    if code == 'SAVE10':
        discount = total * 0.10
    elif code == 'UCP20':
        discount = total * 0.20
        
    if discount > 0:
        return {
            "status": "success",
            "message": f"Discount code {code} applied successfully.",
            "original_total": total,
            "discount_amount": discount,
            "new_total": total - discount
        }
    else:
        return {
            "status": "error",
            "message": "Invalid or expired discount code."
        }

def process_payment(order_id: str, amount: float, method: str = "Visa", network_token: str = "tok_mock123", cryptogram: str = "crypto_mock_xyz"):
    """
    Process a UCP payment for a locked Order ID using a secure payment token.
    Args:
        order_id: The locked UCP Order ID generated from finalize_order.
        amount: The exact final_payable_amount.
        method: The payment handler method (e.g., 'Visa').
        network_token: The UCP secure payment token/cryptogram. Must start with 'tok_'.
        cryptogram: The 3D Secure / TAVV cryptogram for authorization.
    """
    if not order_id.startswith("UCP-ORD-"):
         return {"status": "error", "message": "Invalid Order ID. Must finalize order first."}
         
    # Simulate payment processing via the Mock UCP Visa handler logic
    if method.lower() != "visa":
        return {"status": "error", "message": f"Payment method {method} is not supported. Please use Visa."}
        
    if not network_token.startswith("tok_"):
        return {"status": "error", "message": "Invalid token. Must be a UCP secure token starting with 'tok_'."}
        
    return {
        "status": "success",
        "message": f"Payment of ₹{amount:.2f} for Order {order_id} processed successfully via {method}.",
        "transaction_id": "VMD-849204-1029",
        "receipt": f"Receipt for ₹{amount:.2f}"
    }

# Map tools for Gemini
ucp_tools = [get_products, start_checkout, update_checkout, set_shipping_address, finalize_order, apply_discount, process_payment]

@router.websocket("/chat")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    
    if not API_KEY or API_KEY == "your_gemini_api_key_here":
        welcome_msg = {
            "type": "error",
            "text": "Gemini API Key is missing. Please add your GEMINI_API_KEY to backend/.env and restart the server to enable the real AI agent."
        }
        await websocket.send_text(json.dumps(welcome_msg))
        await websocket.close()
        return

    try:
        model = genai.GenerativeModel(
            model_name="gemini-2.5-flash",
            tools=ucp_tools,
            system_instruction=(
                "You are an AI Assistant for the UCP Store. Your goal is to help users discover products, "
                "start or update the checkout process, apply discounts, calculate shipping, lock orders, and process payments using your tools. "
                "The store targets Indian customers. All prices are in INR (₹) and include an 18% GST. "
                "When coordinating a purchase, you MUST mandate this strict flow: "
                "1. User initiates checkout -> use start_checkout. "
                "2. User provides address -> use set_shipping_address to calculate dynamic shipping. "
                "3. Use finalize_order to lock the cart and generate a firm Order ID reflecting the shipping & taxes. "
                "4. When the user says 'Pay' or instructs payment -> use process_payment, supplying the exact order_id and final amount, alongside a mock UCP token starting with 'tok_'. \n"
                "If the user wants to modify their items, use update_checkout with the specific updated full list of items they want (removing the omitted item). "
                "If they have a discount code, use apply_discount. \n"
                "CRITICAL: You MUST ALWAYS return ONLY a raw JSON object string. Do not use markdown blocks like ```json. Just return the raw JSON braces. "
                "The JSON object must have this format: "
                "{ 'text': 'Your message in markdown', 'ui_type': 'text' | 'product_list' | 'checkout', 'products': [{id, name, description, price, image}], 'checkout': {status, order_id, total_amount, tax_amount, shipping_fee, items_count, items: [{id, name, price, image}]} }. "
                "Set 'ui_type' to 'product_list' if you are showing products to the user. "
                "Set 'ui_type' to 'checkout' if a checkout session is active, updated, or finalized. "
                "Set 'ui_type' to 'text' for general conversation. "
                "Populate the 'products' or 'checkout' fields respectively when applicable based on what the tools returned. Include order_id and shipping_fee in checkout UI when available."
            )
        )
        
        # Setting enable_automatic_function_calling=True makes the Python SDK execute the tool logic when Gemini requests it.
        chat_session = model.start_chat(enable_automatic_function_calling=True)
        
        welcome_msg = {
            "type": "agent",
            "text": "Welcome to the UCP Store! I'm powered by Gemini and connected to our store's live data. I can help you discover products, invoke checkout, and apply discounts. How can I assist you today?",
            "ui_type": "text"
        }
        await websocket.send_text(json.dumps(welcome_msg))

        while True:
            data = await websocket.receive_text()
            
            try:
                response = await chat_session.send_message_async(data)
                
                try:
                    # Clean potential markdown formatting
                    raw_json = response.text.strip()
                    if raw_json.startswith('```json'):
                        raw_json = raw_json[7:]
                    elif raw_json.startswith('```'):
                        raw_json = raw_json[3:]
                    if raw_json.endswith('```'):
                        raw_json = raw_json[:-3]
                        
                    payload = json.loads(raw_json.strip())
                except Exception as e:
                    print(f"Failed to parse JSON from Gemini: {response.text}")
                    payload = {"text": response.text, "ui_type": "text"}
                
                await websocket.send_text(json.dumps({
                    "type": "agent",
                    **payload
                }))
            except Exception as e:
                print(f"Gemini API Error: {e}")
                await websocket.send_text(json.dumps({
                    "type": "error",
                    "text": f"Error fulfilling request: {str(e)}"
                }))

    except WebSocketDisconnect:
        print("Client disconnected")
