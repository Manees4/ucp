import re
import time
import httpx
from fastapi import Request, HTTPException, Security
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey
from cryptography.exceptions import InvalidSignature
import base64

# Cache Visa JWKS to avoid frequent external calls (~ 1 hr TTL)
VISA_JWKS_URL = "https://mcp.visa.com/.well-known/jwks"
_jwks_cache = {}
_jwks_cache_time = 0
JWKS_CACHE_TTL = 3600 

async def get_visa_public_keys():
    """Fetch and cache Visa public keys from the JWKS endpoint."""
    global _jwks_cache_time, _jwks_cache
    now = time.time()
    
    if _jwks_cache and (now - _jwks_cache_time) < JWKS_CACHE_TTL:
        return _jwks_cache
        
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(VISA_JWKS_URL)
            response.raise_for_status()
            keys = response.json().get("keys", [])
            _jwks_cache = {key["kid"]: key for key in keys}
            _jwks_cache_time = now
            return _jwks_cache
    except Exception as e:
        print(f"Error fetching Visa JWKS: {e}")
        # Return whatever we had cached previously, if available, or empty
        return _jwks_cache or {}

def _parse_signature_input(sig_input: str):
    """
    Parses the Signature-Input header value, e.g.:
    sig2=("@authority" "@path"); created=1735689600; keyid="..."; alg="Ed25519"; ...
    Returns a dictionary of the parameters.
    """
    params = {}
    
    # Simple regex to split out key="value" or key=value pairs after the initial sig2=(...) part
    # Assumes sig2/sig1 is the main signature identifier
    # Using a slightly robust split to handle quotes
    parts = sig_input.split(";")
    for part in parts:
        part = part.strip()
        if not part:
            continue
            
        if part.startswith("sig") and "=" in part:
             # handle sigX=("@authority" "@path")
             name, val = part.split("=", 1)
             params["signature_name"] = name
             params["covered_components"] = val
        else:
            if "=" in part:
                k, v = part.split("=", 1)
                # Remove surrounding quotes if present
                v = v.strip('"')
                params[k.strip()] = v
    return params

def _parse_signature(sig_header: str, sig_name: str):
    """
    Parses the actual Signature header value, e.g.:
    sig2=:jdq0SqOwHdyHr9+r5jw3iYZH...==:
    Returns the base64 signature string.
    """
    # Look for the sig_name=:signature_base64: format
    match = re.search(f"{sig_name}=:([^:]+):", sig_header)
    if match:
        return match.group(1)
    
    # Fallback: if it's just the base64 string directly (less strict parsing)
    if "=" not in sig_header and ":" not in sig_header:
         return sig_header.strip()
         
    return None

def _base64url_decode(b64url_str: str) -> bytes:
    """Decodes standard base64url to bytes"""
    padding = "=" * (4 - (len(b64url_str) % 4))
    return base64.urlsafe_b64decode(b64url_str + padding)

