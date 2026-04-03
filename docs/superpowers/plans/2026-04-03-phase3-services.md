# YawayTech HRMS — Phase 3: Services Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build three separate services — Face Recognition (Python FastAPI), Notification (Node.js + BullMQ), and Document/PDF (Node.js + Puppeteer) — and wire them into the Core API.

**Architecture:** Each service is a standalone app in the monorepo. Face Service called synchronously via HTTP from Core API. Notification and Document services consume BullMQ jobs asynchronously from a shared Redis instance. Core API publishes jobs after business events (leave approval, payroll generation, etc.). All services are stateless — Core API owns all database writes.

**Tech Stack:** Python 3.11, FastAPI, OpenCV (face); Node.js 20, BullMQ, Redis, Nodemailer, Handlebars (notifications); Node.js 20, BullMQ, Puppeteer, Supabase (documents)

---

## File Map

```
apps/
├── face-service/
│   ├── main.py
│   ├── routes/
│   │   ├── register.py          # POST /face/register
│   │   └── verify.py            # POST /face/verify
│   ├── core/
│   │   ├── encoder.py           # OpenCV face encoding
│   │   └── matcher.py           # Face comparison + confidence
│   ├── requirements.txt
│   ├── Dockerfile
│   └── tests/
│       └── test_face.py
├── notification-service/
│   ├── package.json
│   ├── tsconfig.json
│   ├── src/
│   │   ├── main.ts
│   │   ├── queue.ts             # BullMQ worker setup
│   │   ├── workers/
│   │   │   ├── email.worker.ts
│   │   │   └── whatsapp.worker.ts
│   │   └── templates/           # Handlebars HTML templates
│   │       ├── leave-approved.hbs
│   │       ├── leave-rejected.hbs
│   │       ├── payslip-ready.hbs
│   │       ├── attendance-anomaly.hbs
│   │       ├── announcement.hbs
│   │       ├── employee-onboarded.hbs
│   │       └── password-reset.hbs
│   ├── Dockerfile
│   └── tests/
│       └── email.worker.spec.ts
└── document-service/
    ├── package.json
    ├── tsconfig.json
    ├── src/
    │   ├── main.ts
    │   ├── queue.ts
    │   ├── workers/
    │   │   ├── payslip.worker.ts
    │   │   ├── form16.worker.ts
    │   │   └── offer-letter.worker.ts
    │   ├── templates/
    │   │   ├── payslip.html
    │   │   ├── form16.html
    │   │   └── offer-letter.html
    │   └── storage.ts           # Supabase upload helper
    ├── Dockerfile
    └── tests/
        └── payslip.worker.spec.ts

apps/core-api/src/
├── face/
│   ├── face.module.ts
│   └── face.service.ts          # HTTP client to face-service
├── notifications/
│   ├── notifications.module.ts
│   ├── notifications.controller.ts  # webhook from notification-service
│   └── notifications.service.ts    # publishes to BullMQ queue
└── documents/
    ├── documents.module.ts
    ├── documents.controller.ts      # webhook from document-service
    └── documents.service.ts         # publishes to BullMQ queue
```

---

## Task 1: Face Service — Setup + Register Endpoint

**Files:**
- Create: `apps/face-service/main.py`
- Create: `apps/face-service/requirements.txt`
- Create: `apps/face-service/core/encoder.py`
- Create: `apps/face-service/routes/register.py`
- Test: `apps/face-service/tests/test_face.py`

- [ ] **Step 1: Create `apps/face-service/requirements.txt`**

```
fastapi==0.110.0
uvicorn[standard]==0.29.0
opencv-contrib-python==4.8.1.78
Pillow==10.4.0
numpy<2
python-multipart==0.0.6
httpx==0.27.0
```

- [ ] **Step 2: Create `apps/face-service/core/encoder.py`**

```python
import base64
import io
import numpy as np
from PIL import Image
import cv2
from typing import Optional

def decode_base64_image(image_base64: str) -> np.ndarray:
    """Decode base64 image string to OpenCV BGR array."""
    image_data = base64.b64decode(image_base64)
    image = Image.open(io.BytesIO(image_data)).convert("RGB")
    return cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)

def detect_and_encode_face(image: np.ndarray) -> Optional[str]:
    """
    Detect face in image and return base64-encoded encoding vector.
    Returns None if no face detected.
    """
    face_cascade = cv2.CascadeClassifier(
        cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
    )
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    faces = face_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(80, 80))

    if len(faces) == 0:
        return None

    # Use largest face
    x, y, w, h = max(faces, key=lambda f: f[2] * f[3])
    face_roi = cv2.resize(gray[y:y+h, x:x+w], (128, 128))

    # Flatten + normalize as encoding vector
    encoding = face_roi.flatten().astype(np.float32)
    encoding = encoding / np.linalg.norm(encoding)

    encoding_bytes = encoding.tobytes()
    return base64.b64encode(encoding_bytes).decode("utf-8")

def encoding_from_string(encoding_str: str) -> np.ndarray:
    """Decode stored encoding string back to numpy array."""
    encoding_bytes = base64.b64decode(encoding_str)
    return np.frombuffer(encoding_bytes, dtype=np.float32)
```

- [ ] **Step 3: Create `apps/face-service/core/matcher.py`**

```python
import numpy as np
from typing import Tuple

def compare_faces(stored_encoding: np.ndarray, live_encoding: np.ndarray) -> Tuple[bool, float]:
    """
    Compare two face encodings.
    Returns (matched: bool, confidence: float 0.0-1.0)
    Threshold: L2 distance < 0.4 = match
    """
    distance = float(np.linalg.norm(stored_encoding - live_encoding))
    threshold = 0.4
    matched = distance < threshold
    # Confidence: 1.0 at distance=0, 0.0 at distance=threshold
    confidence = max(0.0, 1.0 - (distance / threshold))
    return matched, round(confidence, 4)
```

- [ ] **Step 4: Create `apps/face-service/routes/register.py`**

```python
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
    image = decode_base64_image(body.imageBase64)
    encoding = detect_and_encode_face(image)
    if encoding is None:
        raise HTTPException(status_code=400, detail="No face detected in the provided image")
    return RegisterResponse(encoding=encoding)
```

