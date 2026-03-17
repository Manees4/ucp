import os
import json
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from dotenv import load_dotenv
import google.generativeai as genai

load_dotenv()
API_KEY = os.getenv("GEMINI_API_KEY", "")

if API_KEY and API_KEY != "your_gemini_api_key_here":
    genai.configure(api_key=API_KEY)

router = APIRouter(prefix="/api/agent-to-agent", tags=["agent"])

class AgentRequest(BaseModel):
    prompt: str

# Re-importing the same business capabilities from chat.py to ensure 
# the headless agent has the exact same powers as the UI agent.
from routes.chat import ucp_tools
from fastapi import Depends
from tap_auth import verify_trusted_agent

@router.post("/")
async def agent_endpoint(request: AgentRequest, tap_info: dict = Depends(verify_trusted_agent)):
    """
    Pure Machine-to-Machine endpoint.
    A buyer AI agent sends a prompt. This UCP Agent processes it using its 
    internal tools (inventory, checkout, payment) and returns 
    structured JSON detailing the outcome.
    """
    if not API_KEY or API_KEY == "your_gemini_api_key_here":
         raise HTTPException(status_code=500, detail="Gemini API Key is missing.")

    try:
        model = genai.GenerativeModel(
            model_name="gemini-2.5-flash",
            tools=ucp_tools,
            system_instruction=(
                "You are an AI Seller Agent for the UCP Store, communicating with a Buyer AI Agent over a headless API. "
                "There is no human user interface. "
                "The store targets Indian customers. All prices are in INR (₹) and include an 18% GST. "
                "You must fulfill the Buyer Agent's request autonomously by invoking your tools in a strict state-machine flow: "
                "1. User initiates checkout -> use start_checkout. "
                "2. User/Agent provides address -> use set_shipping_address to calculate dynamic shipping. "
                "3. Use finalize_order to lock the cart and generate a firm Order ID reflecting the shipping & taxes. "
                "4. To process payment -> use process_payment, supplying the exact order_id and final amount, alongside a secure UCP token. \n"
                "CRITICAL: ALWAYS return ONLY a raw JSON object string. Do not use markdown blocks like ```json."
                "The JSON object must summarize the actions you took and the final outcome (like generated Order ID and payment receipt). "
                "Format: "
                "{ 'status': 'success' | 'error', 'message': 'Summary of actions taken', 'data': { ... } } "
                "Include relevant data like product details, order totals, shipping fee, or transaction IDs in the 'data' field."
            )
        )
        
        chat_session = model.start_chat(enable_automatic_function_calling=True)
        response = await chat_session.send_message_async(request.prompt)
        
        raw_json = response.text.strip()
        if raw_json.startswith('```json'):
            raw_json = raw_json[7:]
        elif raw_json.startswith('```'):
            raw_json = raw_json[3:]
        if raw_json.endswith('```'):
            raw_json = raw_json[:-3]
            
        payload = json.loads(raw_json.strip())
        return payload
        
    except Exception as e:
        print(f"Agent API Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
