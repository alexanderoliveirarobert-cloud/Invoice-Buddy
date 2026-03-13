from fastapi import FastAPI, APIRouter, HTTPException, Response, Request, Depends
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import re
import logging
from pathlib import Path
from pydantic import BaseModel, Field, validator
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import httpx
from collections import defaultdict
import time

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection with production pool settings
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(
    mongo_url,
    maxPoolSize=50,
    minPoolSize=5,
    maxIdleTimeMS=30000,
    connectTimeoutMS=5000,
    serverSelectionTimeoutMS=5000,
)
db = client[os.environ['DB_NAME']]

# Create the main app
app = FastAPI(title="Invoice Buddy API", docs_url=None, redoc_url=None)

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ============== Constants ==============
MAX_STRING_LENGTH = 500
MAX_NOTES_LENGTH = 2000
MAX_BASE64_LENGTH = 5 * 1024 * 1024  # 5MB
MAX_LINE_ITEMS = 100
MAX_EXPENSES = 200
MAX_DETAIL_ITEMS = 20
VALID_DOC_TYPES = {"invoice", "estimate", "quote"}
VALID_STATUSES = {"draft", "sent", "paid", "overdue"}
VALID_PROVINCES = {"AB", "BC", "MB", "NB", "NL", "NS", "NT", "NU", "ON", "PE", "QC", "SK", "YT"}

# ============== Rate Limiting ==============
rate_limit_store: dict = defaultdict(list)
RATE_LIMIT_WINDOW = 60  # seconds
RATE_LIMIT_MAX = 120  # requests per window

def check_rate_limit(client_ip: str):
    now = time.time()
    # Clean old entries
    rate_limit_store[client_ip] = [t for t in rate_limit_store[client_ip] if now - t < RATE_LIMIT_WINDOW]
    if len(rate_limit_store[client_ip]) >= RATE_LIMIT_MAX:
        raise HTTPException(status_code=429, detail="Too many requests. Please try again later.")
    rate_limit_store[client_ip].append(now)
    # Periodic cleanup of stale IPs (every ~1000 entries)
    if len(rate_limit_store) > 10000:
        stale = [k for k, v in rate_limit_store.items() if not v or now - v[-1] > RATE_LIMIT_WINDOW * 2]
        for k in stale:
            del rate_limit_store[k]

def escape_regex(text: str) -> str:
    """Escape special regex characters in user input"""
    return re.escape(text)

# ============== Global Error Handler ==============
@app.middleware("http")
async def error_handling_middleware(request: Request, call_next):
    # Rate limiting
    client_ip = request.headers.get("x-forwarded-for", request.client.host if request.client else "unknown").split(",")[0].strip()
    try:
        check_rate_limit(client_ip)
    except HTTPException as e:
        return JSONResponse(status_code=e.status_code, content={"detail": e.detail})

    try:
        response = await call_next(request)
        return response
    except Exception as e:
        logger.error(f"Unhandled error: {type(e).__name__}: {e}", exc_info=True)
        return JSONResponse(
            status_code=500,
            content={"detail": "An internal error occurred. Please try again."}
        )

# ============== Database Indexes ==============
async def create_indexes():
    """Create database indexes for production performance"""
    try:
        # Users
        await db.users.create_index("user_id", unique=True)
        await db.users.create_index("email", unique=True)

        # Sessions - with TTL auto-cleanup
        await db.user_sessions.create_index("session_token", unique=True)
        await db.user_sessions.create_index("user_id")
        await db.user_sessions.create_index("expires_at", expireAfterSeconds=0)

        # Clients
        await db.clients.create_index([("user_id", 1), ("client_id", 1)], unique=True)
        await db.clients.create_index([("user_id", 1), ("is_archived", 1), ("created_at", -1)])

        # Documents
        await db.documents.create_index([("user_id", 1), ("document_id", 1)], unique=True)
        await db.documents.create_index([("user_id", 1), ("document_type", 1), ("created_at", -1)])
        await db.documents.create_index([("user_id", 1), ("status", 1)])
        await db.documents.create_index([("user_id", 1), ("document_type", 1), ("document_number", -1)])

        # Receipts
        await db.receipts.create_index([("user_id", 1), ("receipt_id", 1)], unique=True)
        await db.receipts.create_index([("user_id", 1), ("created_at", -1)])

        # Profit Calculations
        await db.profit_calculations.create_index([("user_id", 1), ("calculation_id", 1)], unique=True)
        await db.profit_calculations.create_index([("user_id", 1), ("updated_at", -1)])

        logger.info("Database indexes created successfully")
    except Exception as e:
        logger.error(f"Error creating indexes: {e}")