async def verify_trusted_agent(request: Request):
    """
    FastAPI Dependency to verify the incoming HTTP request has a valid 
    Visa Trusted Agent Protocol signature.
    """
    sig_input_header = request.headers.get("Signature-Input")
    sig_header = request.headers.get("Signature")
    
    if not sig_input_header or not sig_header:
        raise HTTPException(status_code=401, detail="Missing Trusted Agent headers (Signature or Signature-Input)")

    # 1. Parse Signature-Input
    parsed_input = _parse_signature_input(sig_input_header)
    
    required_fields = ["created", "expires", "keyid", "nonce", "tag", "alg"]
    for field in required_fields:
        if field not in parsed_input:
            raise HTTPException(status_code=401, detail=f"Missing required Signature-Input field: {field}")
            
    # Check tag
    tag = parsed_input.get("tag")
    if tag not in ["agent-browser-auth", "agent-payer-auth"]:
         raise HTTPException(status_code=401, detail="Invalid tag in Signature-Input")
         
    # Check algorithm
    alg = parsed_input.get("alg")
    if alg != "Ed25519":
         raise HTTPException(status_code=401, detail="Unsupported signature algorithm. Expected Ed25519")

    # 2. Validate Timestamps
    try:
        created = int(parsed_input["created"])
        expires = int(parsed_input["expires"])
    except ValueError:
        raise HTTPException(status_code=401, detail="Invalid timestamp format")
        
    current_time = int(time.time())
    
    if (expires - created) > 480: # 8 minutes = 480 seconds
        raise HTTPException(status_code=401, detail="Expiration interval too large (max 8 minutes)")
        
    if current_time > expires:
        raise HTTPException(status_code=401, detail="Signature expired")
        
    # Strictly speaking, created shouldn't be too far in the future
    # We allow a small clock skew (e.g. 60s)
    if current_time < (created - 60):
        raise HTTPException(status_code=401, detail="Signature created timestamp is in the future")

    # 3. Retrieve Public Key
    keyid = parsed_input["keyid"]
    jwks = await get_visa_public_keys()
    
    if not isinstance(jwks, dict):
        raise HTTPException(status_code=500, detail="Invalid JWKS format retrieved")

    if keyid not in jwks:
         raise HTTPException(status_code=401, detail=f"Public key for keyid '{keyid}' not found")
         
    visa_key = jwks[keyid]
    if visa_key.get("kty") != "OKP" or visa_key.get("crv") != "Ed25519" or "x" not in visa_key:
         raise HTTPException(status_code=401, detail="Invalid key type or missing public key data from JWKS")
         
    # Decode the x coordinate (base64url)
    try:
        public_key_bytes = _base64url_decode(visa_key["x"])
        public_key = Ed25519PublicKey.from_public_bytes(public_key_bytes)
    except Exception as e:
        raise HTTPException(status_code=401, detail=f"Error parsing public key: {e}")

    # 4. Construct Signature Base
    host = request.headers.get("host", "")
    path = request.url.path
    
    # We reconstruct the 'sig2=(...)' part identically to as provided
    # Format per Visa specs
    # Note: RFC 9421 specifies how the base string should be constructed exactly.
    # We emulate the Visa Sample Code format:
    
    # In rigorous HTTP Message Signatures, the signature base covers precisely 
    # what is specified in 'covered_components'.
    # Here is the standard way Visa builds it:
    
    sig_params = parsed_input.get("covered_components", '("@authority" "@path")')
    
    signature_base = (
        f"\"@authority\": {host}\n"
        f"\"@path\": {path}\n"
        f"\"@signature-params\": {parsed_input.get('signature_name', 'sig2')}={sig_params};"
        f"created={created};"
        f"keyid=\"{keyid}\";"
        f"expires={expires};"
        f"nonce=\"{parsed_input['nonce']}\";"
        f"tag=\"{tag}\""
    )
    
    # Note on format, the sample gives:
    # "authority: example.com\n@path: /example-product\n\"@signature-params\": "
    # We will adjust exactly to match the sample string format from Visa specs
    # "authority: example.com\n@path: /example.html\n\"@signature-params\": sig2=(\"@authority\" \"@path\");created=X..."
    
    authority_line = f"authority: {host}\n" if not request.url.port else f"authority: {host}\n"
    # Actually, from the doc: authority: example.com\n @path: /example-product\n
    
    # Precise construction based on Visa docs 'Result String':
    sig_base_str = (
        f"authority: {host}\n"
        f"@path: {path}\n"
        f"\"@signature-params\": {parsed_input.get('signature_name', 'sig2')}={sig_params};"
        f"created={created};"
        f"keyid=\"{keyid}\";"
        f"expires={expires};"
        f"nonce=\"{parsed_input['nonce']}\";"
        f"tag=\"{tag}\""
    )

    # 5. Extract Signature and Verify
    sig_name = parsed_input.get("signature_name", "sig2")
    encoded_signature = _parse_signature(sig_header, sig_name)
    
    if not encoded_signature:
         raise HTTPException(status_code=401, detail="Malformed Signature header")
         
    try:
        # Standard base64 decoding for the signature
        signature_bytes = base64.b64decode(encoded_signature)
    except Exception:
         raise HTTPException(status_code=401, detail="Invalid base64 signature encoding")

    try:
        public_key.verify(signature_bytes, sig_base_str.encode("utf-8"))
    except InvalidSignature:
        raise HTTPException(status_code=401, detail="Invalid signature")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Verification error: {e}")

    # If verification passes, allow request to continue
    return {"tag": tag, "keyid": keyid}
