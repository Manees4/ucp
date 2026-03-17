import pytest
import time
import base64
from fastapi.testclient import TestClient
from main import app
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from tap_auth import _jwks_cache
import tap_auth

client = TestClient(app)

# Generate a mock Ed25519 key pair for testing
private_key = Ed25519PrivateKey.generate()
public_key = private_key.public_key()
public_bytes = public_key.public_bytes_raw()
# Base64url encode the raw bytes
x_b64url = base64.urlsafe_b64encode(public_bytes).decode('utf-8').rstrip("=")

MOCK_KEY_ID = "test_key_123"

@pytest.fixture(autouse=True)
def mock_jwks():
    """Inject our mock public key into the JWKS cache so verification passes without network calls"""
    tap_auth._jwks_cache = {
        MOCK_KEY_ID: {
            "kty": "OKP",
            "crv": "Ed25519",
            "kid": MOCK_KEY_ID,
            "x": x_b64url
        }
    }
    tap_auth._jwks_cache_time = time.time()
    yield
    tap_auth._jwks_cache = {}

def create_valid_signature_headers(path: str, host: str, tag: str = "agent-browser-auth"):
    now = int(time.time())
    expires = now + 300
    nonce = "testnonce"
    
    # 1. Signature-Input string
    sig_input = f'sig2=("@authority" "@path"); created={now}; keyid="{MOCK_KEY_ID}"; alg="Ed25519"; expires={expires}; nonce="{nonce}"; tag="{tag}"'
    
    # 2. Reconstruct signature base string matching the server logic
    sig_base_str = (
        f"authority: {host}\n"
        f"@path: {path}\n"
        f"\"@signature-params\": sig2=(\"@authority\" \"@path\");"
        f"created={now};"
        f"keyid=\"{MOCK_KEY_ID}\";"
        f"expires={expires};"
        f"nonce=\"{nonce}\";"
        f"tag=\"{tag}\""
    )
    
    # 3. Sign the base string
    signature = private_key.sign(sig_base_str.encode("utf-8"))
    sig_b64 = base64.b64encode(signature).decode("utf-8")
    
    # 4. Create the final Signature header
    sig_header = f"sig2=:{sig_b64}:"
    
    return {
        "Signature-Input": sig_input,
        "Signature": sig_header,
        "Host": host
    }

def test_missing_headers():
    response = client.post("/api/agent-to-agent/", json={"prompt": "hello"})
    assert response.status_code == 401
    assert "Missing Trusted Agent headers" in response.json()["detail"]

def test_invalid_signature():
    headers = create_valid_signature_headers("/api/agent-to-agent/", "testserver")
    # Mutate the signature to make it invalid
    headers["Signature"] = headers["Signature"].replace("A", "B").replace("Q", "P")
    response = client.post("/api/agent-to-agent/", headers=headers, json={"prompt": "hello"})
    assert response.status_code == 401
    assert "Invalid signature" in response.json()["detail"]

def test_valid_signature_success():
    headers = create_valid_signature_headers("/api/agent-to-agent/", "testserver")
    # It should pass TAP verification, but might fail missing Gemini API key with a 500
    # or a 429 Too Many Requests if the key is rate limited.
    response = client.post("/api/agent-to-agent/", headers=headers, json={"prompt": "test"})
    # As long as it's not 401, TAP auth passed
    assert response.status_code != 401
    
    if response.status_code == 500:
        detail = response.json().get("detail", "")
        # Either the key is missing or we are hitting a 429 Rate Limit from Gemini's side
        assert "Gemini API Key is missing" in detail or "429" in detail or "quota" in detail.lower()
    elif response.status_code == 429:
        # Rate limited by Gemini API, which means TAP verification succeeded and the route executed
        pass
    else:
        # Valid response from Gemini
        assert response.status_code == 200