- [ ] **Step 5: Create `apps/face-service/routes/verify.py`**

```python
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
    image = decode_base64_image(body.imageBase64)
    live_encoding_str = detect_and_encode_face(image)
    if live_encoding_str is None:
        raise HTTPException(status_code=400, detail="No face detected in the provided frame")

    stored = encoding_from_string(body.storedEncoding)
    live = encoding_from_string(live_encoding_str)
    matched, confidence = compare_faces(stored, live)
    return VerifyResponse(matched=matched, confidence=confidence)
```

- [ ] **Step 6: Create `apps/face-service/main.py`**

```python
from fastapi import FastAPI
from routes import register, verify

app = FastAPI(title="YawayTech Face Service", version="1.0.0")

app.include_router(register.router)
app.include_router(verify.router)

@app.get("/health")
def health():
    return {"status": "ok"}
```

- [ ] **Step 7: Write test `apps/face-service/tests/test_face.py`**

```python
import pytest
from fastapi.testclient import TestClient
import sys
sys.path.insert(0, '..')
from main import app

client = TestClient(app)

def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

def test_register_no_face_returns_400():
    # 1x1 white pixel PNG in base64 — no face
    import base64
    from PIL import Image
    import io
    img = Image.new("RGB", (10, 10), color=(255, 255, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode()

    res = client.post("/face/register", json={"employeeId": "EMP001", "imageBase64": b64})
    assert res.status_code == 400
    assert "No face detected" in res.json()["detail"]

def test_verify_no_face_returns_400():
    import base64
    from PIL import Image
    import io
    img = Image.new("RGB", (10, 10), color=(255, 255, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode()

    res = client.post("/face/verify", json={"imageBase64": b64, "storedEncoding": "dummyencoding=="})
    assert res.status_code == 400
```

- [ ] **Step 8: Run tests**

```bash
cd apps/face-service
pip install -r requirements.txt
pytest tests/ -v
```

Expected: 3 tests PASS (test_health, test_register_no_face_returns_400, test_verify_no_face_returns_400)

- [ ] **Step 9: Create `apps/face-service/Dockerfile`**

```dockerfile
FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y \
    libglib2.0-0 libsm6 libxext6 libxrender-dev libgomp1 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
```

- [ ] **Step 10: Commit**

```bash
git add apps/face-service
git commit -m "feat: add face recognition service with register and verify endpoints"
```

---

## Task 2: Core API — Face Module Integration

**Files:**
- Create: `apps/core-api/src/face/face.service.ts`
- Create: `apps/core-api/src/face/face.module.ts`
- Modify: `apps/core-api/src/employees/employees.controller.ts` — add face registration endpoint
- Modify: `apps/core-api/src/attendance/attendance.service.ts` — call face verify

- [ ] **Step 1: Install HttpModule in core-api**

```bash
cd apps/core-api
pnpm add @nestjs/axios axios
```

- [ ] **Step 2: Create `apps/core-api/src/face/face.service.ts`**

```typescript
import { Injectable, BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class FaceService {
  private readonly faceServiceUrl: string;

  constructor(
    private http: HttpService,
    private config: ConfigService,
  ) {
    this.faceServiceUrl = this.config.get<string>('FACE_SERVICE_URL', 'http://localhost:8000');
  }

  async register(employeeId: string, imageBase64: string): Promise<string> {
    try {
      const res = await firstValueFrom(
        this.http.post<{ encoding: string }>(`${this.faceServiceUrl}/face/register`, {
          employeeId,
          imageBase64,
        }),
      );
      return res.data.encoding;
    } catch (err: any) {
      if (err.response?.status === 400) {
        throw new BadRequestException(err.response.data?.detail ?? 'No face detected');
      }
      throw new ServiceUnavailableException('Face service unavailable');
    }
  }

  async verify(imageBase64: string, storedEncoding: string): Promise<{ matched: boolean; confidence: number }> {
    try {
      const res = await firstValueFrom(
        this.http.post<{ matched: boolean; confidence: number }>(`${this.faceServiceUrl}/face/verify`, {
          imageBase64,
          storedEncoding,
        }),
      );
      return res.data;
    } catch (err: any) {
      if (err.response?.status === 400) {
        throw new BadRequestException(err.response.data?.detail ?? 'No face detected in frame');
      }
      throw new ServiceUnavailableException('Face service unavailable');
    }
  }
}
```

- [ ] **Step 3: Create `apps/core-api/src/face/face.module.ts`**

```typescript
import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { FaceService } from './face.service';

@Module({
  imports: [HttpModule],
  providers: [FaceService],
  exports: [FaceService],
})
export class FaceModule {}
```

- [ ] **Step 4: Add face registration endpoint to employees**

In `apps/core-api/src/employees/employees.controller.ts`, add:

```typescript
@Post(':id/face')
@Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
async registerFace(
  @Param('id') id: string,
  @Req() req: any,
  @Body() body: { imageBase64: string },
) {
  return this.employeesService.registerFace(id, req.user.organizationId, body.imageBase64);
}
```

In `apps/core-api/src/employees/employees.service.ts`, add:

```typescript
async registerFace(id: string, organizationId: string, imageBase64: string) {
  await this.findOne(id, organizationId);
  const encoding = await this.faceService.register(id, imageBase64);
  await this.prisma.employee.update({ where: { id }, data: { faceEncoding: encoding } });
  return { success: true, message: 'Face registered successfully' };
}
```

Inject `FaceService` in EmployeesService constructor. Import `FaceModule` in `EmployeesModule`.

- [ ] **Step 5: Update attendance check-in to call face verify**

In `apps/core-api/src/attendance/attendance.service.ts`, replace the stub face call (from Phase 2) with:

```typescript
// After location verification passes:
const employee = await this.prisma.employee.findUnique({ where: { id: employeeId } });
if (!employee.faceEncoding) {
  throw new BadRequestException('Employee face not registered. Ask HR to register your face first.');
}
const { matched, confidence } = await this.faceService.verify(faceImageBase64, employee.faceEncoding);
if (!matched) {
  throw new UnauthorizedException(`Face verification failed (confidence: ${confidence})`);
}
```

Inject `FaceService` in `AttendanceService`. Import `FaceModule` in `AttendanceModule`.

