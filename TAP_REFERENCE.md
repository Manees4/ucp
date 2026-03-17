# Visa Trusted Agent Protocol (TAP) Integration Reference

## Overview
This project integrates Visa's **Trusted Agent Protocol (TAP)** to authenticate machine-to-machine AI agent communication. The protocol ensures that incoming API requests originate from a verified, Visa-approved AI agent by using HTTP Message Signatures (RFC 9421) and Ed25519 cryptography.

## How it is Implemented
The authentication logic is fully contained within `backend/tap_auth.py` and is exposed as a reusable FastAPI dependency called `verify_trusted_agent`.

When a request reaches a protected endpoint (like `/api/agent-to-agent/`), the middleware performs the following validations:
1. **Header Parsing**: Inspects the `Signature` and `Signature-Input` headers from the HTTP request.
2. **Field Validation**: Verifies the presence of required fields (`keyid`, `created`, `expires`, `nonce`, `tag`, and `alg`).
3. **Timestamp Validation**: Ensures the signature was created recently and that the validity window (`expires` - `created`) is no more than 8 minutes to prevent replay attacks.
4. **Key Fetching**: Securely fetches Visa's public JWKS from `https://mcp.visa.com/.well-known/jwks` using the provided `keyid` (this is cached for 1 hour to optimize performance).
5. **Cryptographic Verification**: Reconstructs the exact `signature_base` string based on Visa specifications and uses the `cryptography` Python library to verify the Ed25519 signature payload.

If any check fails, the backend immediately rejects the request with a `401 Unauthorized` HTTP error.

## Protecting New Endpoints
To protect any future endpoints in this project, simply inject the `verify_trusted_agent` dependency into the FastAPI route:

```python
from fastapi import APIRouter, Depends
from tap_auth import verify_trusted_agent

router = APIRouter()

@router.post("/your-secure-agent-endpoint")
async def secure_endpoint(data: dict, tap_info: dict = Depends(verify_trusted_agent)):
    # The request is now cryptographically authenticated. 
    # tap_info contains extracted details: {"tag": "agent-browser-auth", "keyid": "..."}
    return {"message": "Authenticated successfully!"}
```

## How to Construct Signatures (Client/Agent side)
If you are developing the client AI agent that needs to call this API, you must generate a private/public Ed25519 key pair, register the public key with Visa, and sign requests using standard HTTP Message Signatures. 

An active code example demonstrating exactly how to construct the signature base string and headers in Python can be found in `backend/test_tap.py`. 

### Required Headers:
* **`Signature-Input`**: Must define the signature parameters. 
  * Example: `sig2=("@authority" "@path"); created=1735689600; keyid="your_key_id"; alg="Ed25519"; expires=1735693200; nonce="unique-nonce-string"; tag="agent-browser-auth"`
* **`Signature`**: The Base64 encoded result of signing the strictly formatted Signature Base String.
  * Example: `sig2=:Base64EncodedSignatureString=:`

### Required Tags:
The `tag` field inside `Signature-Input` must be exactly one of the following:
* `agent-browser-auth`
* `agent-payer-auth`

## Why TAP is Not Applied to the Human Chat Agent
The Visa Trusted Agent Protocol is exclusively a **Machine-to-Machine (M2M)** authentication standard. It is designed to verify that an automated, background AI crawler or agent (such as an AI shopping assistant) is authorized by Visa.

For this reason, TAP is applied to the headless `/api/agent-to-agent/` endpoint. 

It is **not** applied to the `/ws/chat` WebSocket endpoint for the following reasons:
1. **Identity**: The chat UI is meant for human users interacting via a browser. Humans do not possess the cryptographic private keys required to generate an Ed25519 HTTP Message Signature.
2. **Technical Limitations**: Browser WebSockets do not easily support injecting custom HTTP headers (like `Signature` and `Signature-Input`) during the initial connection handshake.

If an external, third-party AI Agent wants to interact with this application's AI capabilities, it must use the `/api/agent-to-agent/` REST endpoint, which shares the same underlying Gemini AI logic but acts over standard HTTP and requires the TAP signature.

## Secret Management (No `.env` Secrets Required)
A major architectural advantage of the Visa Trusted Agent Protocol is that it uses **Asymmetric Cryptography** (Ed25519). 

Because of this, your UCP Merchant backend **does not need to store any TAP-related secret keys** in its `.env` file:
1. **The Client (AI Agent)** holds the highly sensitive Private Key on their own servers and uses it to sign the HTTP requests.
2. **The Server (You)** only sees a `keyid` in the request header. It dynamically fetches the corresponding **Public Key** from Visa's official JWKS endpoint (`mcp.visa.com`).
3. Your server uses this safely-sharable Public Key to mathematically verify the signature. 

You never possess or store the secrets used to generate the signature, eliminating a massive vector for leaked credentials.