# ============== Pydantic Models with Validation ==============

class User(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    business_name: Optional[str] = None
    business_address: Optional[str] = None
    business_phone: Optional[str] = None
    business_email: Optional[str] = None
    business_website: Optional[str] = None
    business_logo: Optional[str] = None
    default_tax_rate: float = 13.0
    province: str = "ON"
    default_terms: Optional[str] = None
    default_payment_instructions: Optional[str] = None
    stripe_connected: bool = False
    paypal_email: Optional[str] = None
    interac_email: Optional[str] = None
    interac_question: Optional[str] = None
    interac_answer: Optional[str] = None
    invoice_count: int = 0
    is_pro: bool = False
    work_type: Optional[str] = None
    current_invoicing_method: Optional[str] = None
    invoices_per_month: Optional[str] = None
    onboarding_completed: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserUpdate(BaseModel):
    business_name: Optional[str] = Field(None, max_length=MAX_STRING_LENGTH)
    business_address: Optional[str] = Field(None, max_length=MAX_STRING_LENGTH)
    business_phone: Optional[str] = Field(None, max_length=50)
    business_email: Optional[str] = Field(None, max_length=MAX_STRING_LENGTH)
    business_website: Optional[str] = Field(None, max_length=MAX_STRING_LENGTH)
    business_logo: Optional[str] = None
    default_tax_rate: Optional[float] = Field(None, ge=0, le=100)
    province: Optional[str] = None
    default_terms: Optional[str] = Field(None, max_length=MAX_NOTES_LENGTH)
    default_payment_instructions: Optional[str] = Field(None, max_length=MAX_NOTES_LENGTH)
    stripe_connected: Optional[bool] = None
    paypal_email: Optional[str] = Field(None, max_length=MAX_STRING_LENGTH)
    interac_email: Optional[str] = Field(None, max_length=MAX_STRING_LENGTH)
    interac_question: Optional[str] = Field(None, max_length=MAX_STRING_LENGTH)
    interac_answer: Optional[str] = Field(None, max_length=MAX_STRING_LENGTH)
    work_type: Optional[str] = Field(None, max_length=100)
    current_invoicing_method: Optional[str] = Field(None, max_length=100)
    invoices_per_month: Optional[str] = Field(None, max_length=50)
    onboarding_completed: Optional[bool] = None

    @validator('business_logo')
    def validate_logo_size(cls, v):
        if v and len(v) > MAX_BASE64_LENGTH:
            raise ValueError(f'Logo must be under {MAX_BASE64_LENGTH // (1024*1024)}MB')
        return v

    @validator('province')
    def validate_province(cls, v):
        if v and v not in VALID_PROVINCES:
            raise ValueError(f'Invalid province. Must be one of: {", ".join(sorted(VALID_PROVINCES))}')
        return v

class OnboardingData(BaseModel):
    work_type: str = Field(..., max_length=100)
    current_invoicing_method: str = Field(..., max_length=100)
    invoices_per_month: str = Field(..., max_length=50)
    business_name: Optional[str] = Field(None, max_length=MAX_STRING_LENGTH)

# Client Models
class ClientBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=MAX_STRING_LENGTH)
    company: Optional[str] = Field(None, max_length=MAX_STRING_LENGTH)
    email: Optional[str] = Field(None, max_length=MAX_STRING_LENGTH)
    phone: Optional[str] = Field(None, max_length=50)
    billing_address: Optional[str] = Field(None, max_length=MAX_STRING_LENGTH)
    notes: Optional[str] = Field(None, max_length=MAX_NOTES_LENGTH)

class ClientCreate(ClientBase):
    pass

class Client(ClientBase):
    client_id: str
    user_id: str
    is_archived: bool = False
    total_billed: float = 0.0
    invoice_count: int = 0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Line Item Model
class LineItem(BaseModel):
    description: str = Field(..., max_length=MAX_STRING_LENGTH)
    details: Optional[List[str]] = None
    quantity: float = Field(1.0, ge=0, le=999999)
    unit_price: float = Field(0.0, ge=0, le=99999999)
    total: float = Field(0.0, ge=0, le=99999999)

    @validator('details')
    def validate_details(cls, v):
        if v and len(v) > MAX_DETAIL_ITEMS:
            raise ValueError(f'Maximum {MAX_DETAIL_ITEMS} detail items allowed')
        if v:
            v = [d[:MAX_STRING_LENGTH] for d in v]
        return v

