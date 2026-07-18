from pydantic import BaseModel
from typing import List, Optional


class PredictionRequest(BaseModel):
    file_name: str


class PredictionItem(BaseModel):
    prediction: str
    confidence: float
    risk_score: float
    severity: str
    action: str
    decision: str
    response: str
    # Optional identity fields returned by predict_file()
    source_ip: Optional[str] = None
    destination_ip: Optional[str] = None
    protocol: Optional[str] = None
    source_port: Optional[str] = None
    destination_port: Optional[str] = None
    attack_type: Optional[str] = None
    original_timestamp: Optional[str] = None
    reputation_flag: Optional[str] = None


class PredictionResponse(BaseModel):
    results: List[PredictionItem]