from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.routes import router
from api.report_routes import router as report_router
from api.action_routes import router as action_router
from api.incident_routes import router as incident_router

app = FastAPI(
    title="NETRIQ API",
    version="1.0.0"
)

# Allow React frontend to access the API
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:5175",
        "http://127.0.0.1:5175",
        "http://localhost:5176",
        "http://127.0.0.1:5176",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)
app.include_router(report_router)
app.include_router(action_router)
app.include_router(incident_router)

@app.get("/")
def home():
    return {"message": "Welcome to NETRIQ Backend"}

@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "NETRIQ Backend"
    }