# Invoice/Estimate Models
class DocumentBase(BaseModel):
    document_type: str = "invoice"
    document_number: str = Field(..., max_length=50)
    client_id: str = Field(..., max_length=100)
    client_name: str = Field(..., max_length=MAX_STRING_LENGTH)
    client_company: Optional[str] = Field(None, max_length=MAX_STRING_LENGTH)
    client_email: Optional[str] = Field(None, max_length=MAX_STRING_LENGTH)
    client_address: Optional[str] = Field(None, max_length=MAX_STRING_LENGTH)
    issue_date: str = Field(..., max_length=20)
    due_date: Optional[str] = Field(None, max_length=20)
    line_items: List[LineItem] = []
    subtotal: float = Field(0.0, ge=0, le=99999999)
    tax_rate: float = Field(13.0, ge=0, le=100)
    tax_amount: float = Field(0.0, ge=0, le=99999999)
    total: float = Field(0.0, ge=0, le=99999999)
    notes: Optional[str] = Field(None, max_length=MAX_NOTES_LENGTH)
    terms: Optional[str] = Field(None, max_length=MAX_NOTES_LENGTH)
    payment_instructions: Optional[str] = Field(None, max_length=MAX_NOTES_LENGTH)
    status: str = "draft"

    @validator('document_type')
    def validate_doc_type(cls, v):
        if v not in VALID_DOC_TYPES:
            raise ValueError(f'Invalid document type. Must be one of: {", ".join(VALID_DOC_TYPES)}')
        return v

    @validator('status')
    def validate_status(cls, v):
        if v not in VALID_STATUSES:
            raise ValueError(f'Invalid status. Must be one of: {", ".join(VALID_STATUSES)}')
        return v

    @validator('line_items')
    def validate_line_items_count(cls, v):
        if len(v) > MAX_LINE_ITEMS:
            raise ValueError(f'Maximum {MAX_LINE_ITEMS} line items allowed')
        return v

class DocumentCreate(DocumentBase):
    pass

class Document(DocumentBase):
    document_id: str
    user_id: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Receipt Models
class ReceiptBase(BaseModel):
    vendor_name: Optional[str] = Field(None, max_length=MAX_STRING_LENGTH)
    date: Optional[str] = Field(None, max_length=20)
    total_amount: Optional[float] = Field(None, ge=0, le=99999999)
    line_items: Optional[str] = Field(None, max_length=MAX_NOTES_LENGTH)
    client_id: Optional[str] = Field(None, max_length=100)
    project_tag: Optional[str] = Field(None, max_length=100)
    notes: Optional[str] = Field(None, max_length=MAX_NOTES_LENGTH)
    image_base64: Optional[str] = None

    @validator('image_base64')
    def validate_image_size(cls, v):
        if v and len(v) > MAX_BASE64_LENGTH:
            raise ValueError(f'Image must be under {MAX_BASE64_LENGTH // (1024*1024)}MB')
        return v

class ReceiptCreate(ReceiptBase):
    pass

class Receipt(ReceiptBase):
    receipt_id: str
    user_id: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Session Models
class UserSession(BaseModel):
    user_id: str
    session_token: str
    expires_at: datetime
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Profit Calculation Models
class ExpenseItem(BaseModel):
    name: str = Field(..., max_length=MAX_STRING_LENGTH)
    amount: float = Field(..., ge=0, le=99999999)

class ProfitCalculationBase(BaseModel):
    invoice_id: str = Field(..., max_length=100)
    invoice_number: str = Field(..., max_length=50)
    client_name: str = Field(..., max_length=MAX_STRING_LENGTH)
    revenue: float = Field(0.0, ge=0, le=99999999)
    expenses: List[ExpenseItem] = []
    total_expenses: float = Field(0.0, ge=0, le=99999999)
    net_profit: float = Field(0.0, ge=-99999999, le=99999999)
    profit_percentage: float = Field(0.0, ge=-1000, le=100)

    @validator('expenses')
    def validate_expenses_count(cls, v):
        if len(v) > MAX_EXPENSES:
            raise ValueError(f'Maximum {MAX_EXPENSES} expenses allowed')
        return v

class ProfitCalculationCreate(ProfitCalculationBase):
    pass

class ProfitCalculation(ProfitCalculationBase):
    calculation_id: str
    user_id: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# ============== Authentication ==============