- [ ] **Step 6: Register FaceModule in AppModule**

Add `FaceModule` to `app.module.ts` imports.

- [ ] **Step 7: Commit**

```bash
git add apps/core-api/src/face
git commit -m "feat: add face module in core API, wire face service to attendance and employee endpoints"
```

---

## Task 3: Notification Service — Setup + Email Worker

**Files:**
- Create: `apps/notification-service/package.json`
- Create: `apps/notification-service/src/main.ts`
- Create: `apps/notification-service/src/queue.ts`
- Create: `apps/notification-service/src/workers/email.worker.ts`
- Create: All 7 Handlebars templates
- Test: `apps/notification-service/tests/email.worker.spec.ts`

- [ ] **Step 1: Create `apps/notification-service/package.json`**

```json
{
  "name": "@yaway/notification-service",
  "version": "0.1.0",
  "scripts": {
    "dev": "ts-node-dev src/main.ts",
    "build": "tsc",
    "start": "node dist/main.js",
    "test": "jest"
  },
  "dependencies": {
    "bullmq": "^5.0.0",
    "ioredis": "^5.0.0",
    "nodemailer": "^6.9.0",
    "handlebars": "^4.7.0",
    "axios": "^1.6.0"
  },
  "devDependencies": {
    "@types/nodemailer": "^6.4.0",
    "@types/handlebars": "^4.1.0",
    "@types/node": "^20.0.0",
    "typescript": "^5.0.0",
    "ts-node-dev": "^2.0.0",
    "jest": "^29.0.0",
    "ts-jest": "^29.0.0",
    "@types/jest": "^29.0.0"
  }
}
```

- [ ] **Step 2: Install dependencies**

```bash
cd apps/notification-service
pnpm install
```

- [ ] **Step 3: Create `apps/notification-service/src/queue.ts`**

```typescript
import { Worker, Job } from 'bullmq';
import IORedis from 'ioredis';
import { sendEmail } from './workers/email.worker';
import { sendWhatsApp } from './workers/whatsapp.worker';

export interface NotificationJob {
  event: 'LEAVE_APPROVED' | 'LEAVE_REJECTED' | 'PAYSLIP_READY' | 'ATTENDANCE_ANOMALY'
       | 'ANNOUNCEMENT_PUBLISHED' | 'EMPLOYEE_ONBOARDED' | 'PASSWORD_RESET';
  channel: 'EMAIL' | 'WHATSAPP';
  recipient: { email?: string; phone?: string; name: string };
  data: Record<string, any>;
  notificationLogId: string;
}

const connection = new IORedis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});

export function startWorker() {
  const worker = new Worker<NotificationJob>(
    'notifications',
    async (job: Job<NotificationJob>) => {
      const { channel, event, recipient, data, notificationLogId } = job.data;
      try {
        if (channel === 'EMAIL' && recipient.email) {
          await sendEmail(event, recipient, data);
        } else if (channel === 'WHATSAPP' && recipient.phone) {
          await sendWhatsApp(event, recipient, data);
        }
        await updateLog(notificationLogId, 'SENT');
      } catch (err: any) {
        await updateLog(notificationLogId, 'FAILED', err.message);
        throw err;
      }
    },
    { connection },
  );

  worker.on('failed', (job, err) => {
    console.error(`Notification job ${job?.id} failed: ${err.message}`);
  });

  console.log('Notification worker started');
}

async function updateLog(id: string, status: 'SENT' | 'FAILED', error?: string) {
  const coreApiUrl = process.env.CORE_API_URL ?? 'http://localhost:3000';
  const secret = process.env.INTERNAL_SECRET ?? '';
  try {
    await (await import('axios')).default.patch(
      `${coreApiUrl}/api/notifications/log/${id}`,
      { status, error },
      { headers: { 'X-Internal-Secret': secret } },
    );
  } catch {
    // Log callback failure — do not throw, don't want to retry the whole job
    console.error(`Failed to update notification log ${id}`);
  }
}
```

- [ ] **Step 4: Create `apps/notification-service/src/workers/email.worker.ts`**

```typescript
import * as nodemailer from 'nodemailer';
import * as Handlebars from 'handlebars';
import * as fs from 'fs';
import * as path from 'path';

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT ?? 587),
  secure: process.env.SMTP_PORT === '465',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

const SUBJECT_MAP: Record<string, string> = {
  LEAVE_APPROVED: 'Your Leave Request Has Been Approved',
  LEAVE_REJECTED: 'Your Leave Request Has Been Rejected',
  PAYSLIP_READY: 'Your Payslip is Ready',
  ATTENDANCE_ANOMALY: 'Attendance Alert — Missing Check-out',
  ANNOUNCEMENT_PUBLISHED: 'New Announcement',
  EMPLOYEE_ONBOARDED: 'Welcome to the Team!',
  PASSWORD_RESET: 'Reset Your Password',
};

function loadTemplate(event: string): HandlebarsTemplateDelegate {
  const templatePath = path.join(__dirname, '../templates', `${event.toLowerCase().replace(/_/g, '-')}.hbs`);
  const source = fs.readFileSync(templatePath, 'utf-8');
  return Handlebars.compile(source);
}

export async function sendEmail(
  event: string,
  recipient: { email?: string; name: string },
  data: Record<string, any>,
) {
  const template = loadTemplate(event);
  const html = template({ ...data, recipientName: recipient.name });

  await transporter.sendMail({
    from: `"YawayTech HRMS" <${process.env.SMTP_USER}>`,
    to: recipient.email,
    subject: SUBJECT_MAP[event] ?? 'YawayTech HRMS Notification',
    html,
  });
}
```

- [ ] **Step 5: Create Handlebars templates**

