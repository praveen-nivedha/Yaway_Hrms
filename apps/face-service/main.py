from fastapi import FastAPI
from routes import register, verify

app = FastAPI(title="YawayTech Face Service", version="1.0.0")

app.include_router(register.router)
app.include_router(verify.router)

@app.get("/health")
def health():
    return {"status": "ok"}