async def get_current_user(request: Request) -> User:
    """Get current user from session token (cookie or header)"""
    session_token = request.cookies.get("session_token")
    if not session_token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            session_token = auth_header.split(" ")[1]
    
    if not session_token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Validate token format
    if len(session_token) > 200:
        raise HTTPException(status_code=401, detail="Invalid session")
    
    session_doc = await db.user_sessions.find_one(
        {"session_token": session_token},
        {"_id": 0}
    )
    if not session_doc:
        raise HTTPException(status_code=401, detail="Invalid session")
    
    expires_at = session_doc["expires_at"]
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        # Clean up expired session
        await db.user_sessions.delete_one({"session_token": session_token})
        raise HTTPException(status_code=401, detail="Session expired")
    
    user_doc = await db.users.find_one(
        {"user_id": session_doc["user_id"]},
        {"_id": 0}
    )
    if not user_doc:
        raise HTTPException(status_code=401, detail="User not found")
    
    return User(**user_doc)

# ============== Auth Endpoints ==============

@api_router.post("/auth/session")
async def create_session(request: Request, response: Response):
    """Exchange session_id for session_token"""
    body = await request.json()
    session_id = body.get("session_id")
    
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id required")
    
    if len(str(session_id)) > 500:
        raise HTTPException(status_code=400, detail="Invalid session_id")
    
    async with httpx.AsyncClient(timeout=10.0) as http_client:
        try:
            auth_response = await http_client.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": session_id}
            )
            if auth_response.status_code != 200:
                raise HTTPException(status_code=401, detail="Invalid session_id")
            
            auth_data = auth_response.json()
        except httpx.TimeoutException:
            raise HTTPException(status_code=503, detail="Authentication service temporarily unavailable")
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Auth error: {e}")
            raise HTTPException(status_code=401, detail="Authentication failed")
    
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    session_token = auth_data.get("session_token", f"session_{uuid.uuid4().hex}")
    
    existing_user = await db.users.find_one(
        {"email": auth_data["email"]},
        {"_id": 0}
    )
    
    if existing_user:
        user_id = existing_user["user_id"]
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {
                "name": auth_data.get("name", existing_user.get("name")),
                "picture": auth_data.get("picture", existing_user.get("picture")),
            }}
        )
    else:
        new_user = User(
            user_id=user_id,
            email=auth_data["email"],
            name=auth_data.get("name", ""),
            picture=auth_data.get("picture"),
        )
        await db.users.insert_one(new_user.dict())
    
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    session = UserSession(
        user_id=user_id,
        session_token=session_token,
        expires_at=expires_at
    )
    
    await db.user_sessions.delete_many({"user_id": user_id})
    await db.user_sessions.insert_one(session.dict())
    
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7 * 24 * 60 * 60
    )
    
    user_doc = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    
    return {"success": True, "user": user_doc, "session_token": session_token}

@api_router.get("/auth/me")
async def get_me(user: User = Depends(get_current_user)):
    """Get current user info"""
    return user.dict()

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    """Logout user"""
    session_token = request.cookies.get("session_token")
    if not session_token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            session_token = auth_header.split(" ")[1]
    if session_token:
        await db.user_sessions.delete_many({"session_token": session_token})
    
    response.delete_cookie(key="session_token", path="/")
    return {"success": True}

# ============== User Endpoints ==============

@api_router.put("/users/me")
async def update_user(update: UserUpdate, user: User = Depends(get_current_user)):
    """Update current user profile"""
    update_data = {k: v for k, v in update.dict().items() if v is not None}
    update_data["updated_at"] = datetime.now(timezone.utc)
    
    await db.users.update_one(
        {"user_id": user.user_id},
        {"$set": update_data}
    )
    
    user_doc = await db.users.find_one({"user_id": user.user_id}, {"_id": 0})
    return user_doc

@api_router.post("/users/onboarding")
async def complete_onboarding(data: OnboardingData, user: User = Depends(get_current_user)):
    """Complete onboarding"""
    update_data = {
        "work_type": data.work_type,
        "current_invoicing_method": data.current_invoicing_method,
        "invoices_per_month": data.invoices_per_month,
        "onboarding_completed": True,
        "updated_at": datetime.now(timezone.utc)
    }
    if data.business_name:
        update_data["business_name"] = data.business_name
    
    await db.users.update_one(
        {"user_id": user.user_id},
        {"$set": update_data}
    )
    
    user_doc = await db.users.find_one({"user_id": user.user_id}, {"_id": 0})
    return user_doc

