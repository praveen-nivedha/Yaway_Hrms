from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from core.encoder import decode_base64_image, detect_and_encode_face, encoding_from_string
from core.matcher import compare_faces

router = APIRouter()

class VerifyRequest(BaseModel):
    imageBase64: str
    storedEncoding: str

class VerifyResponse(BaseModel):
    matched: bool
    confidence: float

@router.post("/face/verify", response_model=VerifyResponse)
def verify_face(body: VerifyRequest):
    try:
        image = decode_base64_image(body.imageBase64)
        stored = encoding_from_string(body.storedEncoding)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    live_encoding_str = detect_and_encode_face(image)
    if live_encoding_str is None:
        raise HTTPException(status_code=400, detail="No face detected in the provided frame")

    live = encoding_from_string(live_encoding_str)
    matched, confidence = compare_faces(stored, live)
    return VerifyResponse(matched=matched, confidence=confidence)
