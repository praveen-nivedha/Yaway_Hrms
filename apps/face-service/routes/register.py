from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from core.encoder import decode_base64_image, detect_and_encode_face

router = APIRouter()

class RegisterRequest(BaseModel):
    employeeId: str
    imageBase64: str

class RegisterResponse(BaseModel):
    encoding: str

@router.post("/face/register", response_model=RegisterResponse)
def register_face(body: RegisterRequest):
    try:
        image = decode_base64_image(body.imageBase64)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    encoding = detect_and_encode_face(image)
    if encoding is None:
        raise HTTPException(status_code=400, detail="No face detected in the provided image")
    return RegisterResponse(encoding=encoding)