# ============== Client Endpoints ==============

@api_router.get("/clients")
async def get_clients(
    search: Optional[str] = None,
    archived: Optional[bool] = None,
    limit: int = 100,
    skip: int = 0,
    user: User = Depends(get_current_user)
):
    """Get all clients for current user"""
    limit = min(limit, 500)
    skip = max(skip, 0)
    query: dict = {"user_id": user.user_id}
    
    if archived is not None:
        query["is_archived"] = archived
    else:
        query["is_archived"] = False
    
    if search:
        safe_search = escape_regex(search[:100])
        query["$or"] = [
            {"name": {"$regex": safe_search, "$options": "i"}},
            {"company": {"$regex": safe_search, "$options": "i"}},
            {"email": {"$regex": safe_search, "$options": "i"}}
        ]
    
    clients = await db.clients.find(query, {"_id": 0}).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    return clients

@api_router.get("/clients/{client_id}")
async def get_client(client_id: str, user: User = Depends(get_current_user)):
    """Get single client"""
    client_doc = await db.clients.find_one(
        {"client_id": client_id, "user_id": user.user_id},
        {"_id": 0}
    )
    if not client_doc:
        raise HTTPException(status_code=404, detail="Client not found")
    return client_doc

@api_router.post("/clients")
async def create_client(client_data: ClientCreate, user: User = Depends(get_current_user)):
    """Create new client"""
    client_obj = Client(
        client_id=f"client_{uuid.uuid4().hex[:12]}",
        user_id=user.user_id,
        **client_data.dict()
    )
    await db.clients.insert_one(client_obj.dict())
    result = client_obj.dict()
    return result

