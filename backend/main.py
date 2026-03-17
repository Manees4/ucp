from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routes import chat, payment, products, agent_api, well_known

app = FastAPI(title="UCP eCommerce Agent Demo")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(chat.router)
app.include_router(payment.router)
app.include_router(products.router)
app.include_router(agent_api.router)
app.include_router(well_known.router)

@app.get("/")
def read_root():
    return {"message": "Welcome to the UCP eCommerce Agent Demo API"}