`apps/notification-service/src/templates/leave-approved.hbs`:
```html
<!DOCTYPE html>
<html>
<body style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <h2 style="color: #1E3A5F;">Leave Request Approved</h2>
  <p>Hi {{recipientName}},</p>
  <p>Your leave request has been <strong style="color: green;">approved</strong>.</p>
  <table style="border-collapse: collapse; width: 100%; margin: 20px 0;">
    <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>Leave Type</strong></td><td style="padding: 8px; border: 1px solid #ddd;">{{leaveType}}</td></tr>
    <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>From</strong></td><td style="padding: 8px; border: 1px solid #ddd;">{{startDate}}</td></tr>
    <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>To</strong></td><td style="padding: 8px; border: 1px solid #ddd;">{{endDate}}</td></tr>
    <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>Days</strong></td><td style="padding: 8px; border: 1px solid #ddd;">{{totalDays}}</td></tr>
  </table>
  <p>If you have questions, contact HR.</p>
  <p style="color: #888; font-size: 12px;">YawayTech HRMS</p>
</body>
</html>
```

`apps/notification-service/src/templates/leave-rejected.hbs`:
```html
<!DOCTYPE html>
<html>
<body style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <h2 style="color: #1E3A5F;">Leave Request Update</h2>
  <p>Hi {{recipientName}},</p>
  <p>Your leave request has been <strong style="color: #c0392b;">rejected</strong>.</p>
  <p><strong>Reason:</strong> {{rejectionNote}}</p>
  <p>Please contact HR for more information.</p>
  <p style="color: #888; font-size: 12px;">YawayTech HRMS</p>
</body>
</html>
```

`apps/notification-service/src/templates/payslip-ready.hbs`:
```html
<!DOCTYPE html>
<html>
<body style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <h2 style="color: #1E3A5F;">Your Payslip is Ready</h2>
  <p>Hi {{recipientName}},</p>
  <p>Your payslip for <strong>{{month}} {{year}}</strong> has been generated.</p>
  <p><strong>Net Pay: ₹{{netPay}}</strong></p>
  {{#if payslipUrl}}<p><a href="{{payslipUrl}}" style="background: #1E3A5F; color: white; padding: 10px 20px; text-decoration: none; border-radius: 4px;">Download Payslip</a></p>{{/if}}
  <p style="color: #888; font-size: 12px;">YawayTech HRMS</p>
</body>
</html>
```

`apps/notification-service/src/templates/attendance-anomaly.hbs`:
```html
<!DOCTYPE html>
<html>
<body style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <h2 style="color: #e67e22;">Attendance Alert</h2>
  <p>Hi {{recipientName}},</p>
  <p>The following employees checked in today but have <strong>not checked out</strong>:</p>
  <ul>{{#each employees}}<li>{{this.name}} ({{this.employeeCode}}) — checked in at {{this.checkInTime}}</li>{{/each}}</ul>
  <p>Please review and correct attendance records if needed.</p>
  <p style="color: #888; font-size: 12px;">YawayTech HRMS</p>
</body>
</html>
```

`apps/notification-service/src/templates/announcement.hbs`:
```html
<!DOCTYPE html>
<html>
<body style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <h2 style="color: #1E3A5F;">{{title}}</h2>
  <p>Hi {{recipientName}},</p>
  <div style="background: #f5f5f5; padding: 15px; border-radius: 4px; margin: 15px 0;">{{body}}</div>
  <p style="color: #888; font-size: 12px;">YawayTech HRMS</p>
</body>
</html>
```

`apps/notification-service/src/templates/employee-onboarded.hbs`:
```html
<!DOCTYPE html>
<html>
<body style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <h2 style="color: #1E3A5F;">Welcome to {{orgName}}!</h2>
  <p>Hi {{recipientName}},</p>
  <p>Your HRMS account has been created. Here are your login details:</p>
  <table style="border-collapse: collapse; width: 100%; margin: 20px 0;">
    <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>Employee ID</strong></td><td style="padding: 8px; border: 1px solid #ddd;">{{employeeCode}}</td></tr>
    <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>Email</strong></td><td style="padding: 8px; border: 1px solid #ddd;">{{email}}</td></tr>
    <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>Temporary Password</strong></td><td style="padding: 8px; border: 1px solid #ddd;">{{tempPassword}}</td></tr>
  </table>
  <p>Please log in and change your password immediately.</p>
  <p style="color: #888; font-size: 12px;">YawayTech HRMS</p>
</body>
</html>
```

`apps/notification-service/src/templates/password-reset.hbs`:
```html
<!DOCTYPE html>
<html>
<body style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <h2 style="color: #1E3A5F;">Password Reset Request</h2>
  <p>Hi {{recipientName}},</p>
  <p>A password reset was requested for your account. Your new temporary password is:</p>
  <p style="font-size: 24px; font-weight: bold; color: #1E3A5F; text-align: center;">{{tempPassword}}</p>
  <p>Log in and change this password immediately.</p>
  <p style="color: #888; font-size: 12px;">If you did not request this, contact HR immediately. YawayTech HRMS</p>
</body>
</html>
```

- [ ] **Step 6: Create `apps/notification-service/src/workers/whatsapp.worker.ts`**

```typescript
export async function sendWhatsApp(
  event: string,
  recipient: { phone?: string; name: string },
  data: Record<string, any>,
) {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_WHATSAPP_FROM;

  if (!accountSid || !authToken || !from) {
    console.log('WhatsApp not configured — skipping');
    return;
  }

  const messages: Record<string, string> = {
    LEAVE_APPROVED: `Hi ${recipient.name}, your ${data.leaveType} leave (${data.startDate} to ${data.endDate}) has been approved.`,
    LEAVE_REJECTED: `Hi ${recipient.name}, your leave request has been rejected. Reason: ${data.rejectionNote}`,
    PAYSLIP_READY: `Hi ${recipient.name}, your payslip for ${data.month} ${data.year} is ready. Net pay: ₹${data.netPay}`,
  };

  const message = messages[event];
  if (!message) return;

  const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
  const body = new URLSearchParams({
    From: `whatsapp:${from}`,
    To: `whatsapp:${recipient.phone}`,
    Body: message,
  });

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  });

  if (!response.ok) {
    throw new Error(`WhatsApp send failed: ${response.status}`);
  }
}
```

- [ ] **Step 7: Create `apps/notification-service/src/main.ts`**

```typescript
import { startWorker } from './queue';

startWorker();
console.log('Notification service running');
```

- [ ] **Step 8: Write unit test**

Create `apps/notification-service/tests/email.worker.spec.ts`:

```typescript
import { sendEmail } from '../src/workers/email.worker';
import * as nodemailer from 'nodemailer';

jest.mock('nodemailer');

describe('email.worker', () => {
  let sendMailMock: jest.Mock;

  beforeEach(() => {
    sendMailMock = jest.fn().mockResolvedValue({ messageId: 'test-id' });
    (nodemailer.createTransport as jest.Mock).mockReturnValue({ sendMail: sendMailMock });
  });

  it('sends leave-approved email with correct subject', async () => {
    await sendEmail(
      'LEAVE_APPROVED',
      { email: 'test@example.com', name: 'Raj Kumar' },
      { leaveType: 'EL', startDate: '2026-04-10', endDate: '2026-04-12', totalDays: 3 },
    );

    expect(sendMailMock).toHaveBeenCalledOnce();
    const call = sendMailMock.mock.calls[0][0];
    expect(call.subject).toBe('Your Leave Request Has Been Approved');
    expect(call.to).toBe('test@example.com');
    expect(call.html).toContain('Raj Kumar');
    expect(call.html).toContain('EL');
  });

  it('sends payslip-ready email with net pay', async () => {
    await sendEmail(
      'PAYSLIP_READY',
      { email: 'test@example.com', name: 'Raj Kumar' },
      { month: 'March', year: 2026, netPay: '45,000', payslipUrl: 'https://example.com/payslip.pdf' },
    );

    const call = sendMailMock.mock.calls[0][0];
    expect(call.subject).toBe('Your Payslip is Ready');
    expect(call.html).toContain('45,000');
  });
});
```

- [ ] **Step 9: Run test**

```bash
cd apps/notification-service
pnpm test
```

Expected: 2 tests PASS

- [ ] **Step 10: Create `apps/notification-service/Dockerfile`**

```dockerfile
FROM node:20-alpine
WORKDIR /app
RUN npm install -g pnpm
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build
CMD ["node", "dist/main.js"]
```

- [ ] **Step 11: Commit**

```bash
git add apps/notification-service
git commit -m "feat: add notification service with email and WhatsApp workers"
```

---

## Task 4: Core API — Notifications Module

**Files:**
- Create: `apps/core-api/src/notifications/notifications.module.ts`
- Create: `apps/core-api/src/notifications/notifications.service.ts`
- Create: `apps/core-api/src/notifications/notifications.controller.ts`

- [ ] **Step 1: Install BullMQ in core-api**

```bash
cd apps/core-api
pnpm add bullmq ioredis
```

- [ ] **Step 2: Create `apps/core-api/src/notifications/notifications.service.ts`**

```typescript
import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';

export interface NotificationJobData {
  event: string;
  channel: 'EMAIL' | 'WHATSAPP';
  recipient: { email?: string; phone?: string; name: string };
  data: Record<string, any>;
  notificationLogId: string;
}

@Injectable()
export class NotificationsService {
  private queue: Queue;

  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {
    const connection = new IORedis(this.config.get<string>('REDIS_URL', 'redis://localhost:6379'), {
      maxRetriesPerRequest: null,
    });
    this.queue = new Queue('notifications', { connection });
  }

  async publish(
    organizationId: string,
    employeeId: string | null,
    event: string,
    channel: 'EMAIL' | 'WHATSAPP',
    recipient: { email?: string; phone?: string; name: string },
    data: Record<string, any>,
  ) {
    const log = await this.prisma.notificationLog.create({
      data: { organizationId, employeeId, event, channel, status: 'QUEUED' },
    });

    await this.queue.add(event, {
      event,
      channel,
      recipient,
      data,
      notificationLogId: log.id,
    } satisfies Omit<NotificationJobData, 'notificationLogId'> & { notificationLogId: string });

    return log;
  }

  async updateLog(id: string, status: 'SENT' | 'FAILED', error?: string) {
    return this.prisma.notificationLog.update({
      where: { id },
      data: { status, error, sentAt: status === 'SENT' ? new Date() : undefined },
    });
  }
}
```

- [ ] **Step 3: Create `apps/core-api/src/notifications/notifications.controller.ts`**

```typescript
import { Controller, Patch, Param, Body, Headers, UnauthorizedException, Get, UseGuards, Req } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';

@Controller('notifications')
export class NotificationsController {
  constructor(
    private notificationsService: NotificationsService,
    private config: ConfigService,
  ) {}

  // Internal webhook — called by notification-service after sending
  @Patch('log/:id')
  updateLog(
    @Param('id') id: string,
    @Body() body: { status: 'SENT' | 'FAILED'; error?: string },
    @Headers('x-internal-secret') secret: string,
  ) {
    if (secret !== this.config.get('INTERNAL_SECRET')) {
      throw new UnauthorizedException('Invalid internal secret');
    }
    return this.notificationsService.updateLog(id, body.status, body.error);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  @Get('log')
  getLogs(@Req() req: any) {
    return this.notificationsService['prisma'].notificationLog.findMany({
      where: { organizationId: req.user.organizationId },
      orderBy: { sentAt: 'desc' },
      take: 100,
    });
  }
}
```

- [ ] **Step 4: Create `apps/core-api/src/notifications/notifications.module.ts`**

```typescript
import { Module } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { NotificationsController } from './notifications.controller';

@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
```

- [ ] **Step 5: Register in AppModule and wire into Leave approval**

Add `NotificationsModule` to `app.module.ts` imports.

In `apps/core-api/src/leave/leave.service.ts`, inject `NotificationsService`. After approving a leave request:

```typescript
// After updating leave request status to APPROVED:
await this.notificationsService.publish(
  organizationId,
  leaveRequest.employeeId,
  'LEAVE_APPROVED',
  'EMAIL',
  { email: employee.email, name: `${employee.firstName} ${employee.lastName}` },
  {
    leaveType: leaveType.name,
    startDate: format(leaveRequest.startDate, 'dd MMM yyyy'),
    endDate: format(leaveRequest.endDate, 'dd MMM yyyy'),
    totalDays: leaveRequest.totalDays,
  },
);
```

Also wire `EMPLOYEE_ONBOARDED` in `employees.service.ts` create method.

- [ ] **Step 6: Commit**

```bash
git add apps/core-api/src/notifications
git commit -m "feat: add notifications module in core API, wire leave approval notifications"
```

---