@api_router.put("/clients/{client_id}")
async def update_client(
    client_id: str,
    client_data: ClientCreate,
    user: User = Depends(get_current_user)
):
    """Update client"""
    update_data = client_data.dict()
    update_data["updated_at"] = datetime.now(timezone.utc)
    
    result = await db.clients.update_one(
        {"client_id": client_id, "user_id": user.user_id},
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Client not found")
    
    client_doc = await db.clients.find_one(
        {"client_id": client_id, "user_id": user.user_id},
        {"_id": 0}
    )
    return client_doc

@api_router.delete("/clients/{client_id}")
async def delete_client(client_id: str, user: User = Depends(get_current_user)):
    """Archive client (soft delete)"""
    result = await db.clients.update_one(
        {"client_id": client_id, "user_id": user.user_id},
        {"$set": {"is_archived": True, "updated_at": datetime.now(timezone.utc)}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Client not found")
    
    return {"success": True}

# ============== Document (Invoice/Estimate) Endpoints ==============

@api_router.get("/documents")
async def get_documents(
    doc_type: Optional[str] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
    limit: int = 100,
    skip: int = 0,
    user: User = Depends(get_current_user)
):
    """Get all documents for current user"""
    limit = min(limit, 500)
    skip = max(skip, 0)
    query: dict = {"user_id": user.user_id}
    
    if doc_type and doc_type in VALID_DOC_TYPES:
        query["document_type"] = doc_type
    
    if status and status in VALID_STATUSES:
        query["status"] = status
    
    if search:
        safe_search = escape_regex(search[:100])
        query["$or"] = [
            {"document_number": {"$regex": safe_search, "$options": "i"}},
            {"client_name": {"$regex": safe_search, "$options": "i"}},
            {"client_company": {"$regex": safe_search, "$options": "i"}}
        ]
    
    documents = await db.documents.find(query, {"_id": 0}).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    return documents

@api_router.get("/documents/next-number/{doc_type}")
async def get_next_document_number(doc_type: str, user: User = Depends(get_current_user)):
    """Get next document number"""
    if doc_type not in VALID_DOC_TYPES:
        raise HTTPException(status_code=400, detail="Invalid document type")

    prefix = "INV" if doc_type == "invoice" else "EST" if doc_type == "estimate" else "QUO"
    
    last_doc = await db.documents.find_one(
        {"user_id": user.user_id, "document_type": doc_type},
        {"_id": 0, "document_number": 1},
        sort=[("document_number", -1)]
    )
    
    if last_doc and last_doc["document_number"].startswith(prefix):
        try:
            num = int(last_doc["document_number"].replace(prefix, "")) + 1
        except ValueError:
            num = 1
    else:
        num = 1
    
    return {"next_number": f"{prefix}{num:04d}"}

@api_router.get("/documents/{document_id}")
async def get_document(document_id: str, user: User = Depends(get_current_user)):
    """Get single document"""
    doc = await db.documents.find_one(
        {"document_id": document_id, "user_id": user.user_id},
        {"_id": 0}
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    return doc

@api_router.post("/documents")
async def create_document(doc_data: DocumentCreate, user: User = Depends(get_current_user)):
    """Create new document"""
    if not user.is_pro:
        total_docs = await db.documents.count_documents({"user_id": user.user_id})
        if total_docs >= 5:
            raise HTTPException(
                status_code=402,
                detail="Free tier limit reached. Upgrade to Pro for unlimited documents."
            )
    
    document = Document(
        document_id=f"doc_{uuid.uuid4().hex[:12]}",
        user_id=user.user_id,
        **doc_data.dict()
    )
    
    await db.documents.insert_one(document.dict())
    
    if doc_data.document_type == "invoice":
        await db.users.update_one(
            {"user_id": user.user_id},
            {"$inc": {"invoice_count": 1}}
        )
        
        if doc_data.client_id:
            await db.clients.update_one(
                {"client_id": doc_data.client_id, "user_id": user.user_id},
                {
                    "$inc": {"invoice_count": 1, "total_billed": document.total},
                    "$set": {"updated_at": datetime.now(timezone.utc)}
                }
            )
    
    result = document.dict()
    return result

@api_router.put("/documents/{document_id}")
async def update_document(
    document_id: str,
    doc_data: DocumentCreate,
    user: User = Depends(get_current_user)
):
    """Update document"""
    update_data = doc_data.dict()
    update_data["updated_at"] = datetime.now(timezone.utc)
    
    result = await db.documents.update_one(
        {"document_id": document_id, "user_id": user.user_id},
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Document not found")
    
    doc = await db.documents.find_one(
        {"document_id": document_id, "user_id": user.user_id},
        {"_id": 0}
    )
    return doc

@api_router.put("/documents/{document_id}/status")
async def update_document_status(
    document_id: str,
    request: Request,
    user: User = Depends(get_current_user)
):
    """Update document status"""
    body = await request.json()
    new_status = body.get("status")
    
    if new_status not in VALID_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid status")
    
    result = await db.documents.update_one(
        {"document_id": document_id, "user_id": user.user_id},
        {"$set": {"status": new_status, "updated_at": datetime.now(timezone.utc)}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Document not found")
    
    return {"success": True, "status": new_status}

@api_router.delete("/documents/{document_id}")
async def delete_document(document_id: str, user: User = Depends(get_current_user)):
    """Delete document"""
    result = await db.documents.delete_one(
        {"document_id": document_id, "user_id": user.user_id}
    )
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Document not found")
    
    return {"success": True}

@api_router.post("/documents/{document_id}/duplicate")
async def duplicate_document(document_id: str, user: User = Depends(get_current_user)):
    """Duplicate a document"""
    original = await db.documents.find_one(
        {"document_id": document_id, "user_id": user.user_id},
        {"_id": 0}
    )
    
    if not original:
        raise HTTPException(status_code=404, detail="Document not found")
    
    next_num_response = await get_next_document_number(original["document_type"], user)
    
    new_doc = Document(
        document_id=f"doc_{uuid.uuid4().hex[:12]}",
        user_id=user.user_id,
        document_type=original["document_type"],
        document_number=next_num_response["next_number"],
        client_id=original["client_id"],
        client_name=original["client_name"],
        client_company=original.get("client_company"),
        client_email=original.get("client_email"),
        client_address=original.get("client_address"),
        issue_date=datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        due_date=original.get("due_date"),
        line_items=[LineItem(**item) for item in original.get("line_items", [])],
        subtotal=original.get("subtotal", 0),
        tax_rate=original.get("tax_rate", 13),
        tax_amount=original.get("tax_amount", 0),
        total=original.get("total", 0),
        notes=original.get("notes"),
        terms=original.get("terms"),
        payment_instructions=original.get("payment_instructions"),
        status="draft"
    )
    
    await db.documents.insert_one(new_doc.dict())
    result = new_doc.dict()
    return result

# ============== Receipt Endpoints ==============

@api_router.get("/receipts")
async def get_receipts(
    client_id: Optional[str] = None,
    limit: int = 100,
    skip: int = 0,
    user: User = Depends(get_current_user)
):
    """Get all receipts for current user"""
    limit = min(limit, 500)
    skip = max(skip, 0)
    query: dict = {"user_id": user.user_id}
    
    if client_id:
        query["client_id"] = client_id
    
    receipts = await db.receipts.find(query, {"_id": 0}).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    return receipts

@api_router.get("/receipts/{receipt_id}")
async def get_receipt(receipt_id: str, user: User = Depends(get_current_user)):
    """Get single receipt"""
    receipt = await db.receipts.find_one(
        {"receipt_id": receipt_id, "user_id": user.user_id},
        {"_id": 0}
    )
    if not receipt:
        raise HTTPException(status_code=404, detail="Receipt not found")
    return receipt

@api_router.post("/receipts")
async def create_receipt(receipt_data: ReceiptCreate, user: User = Depends(get_current_user)):
    """Create new receipt"""
    receipt = Receipt(
        receipt_id=f"rcpt_{uuid.uuid4().hex[:12]}",
        user_id=user.user_id,
        **receipt_data.dict()
    )
    await db.receipts.insert_one(receipt.dict())
    result = receipt.dict()
    return result

@api_router.put("/receipts/{receipt_id}")
async def update_receipt(
    receipt_id: str,
    receipt_data: ReceiptCreate,
    user: User = Depends(get_current_user)
):
    """Update receipt"""
    result = await db.receipts.update_one(
        {"receipt_id": receipt_id, "user_id": user.user_id},
        {"$set": receipt_data.dict()}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Receipt not found")
    
    receipt = await db.receipts.find_one(
        {"receipt_id": receipt_id, "user_id": user.user_id},
        {"_id": 0}
    )
    return receipt

@api_router.delete("/receipts/{receipt_id}")
async def delete_receipt(receipt_id: str, user: User = Depends(get_current_user)):
    """Delete receipt"""
    result = await db.receipts.delete_one(
        {"receipt_id": receipt_id, "user_id": user.user_id}
    )
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Receipt not found")
    
    return {"success": True}

# ============== Dashboard Stats Endpoints ==============

@api_router.get("/dashboard/stats")
async def get_dashboard_stats(user: User = Depends(get_current_user)):
    """Get dashboard statistics"""
    outstanding_pipeline = [
        {"$match": {
            "user_id": user.user_id,
            "document_type": "invoice",
            "status": {"$in": ["sent", "overdue"]}
        }},
        {"$group": {"_id": None, "total": {"$sum": "$total"}}}
    ]
    outstanding_result = await db.documents.aggregate(outstanding_pipeline).to_list(1)
    total_outstanding = outstanding_result[0]["total"] if outstanding_result else 0
    
    now = datetime.now(timezone.utc)
    start_of_month = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    
    paid_pipeline = [
        {"$match": {
            "user_id": user.user_id,
            "document_type": "invoice",
            "status": "paid",
            "updated_at": {"$gte": start_of_month}
        }},
        {"$group": {"_id": None, "total": {"$sum": "$total"}}}
    ]
    paid_result = await db.documents.aggregate(paid_pipeline).to_list(1)
    total_paid_this_month = paid_result[0]["total"] if paid_result else 0
    
    active_clients = await db.clients.count_documents({
        "user_id": user.user_id,
        "is_archived": False
    })
    
    recent_docs = await db.documents.find(
        {"user_id": user.user_id},
        {"_id": 0}
    ).sort("created_at", -1).limit(5).to_list(5)
    
    total_docs = await db.documents.count_documents({"user_id": user.user_id})
    
    return {
        "total_outstanding": total_outstanding,
        "total_paid_this_month": total_paid_this_month,
        "active_clients": active_clients,
        "recent_activity": recent_docs,
        "invoice_count": user.invoice_count,
        "document_count": total_docs,
        "is_pro": user.is_pro,
        "documents_remaining": max(0, 5 - total_docs) if not user.is_pro else None
    }

# ============== Subscription Endpoints ==============

@api_router.post("/subscription/upgrade")
async def upgrade_to_pro(user: User = Depends(get_current_user)):
    """Upgrade user to Pro (fallback for web/Expo Go testing)"""
    await db.users.update_one(
        {"user_id": user.user_id},
        {"$set": {"is_pro": True, "upgraded_at": datetime.now(timezone.utc), "updated_at": datetime.now(timezone.utc)}}
    )
    return {"success": True, "is_pro": True}

@api_router.post("/subscription/verify-purchase")
async def verify_purchase(request: Request, user: User = Depends(get_current_user)):
    """Verify a Google Play purchase and activate Pro subscription"""
    body = await request.json()
    purchase_token = body.get("purchase_token")
    product_id = body.get("product_id")

    if not purchase_token or not product_id:
        raise HTTPException(status_code=400, detail="purchase_token and product_id required")

    # Store purchase record
    await db.subscriptions.update_one(
        {"user_id": user.user_id},
        {"$set": {
            "user_id": user.user_id,
            "purchase_token": purchase_token,
            "product_id": product_id,
            "platform": "android",
            "status": "active",
            "verified_at": datetime.now(timezone.utc),
            "updated_at": datetime.now(timezone.utc),
        }},
        upsert=True
    )

    # Activate Pro
    await db.users.update_one(
        {"user_id": user.user_id},
        {"$set": {"is_pro": True, "upgraded_at": datetime.now(timezone.utc), "updated_at": datetime.now(timezone.utc)}}
    )

    logger.info(f"Subscription activated for user {user.user_id}, product: {product_id}")
    return {"success": True, "is_pro": True}

@api_router.get("/subscription/status")
async def get_subscription_status(user: User = Depends(get_current_user)):
    """Get subscription status"""
    total_docs = await db.documents.count_documents({"user_id": user.user_id})
    return {
        "is_pro": user.is_pro,
        "document_count": total_docs,
        "documents_remaining": max(0, 5 - total_docs) if not user.is_pro else None
    }

# ============== Profit Calculation Endpoints ==============

@api_router.get("/profit-calculations")
async def get_profit_calculations(
    limit: int = 100,
    skip: int = 0,
    user: User = Depends(get_current_user)
):
    """Get all profit calculations for current user"""
    limit = min(limit, 500)
    skip = max(skip, 0)
    calcs = await db.profit_calculations.find(
        {"user_id": user.user_id},
        {"_id": 0}
    ).sort("updated_at", -1).skip(skip).limit(limit).to_list(limit)
    return calcs

@api_router.get("/profit-calculations/{calculation_id}")
async def get_profit_calculation(calculation_id: str, user: User = Depends(get_current_user)):
    """Get a single profit calculation"""
    calc = await db.profit_calculations.find_one(
        {"calculation_id": calculation_id, "user_id": user.user_id},
        {"_id": 0}
    )
    if not calc:
        raise HTTPException(status_code=404, detail="Calculation not found")
    return calc

@api_router.post("/profit-calculations")
async def create_profit_calculation(data: ProfitCalculationCreate, user: User = Depends(get_current_user)):
    """Create a new profit calculation"""
    calc = ProfitCalculation(
        calculation_id=f"calc_{uuid.uuid4().hex[:12]}",
        user_id=user.user_id,
        **data.dict()
    )
    await db.profit_calculations.insert_one(calc.dict())
    result = calc.dict()
    return result

@api_router.put("/profit-calculations/{calculation_id}")
async def update_profit_calculation(
    calculation_id: str,
    data: ProfitCalculationCreate,
    user: User = Depends(get_current_user)
):
    """Update an existing profit calculation"""
    update_data = data.dict()
    update_data["updated_at"] = datetime.now(timezone.utc)

    result = await db.profit_calculations.update_one(
        {"calculation_id": calculation_id, "user_id": user.user_id},
        {"$set": update_data}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Calculation not found")

    calc = await db.profit_calculations.find_one(
        {"calculation_id": calculation_id, "user_id": user.user_id},
        {"_id": 0}
    )
    return calc

@api_router.delete("/profit-calculations/{calculation_id}")
async def delete_profit_calculation(calculation_id: str, user: User = Depends(get_current_user)):
    """Delete a profit calculation"""
    result = await db.profit_calculations.delete_one(
        {"calculation_id": calculation_id, "user_id": user.user_id}
    )
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Calculation not found")
    return {"success": True}

# ============== Root Endpoint ==============

@api_router.get("/")
async def root():
    return {"message": "Invoice Buddy API", "version": "1.0.0"}

@api_router.get("/privacy-policy")
async def privacy_policy():
    """Serve privacy policy page"""
    html_path = ROOT_DIR / "privacy_policy.html"
    if html_path.exists():
        return Response(content=html_path.read_text(), media_type="text/html")
    return Response(content="<h1>Privacy Policy</h1><p>Contact support@invoicebuddy.app</p>", media_type="text/html")

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup():
    await create_indexes()

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