## Task 5: Document Service — Setup + Payslip Worker

**Files:**
- Create: `apps/document-service/package.json`
- Create: `apps/document-service/src/main.ts`
- Create: `apps/document-service/src/storage.ts`
- Create: `apps/document-service/src/workers/payslip.worker.ts`
- Create: `apps/document-service/src/templates/payslip.html`
- Test: `apps/document-service/tests/payslip.worker.spec.ts`

- [ ] **Step 1: Create `apps/document-service/package.json`**

```json
{
  "name": "@yaway/document-service",
  "version": "0.1.0",
  "scripts": {
    "dev": "ts-node-dev src/main.ts",
    "build": "tsc",
    "start": "node dist/main.js",
    "test": "jest"
  },
  "dependencies": {
    "bullmq": "^5.0.0",
    "ioredis": "^5.0.0",
    "puppeteer": "^22.0.0",
    "handlebars": "^4.7.0",
    "@supabase/supabase-js": "^2.0.0",
    "axios": "^1.6.0"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "typescript": "^5.0.0",
    "ts-node-dev": "^2.0.0",
    "jest": "^29.0.0",
    "ts-jest": "^29.0.0",
    "@types/jest": "^29.0.0"
  }
}
```

- [ ] **Step 2: Install dependencies**

```bash
cd apps/document-service
pnpm install
```

- [ ] **Step 3: Create `apps/document-service/src/storage.ts`**

```typescript
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

const BUCKET = process.env.SUPABASE_DOCUMENTS_BUCKET ?? 'documents';

export async function uploadPdf(buffer: Buffer, filename: string): Promise<string> {
  const { error } = await supabase.storage.from(BUCKET).upload(filename, buffer, {
    contentType: 'application/pdf',
    upsert: true,
  });
  if (error) throw new Error(`Supabase upload failed: ${error.message}`);

  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(filename, 60 * 60 * 24 * 30);
  if (!data?.signedUrl) throw new Error('Failed to create signed URL');
  return data.signedUrl;
}
```

- [ ] **Step 4: Create payslip HTML template**

Create `apps/document-service/src/templates/payslip.html`:

```html
<!DOCTYPE html>
<html>
<head>
<style>
  body { font-family: Arial, sans-serif; margin: 0; padding: 20px; color: #333; }
  .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #1E3A5F; padding-bottom: 15px; margin-bottom: 20px; }
  .org-name { font-size: 22px; font-weight: bold; color: #1E3A5F; }
  .payslip-title { font-size: 18px; color: #666; }
  .employee-section { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 20px; background: #f8f9fa; padding: 15px; border-radius: 4px; }
  .field { margin-bottom: 8px; }
  .label { font-size: 11px; color: #888; text-transform: uppercase; }
  .value { font-size: 13px; font-weight: bold; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 15px; }
  th { background: #1E3A5F; color: white; padding: 8px 12px; text-align: left; font-size: 12px; }
  td { padding: 8px 12px; border-bottom: 1px solid #eee; font-size: 13px; }
  .amount { text-align: right; }
  .total-row td { font-weight: bold; background: #f0f4ff; }
  .net-pay { text-align: center; background: #1E3A5F; color: white; padding: 15px; border-radius: 4px; margin-top: 15px; }
  .net-pay .amount { font-size: 24px; font-weight: bold; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="org-name">{{orgName}}</div>
      <div style="color: #666; font-size: 13px;">{{orgAddress}}</div>
    </div>
    <div style="text-align: right;">
      <div class="payslip-title">Payslip</div>
      <div style="color: #666; font-size: 13px;">{{month}} {{year}}</div>
    </div>
  </div>

  <div class="employee-section">
    <div>
      <div class="field"><div class="label">Employee Name</div><div class="value">{{employeeName}}</div></div>
      <div class="field"><div class="label">Employee Code</div><div class="value">{{employeeCode}}</div></div>
      <div class="field"><div class="label">Department</div><div class="value">{{department}}</div></div>
    </div>
    <div>
      <div class="field"><div class="label">Designation</div><div class="value">{{designation}}</div></div>
      <div class="field"><div class="label">Bank Account</div><div class="value">{{bankAccount}}</div></div>
      <div class="field"><div class="label">PAN</div><div class="value">{{pan}}</div></div>
    </div>
  </div>

  <table>
    <thead><tr><th>Earnings</th><th class="amount">Amount (₹)</th><th>Deductions</th><th class="amount">Amount (₹)</th></tr></thead>
    <tbody>
      {{#each earningsRows}}
      <tr>
        <td>{{this.earningLabel}}</td><td class="amount">{{this.earningAmount}}</td>
        <td>{{this.deductionLabel}}</td><td class="amount">{{this.deductionAmount}}</td>
      </tr>
      {{/each}}
      <tr class="total-row">
        <td>Total Earnings</td><td class="amount">{{totalEarnings}}</td>
        <td>Total Deductions</td><td class="amount">{{totalDeductions}}</td>
      </tr>
    </tbody>
  </table>

  <div class="net-pay">
    <div style="font-size: 14px; margin-bottom: 5px;">Net Pay</div>
    <div class="amount">₹{{netPay}}</div>
    <div style="font-size: 12px; margin-top: 5px;">{{netPayWords}}</div>
  </div>

  <p style="color: #aaa; font-size: 11px; text-align: center; margin-top: 20px;">
    This is a computer-generated payslip and does not require a signature.
  </p>
</body>
</html>
```

- [ ] **Step 5: Create `apps/document-service/src/workers/payslip.worker.ts`**

```typescript
import * as puppeteer from 'puppeteer';
import * as Handlebars from 'handlebars';
import * as fs from 'fs';
import * as path from 'path';
import axios from 'axios';
import { uploadPdf } from '../storage';

export interface PayslipJobData {
  type: 'PAYSLIP';
  payrollId: string;
  organizationId: string;
  data: {
    orgName: string;
    orgAddress?: string;
    employeeName: string;
    employeeCode: string;
    department: string;
    designation?: string;
    bankAccount?: string;
    pan?: string;
    month: string;
    year: number;
    earningsRows: Array<{ earningLabel: string; earningAmount: string; deductionLabel?: string; deductionAmount?: string }>;
    totalEarnings: string;
    totalDeductions: string;
    netPay: string;
    netPayWords: string;
  };
}

export async function generatePayslip(jobData: PayslipJobData): Promise<void> {
  const templateSource = fs.readFileSync(
    path.join(__dirname, '../templates/payslip.html'),
    'utf-8',
  );
  const template = Handlebars.compile(templateSource);
  const html = template(jobData.data);

  const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'networkidle0' });
  const pdfBuffer = await page.pdf({ format: 'A4', printBackground: true });
  await browser.close();

  const filename = `payslips/${jobData.organizationId}/${jobData.payrollId}.pdf`;
  const signedUrl = await uploadPdf(Buffer.from(pdfBuffer), filename);

  // Callback Core API with the signed URL
  const coreApiUrl = process.env.CORE_API_URL ?? 'http://localhost:3000';
  const secret = process.env.INTERNAL_SECRET ?? '';
  await axios.patch(
    `${coreApiUrl}/api/documents/payslip-url/${jobData.payrollId}`,
    { url: signedUrl },
    { headers: { 'X-Internal-Secret': secret } },
  );
}
```

- [ ] **Step 6: Create `apps/document-service/src/main.ts`**

```typescript
import { Worker, Job } from 'bullmq';
import IORedis from 'ioredis';
import { generatePayslip } from './workers/payslip.worker';
import { generateForm16 } from './workers/form16.worker';
import { generateOfferLetter } from './workers/offer-letter.worker';

const connection = new IORedis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});

const worker = new Worker(
  'documents',
  async (job: Job) => {
    switch (job.data.type) {
      case 'PAYSLIP': return generatePayslip(job.data);
      case 'FORM16': return generateForm16(job.data);
      case 'OFFER_LETTER': return generateOfferLetter(job.data);
      default: throw new Error(`Unknown document type: ${job.data.type}`);
    }
  },
  { connection },
);

worker.on('failed', (job, err) => console.error(`Document job ${job?.id} failed: ${err.message}`));
console.log('Document service running');
```

- [ ] **Step 7: Write unit test**

```typescript
// apps/document-service/tests/payslip.worker.spec.ts
import { generatePayslip } from '../src/workers/payslip.worker';
import * as puppeteer from 'puppeteer';
import * as storage from '../src/storage';
import axios from 'axios';

jest.mock('puppeteer');
jest.mock('../src/storage');
jest.mock('axios');

describe('payslip.worker', () => {
  it('generates PDF and calls back Core API with URL', async () => {
    const mockPage = {
      setContent: jest.fn().mockResolvedValue(undefined),
      pdf: jest.fn().mockResolvedValue(Buffer.from('pdf-content')),
    };
    const mockBrowser = {
      newPage: jest.fn().mockResolvedValue(mockPage),
      close: jest.fn().mockResolvedValue(undefined),
    };
    (puppeteer.launch as jest.Mock).mockResolvedValue(mockBrowser);
    (storage.uploadPdf as jest.Mock).mockResolvedValue('https://example.com/payslip.pdf');
    (axios.patch as jest.Mock).mockResolvedValue({ status: 200 });

    await generatePayslip({
      type: 'PAYSLIP',
      payrollId: 'payroll-123',
      organizationId: 'org-123',
      data: {
        orgName: 'Acme Corp', employeeName: 'Raj Kumar', employeeCode: 'EMP001',
        department: 'Engineering', month: 'March', year: 2026,
        earningsRows: [{ earningLabel: 'Basic', earningAmount: '50,000' }],
        totalEarnings: '50,000', totalDeductions: '5,000',
        netPay: '45,000', netPayWords: 'Forty-Five Thousand Rupees',
      },
    });

    expect(storage.uploadPdf).toHaveBeenCalledWith(
      expect.any(Buffer),
      'payslips/org-123/payroll-123.pdf',
    );
    expect(axios.patch).toHaveBeenCalledWith(
      expect.stringContaining('/documents/payslip-url/payroll-123'),
      { url: 'https://example.com/payslip.pdf' },
      expect.any(Object),
    );
  });
});
```

- [ ] **Step 8: Run test**

```bash
cd apps/document-service
pnpm test
```

Expected: 1 test PASS

- [ ] **Step 9: Create offer-letter and form16 worker stubs**

`apps/document-service/src/workers/form16.worker.ts`:
```typescript
export async function generateForm16(jobData: any): Promise<void> {
  // Same pattern as payslip.worker.ts
  // Template: src/templates/form16.html
  // Callback: PATCH /api/compliance/reports/:id/file-url
  console.log('Form16 generation for', jobData.employeeId, jobData.year);
  // Implementation follows same pattern as payslip worker
}
```

`apps/document-service/src/workers/offer-letter.worker.ts`:
```typescript
export async function generateOfferLetter(jobData: any): Promise<void> {
  // Template: src/templates/offer-letter.html
  // Callback: PATCH /api/recruitment/applications/:id/offer-letter-url
  console.log('Offer letter generation for application', jobData.applicationId);
}
```

- [ ] **Step 10: Create Dockerfile**

```dockerfile
FROM node:20-alpine
RUN apk add --no-cache chromium
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser
WORKDIR /app
RUN npm install -g pnpm
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build
CMD ["node", "dist/main.js"]
```

- [ ] **Step 11: Commit**

```bash
git add apps/document-service
git commit -m "feat: add document service with payslip PDF generation"
```

---

## Task 6: Core API — Documents Module + Docker Compose Update

**Files:**
- Create: `apps/core-api/src/documents/documents.module.ts`
- Create: `apps/core-api/src/documents/documents.service.ts`
- Create: `apps/core-api/src/documents/documents.controller.ts`
- Modify: `docker-compose.yml`

- [ ] **Step 1: Create `apps/core-api/src/documents/documents.service.ts`**

```typescript
import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class DocumentsService {
  private queue: Queue;

  constructor(private config: ConfigService) {
    const connection = new IORedis(this.config.get<string>('REDIS_URL', 'redis://localhost:6379'), {
      maxRetriesPerRequest: null,
    });
    this.queue = new Queue('documents', { connection });
  }

  async generatePayslip(payrollId: string, organizationId: string, data: Record<string, any>) {
    return this.queue.add('PAYSLIP', { type: 'PAYSLIP', payrollId, organizationId, data });
  }

  async generateOfferLetter(applicationId: string, organizationId: string, data: Record<string, any>) {
    return this.queue.add('OFFER_LETTER', { type: 'OFFER_LETTER', applicationId, organizationId, data });
  }

  async generateForm16(employeeId: string, year: number, organizationId: string, data: Record<string, any>) {
    return this.queue.add('FORM16', { type: 'FORM16', employeeId, year, organizationId, data });
  }
}
```

- [ ] **Step 2: Create `apps/core-api/src/documents/documents.controller.ts`**

```typescript
import { Controller, Patch, Param, Body, Headers, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

@Controller('documents')
export class DocumentsController {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
    private notifications: NotificationsService,
  ) {}

  @Patch('payslip-url/:payrollId')
  async updatePayslipUrl(
    @Param('payrollId') payrollId: string,
    @Body() body: { url: string },
    @Headers('x-internal-secret') secret: string,
  ) {
    if (secret !== this.config.get('INTERNAL_SECRET')) {
      throw new UnauthorizedException('Invalid internal secret');
    }
    const payroll = await this.prisma.generatedPayroll.update({
      where: { id: payrollId },
      data: { payslipUrl: body.url },
      include: { employee: { include: { user: true } } },
    });

    // Trigger payslip ready notification
    await this.notifications.publish(
      payroll.organizationId,
      payroll.employeeId,
      'PAYSLIP_READY',
      'EMAIL',
      { email: payroll.employee.user?.email, name: `${payroll.employee.firstName} ${payroll.employee.lastName}` },
      {
        month: new Date(payroll.periodYear, payroll.periodMonth - 1).toLocaleString('en-IN', { month: 'long' }),
        year: payroll.periodYear,
        netPay: (payroll.netSalary / 100).toLocaleString('en-IN'),
        payslipUrl: body.url,
      },
    );

    return { success: true };
  }
}
```

- [ ] **Step 3: Create `documents.module.ts` and register**

```typescript
import { Module } from '@nestjs/common';
import { DocumentsService } from './documents.service';
import { DocumentsController } from './documents.controller';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [NotificationsModule],
  controllers: [DocumentsController],
  providers: [DocumentsService],
  exports: [DocumentsService],
})
export class DocumentsModule {}
```

Add `DocumentsModule` to `app.module.ts` imports.

- [ ] **Step 4: Update `docker-compose.yml` with 3 new services**

Add to existing `docker-compose.yml`:

```yaml
  face-service:
    build: ./apps/face-service
    ports:
      - "8000:8000"

  notification-service:
    build: ./apps/notification-service
    environment:
      REDIS_URL: redis://redis:6379
      SMTP_HOST: ${SMTP_HOST:-smtp.gmail.com}
      SMTP_PORT: ${SMTP_PORT:-587}
      SMTP_USER: ${SMTP_USER:-}
      SMTP_PASS: ${SMTP_PASS:-}
      CORE_API_URL: http://core-api:3000
      INTERNAL_SECRET: ${INTERNAL_SECRET:-dev-internal-secret}
    depends_on:
      - redis

  document-service:
    build: ./apps/document-service
    environment:
      REDIS_URL: redis://redis:6379
      SUPABASE_URL: ${SUPABASE_URL:-}
      SUPABASE_SERVICE_ROLE_KEY: ${SUPABASE_SERVICE_ROLE_KEY:-}
      SUPABASE_DOCUMENTS_BUCKET: ${SUPABASE_DOCUMENTS_BUCKET:-documents}
      CORE_API_URL: http://core-api:3000
      INTERNAL_SECRET: ${INTERNAL_SECRET:-dev-internal-secret}
    depends_on:
      - redis

  core-api:
    build: ./apps/core-api
    ports:
      - "3000:3000"
    environment:
      DATABASE_URL: postgresql://postgres:postgres@postgres:5432/yaway_hrms
      REDIS_URL: redis://redis:6379
      JWT_SECRET: ${JWT_SECRET:-dev-jwt-secret}
      JWT_REFRESH_SECRET: ${JWT_REFRESH_SECRET:-dev-refresh-secret}
      FACE_SERVICE_URL: http://face-service:8000
      INTERNAL_SECRET: ${INTERNAL_SECRET:-dev-internal-secret}
      SUPABASE_URL: ${SUPABASE_URL:-}
      SUPABASE_SERVICE_ROLE_KEY: ${SUPABASE_SERVICE_ROLE_KEY:-}
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
```

- [ ] **Step 5: Start all services and smoke test**

```bash
docker compose up -d
# Wait for all containers healthy
docker compose ps
# Test: check in flow
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@yaway.tech","password":"Admin@123"}'
```

Expected: All 6 containers running, login returns token.

- [ ] **Step 6: Commit**

```bash
git add apps/core-api/src/documents docker-compose.yml
git commit -m "feat: add documents module in core API, wire all 3 services into docker-compose"
```

---

## Self-Review Checklist

### Spec Coverage
| Requirement | Covered |
|---|---|
| Face Service — register + verify | Tasks 1-2 |
| Face Service stateless (no DB) | Task 1 (design) |
| Core API calls Face Service via HTTP | Task 2 |
| Notification Service — email + WhatsApp | Task 3 |
| 7 notification event templates | Task 3 Step 5 |
| Notification Service calls Core API callback | Task 3 Step 3 |
| Core API Notifications module + BullMQ publish | Task 4 |
| Leave approval triggers notification | Task 4 Step 5 |
| Document Service — payslip PDF | Task 5 |
| Document Service — uploads to Supabase | Task 5 Step 3 |
| Document Service — calls back Core API | Task 5 Step 5 |
| Core API Documents module | Task 6 |
| Payslip URL stored + notification triggered | Task 6 Step 2 |
| Docker Compose with all 3 services | Task 6 Step 4 |

### Type Consistency
- `NotificationJob` interface defined in `notifications.service.ts` and matched in `notification-service/src/queue.ts`
- `INTERNAL_SECRET` header name `x-internal-secret` consistent across both services and Core API controllers
- Redis queue names: `'notifications'` and `'documents'` — consistent between publishers and consumers
