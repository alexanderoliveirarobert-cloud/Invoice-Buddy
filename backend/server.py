from fastapi import FastAPI, APIRouter, HTTPException, Response, Request, Depends
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'invoice_buddy')]

# Create the main app without a prefix
app = FastAPI(title="Invoice Buddy API")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ============== Pydantic Models ==============

# User Models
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
    business_logo: Optional[str] = None  # Base64 encoded
    default_tax_rate: float = 13.0  # Default Ontario HST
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
    business_name: Optional[str] = None
    business_address: Optional[str] = None
    business_phone: Optional[str] = None
    business_email: Optional[str] = None
    business_website: Optional[str] = None
    business_logo: Optional[str] = None
    default_tax_rate: Optional[float] = None
    province: Optional[str] = None
    default_terms: Optional[str] = None
    default_payment_instructions: Optional[str] = None
    stripe_connected: Optional[bool] = None
    paypal_email: Optional[str] = None
    interac_email: Optional[str] = None
    interac_question: Optional[str] = None
    interac_answer: Optional[str] = None
    work_type: Optional[str] = None
    current_invoicing_method: Optional[str] = None
    invoices_per_month: Optional[str] = None
    onboarding_completed: Optional[bool] = None

class OnboardingData(BaseModel):
    work_type: str
    current_invoicing_method: str
    invoices_per_month: str
    business_name: Optional[str] = None

# Client Models
class ClientBase(BaseModel):
    name: str
    company: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    billing_address: Optional[str] = None
    notes: Optional[str] = None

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
    description: str
    details: Optional[List[str]] = None  # Bullet list details for the item
    quantity: float = 1.0
    unit_price: float = 0.0
    total: float = 0.0

# Invoice/Estimate Models
class DocumentBase(BaseModel):
    document_type: str = "invoice"  # invoice, estimate, quote
    document_number: str
    client_id: str
    client_name: str
    client_company: Optional[str] = None
    client_email: Optional[str] = None
    client_address: Optional[str] = None
    issue_date: str
    due_date: Optional[str] = None
    line_items: List[LineItem] = []
    subtotal: float = 0.0
    tax_rate: float = 13.0
    tax_amount: float = 0.0
    total: float = 0.0
    notes: Optional[str] = None
    terms: Optional[str] = None
    payment_instructions: Optional[str] = None
    status: str = "draft"  # draft, sent, paid, overdue

class DocumentCreate(DocumentBase):
    pass

class Document(DocumentBase):
    document_id: str
    user_id: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Receipt Models
class ReceiptBase(BaseModel):
    vendor_name: Optional[str] = None
    date: Optional[str] = None
    total_amount: Optional[float] = None
    line_items: Optional[str] = None
    client_id: Optional[str] = None
    project_tag: Optional[str] = None
    notes: Optional[str] = None
    image_base64: Optional[str] = None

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
    
    # Find session
    session_doc = await db.user_sessions.find_one(
        {"session_token": session_token},
        {"_id": 0}
    )
    if not session_doc:
        raise HTTPException(status_code=401, detail="Invalid session")
    
    # Check expiry
    expires_at = session_doc["expires_at"]
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Session expired")
    
    # Get user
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
    
    # Call Emergent Auth to get user data
    async with httpx.AsyncClient() as client:
        try:
            auth_response = await client.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": session_id}
            )
            if auth_response.status_code != 200:
                raise HTTPException(status_code=401, detail="Invalid session_id")
            
            auth_data = auth_response.json()
        except Exception as e:
            logger.error(f"Auth error: {e}")
            raise HTTPException(status_code=401, detail="Authentication failed")
    
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    session_token = auth_data.get("session_token", f"session_{uuid.uuid4().hex}")
    
    # Check if user exists
    existing_user = await db.users.find_one(
        {"email": auth_data["email"]},
        {"_id": 0}
    )
    
    if existing_user:
        user_id = existing_user["user_id"]
        # Update user info if needed
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {
                "name": auth_data.get("name", existing_user.get("name")),
                "picture": auth_data.get("picture", existing_user.get("picture")),
            }}
        )
    else:
        # Create new user
        new_user = User(
            user_id=user_id,
            email=auth_data["email"],
            name=auth_data.get("name", ""),
            picture=auth_data.get("picture"),
        )
        await db.users.insert_one(new_user.dict())
    
    # Create session
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    session = UserSession(
        user_id=user_id,
        session_token=session_token,
        expires_at=expires_at
    )
    
    # Delete old sessions for this user
    await db.user_sessions.delete_many({"user_id": user_id})
    await db.user_sessions.insert_one(session.dict())
    
    # Set cookie
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7 * 24 * 60 * 60
    )
    
    # Get full user data
    user_doc = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    
    # Return session_token in response for mobile apps that can't use cookies
    return {"success": True, "user": user_doc, "session_token": session_token}

@api_router.get("/auth/me")
async def get_me(user: User = Depends(get_current_user)):
    """Get current user info"""
    return user.dict()

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    """Logout user"""
    session_token = request.cookies.get("session_token")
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

@api_router.get("/clients", response_model=List[Client])
async def get_clients(
    search: Optional[str] = None,
    archived: Optional[bool] = None,
    user: User = Depends(get_current_user)
):
    """Get all clients for current user"""
    query = {"user_id": user.user_id}
    
    if archived is not None:
        query["is_archived"] = archived
    else:
        query["is_archived"] = False
    
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"company": {"$regex": search, "$options": "i"}},
            {"email": {"$regex": search, "$options": "i"}}
        ]
    
    clients = await db.clients.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return [Client(**c) for c in clients]

@api_router.get("/clients/{client_id}", response_model=Client)
async def get_client(client_id: str, user: User = Depends(get_current_user)):
    """Get single client"""
    client = await db.clients.find_one(
        {"client_id": client_id, "user_id": user.user_id},
        {"_id": 0}
    )
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    return Client(**client)

@api_router.post("/clients", response_model=Client)
async def create_client(client_data: ClientCreate, user: User = Depends(get_current_user)):
    """Create new client"""
    client = Client(
        client_id=f"client_{uuid.uuid4().hex[:12]}",
        user_id=user.user_id,
        **client_data.dict()
    )
    await db.clients.insert_one(client.dict())
    return client

@api_router.put("/clients/{client_id}", response_model=Client)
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
    
    client = await db.clients.find_one(
        {"client_id": client_id, "user_id": user.user_id},
        {"_id": 0}
    )
    return Client(**client)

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

@api_router.get("/documents", response_model=List[Document])
async def get_documents(
    doc_type: Optional[str] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
    user: User = Depends(get_current_user)
):
    """Get all documents for current user"""
    query = {"user_id": user.user_id}
    
    if doc_type:
        query["document_type"] = doc_type
    
    if status:
        query["status"] = status
    
    if search:
        query["$or"] = [
            {"document_number": {"$regex": search, "$options": "i"}},
            {"client_name": {"$regex": search, "$options": "i"}},
            {"client_company": {"$regex": search, "$options": "i"}}
        ]
    
    documents = await db.documents.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return [Document(**d) for d in documents]

@api_router.get("/documents/{document_id}", response_model=Document)
async def get_document(document_id: str, user: User = Depends(get_current_user)):
    """Get single document"""
    doc = await db.documents.find_one(
        {"document_id": document_id, "user_id": user.user_id},
        {"_id": 0}
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    return Document(**doc)

@api_router.get("/documents/next-number/{doc_type}")
async def get_next_document_number(doc_type: str, user: User = Depends(get_current_user)):
    """Get next document number"""
    prefix = "INV" if doc_type == "invoice" else "EST" if doc_type == "estimate" else "QUO"
    
    # Find highest number
    last_doc = await db.documents.find_one(
        {"user_id": user.user_id, "document_type": doc_type},
        {"_id": 0},
        sort=[("document_number", -1)]
    )
    
    if last_doc and last_doc["document_number"].startswith(prefix):
        try:
            num = int(last_doc["document_number"].replace(prefix, "")) + 1
        except:
            num = 1
    else:
        num = 1
    
    return {"next_number": f"{prefix}{num:04d}"}

@api_router.post("/documents", response_model=Document)
async def create_document(doc_data: DocumentCreate, user: User = Depends(get_current_user)):
    """Create new document"""
    # Check invoice limit for free users
    if doc_data.document_type == "invoice" and not user.is_pro:
        if user.invoice_count >= 5:
            raise HTTPException(
                status_code=402,
                detail="Free tier limit reached. Upgrade to Pro for unlimited invoices."
            )
    
    document = Document(
        document_id=f"doc_{uuid.uuid4().hex[:12]}",
        user_id=user.user_id,
        **doc_data.dict()
    )
    
    await db.documents.insert_one(document.dict())
    
    # Increment invoice count if it's an invoice
    if doc_data.document_type == "invoice":
        await db.users.update_one(
            {"user_id": user.user_id},
            {"$inc": {"invoice_count": 1}}
        )
        
        # Update client stats
        if doc_data.client_id:
            await db.clients.update_one(
                {"client_id": doc_data.client_id, "user_id": user.user_id},
                {
                    "$inc": {"invoice_count": 1, "total_billed": document.total},
                    "$set": {"updated_at": datetime.now(timezone.utc)}
                }
            )
    
    return document

@api_router.put("/documents/{document_id}", response_model=Document)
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
    return Document(**doc)

@api_router.put("/documents/{document_id}/status")
async def update_document_status(
    document_id: str,
    request: Request,
    user: User = Depends(get_current_user)
):
    """Update document status"""
    body = await request.json()
    new_status = body.get("status")
    
    if new_status not in ["draft", "sent", "paid", "overdue"]:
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

@api_router.post("/documents/{document_id}/duplicate", response_model=Document)
async def duplicate_document(document_id: str, user: User = Depends(get_current_user)):
    """Duplicate a document"""
    original = await db.documents.find_one(
        {"document_id": document_id, "user_id": user.user_id},
        {"_id": 0}
    )
    
    if not original:
        raise HTTPException(status_code=404, detail="Document not found")
    
    # Get next number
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
    return new_doc

# ============== Receipt Endpoints ==============

@api_router.get("/receipts", response_model=List[Receipt])
async def get_receipts(
    client_id: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    user: User = Depends(get_current_user)
):
    """Get all receipts for current user"""
    query = {"user_id": user.user_id}
    
    if client_id:
        query["client_id"] = client_id
    
    receipts = await db.receipts.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return [Receipt(**r) for r in receipts]

@api_router.get("/receipts/{receipt_id}", response_model=Receipt)
async def get_receipt(receipt_id: str, user: User = Depends(get_current_user)):
    """Get single receipt"""
    receipt = await db.receipts.find_one(
        {"receipt_id": receipt_id, "user_id": user.user_id},
        {"_id": 0}
    )
    if not receipt:
        raise HTTPException(status_code=404, detail="Receipt not found")
    return Receipt(**receipt)

@api_router.post("/receipts", response_model=Receipt)
async def create_receipt(receipt_data: ReceiptCreate, user: User = Depends(get_current_user)):
    """Create new receipt"""
    receipt = Receipt(
        receipt_id=f"rcpt_{uuid.uuid4().hex[:12]}",
        user_id=user.user_id,
        **receipt_data.dict()
    )
    await db.receipts.insert_one(receipt.dict())
    return receipt

@api_router.put("/receipts/{receipt_id}", response_model=Receipt)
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
    return Receipt(**receipt)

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
    # Total outstanding (sent but not paid invoices)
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
    
    # Total paid this month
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
    
    # Active clients count
    active_clients = await db.clients.count_documents({
        "user_id": user.user_id,
        "is_archived": False
    })
    
    # Recent activity (last 5 documents)
    recent_docs = await db.documents.find(
        {"user_id": user.user_id},
        {"_id": 0}
    ).sort("created_at", -1).limit(5).to_list(5)
    
    return {
        "total_outstanding": total_outstanding,
        "total_paid_this_month": total_paid_this_month,
        "active_clients": active_clients,
        "recent_activity": recent_docs,
        "invoice_count": user.invoice_count,
        "is_pro": user.is_pro,
        "invoices_remaining": max(0, 5 - user.invoice_count) if not user.is_pro else None
    }

# ============== Subscription Endpoints ==============

@api_router.post("/subscription/upgrade")
async def upgrade_to_pro(user: User = Depends(get_current_user)):
    """Upgrade user to Pro (mock implementation - would connect to Google Play Billing)"""
    # In a real implementation, this would verify the purchase with Google Play
    await db.users.update_one(
        {"user_id": user.user_id},
        {"$set": {"is_pro": True, "updated_at": datetime.now(timezone.utc)}}
    )
    return {"success": True, "is_pro": True}

@api_router.get("/subscription/status")
async def get_subscription_status(user: User = Depends(get_current_user)):
    """Get subscription status"""
    return {
        "is_pro": user.is_pro,
        "invoice_count": user.invoice_count,
        "invoices_remaining": max(0, 5 - user.invoice_count) if not user.is_pro else None
    }

# ============== Profit Calculation Models ==============

class ExpenseItem(BaseModel):
    name: str
    amount: float

class ProfitCalculationBase(BaseModel):
    invoice_id: str
    invoice_number: str
    client_name: str
    revenue: float
    expenses: List[ExpenseItem] = []
    total_expenses: float = 0.0
    net_profit: float = 0.0
    profit_percentage: float = 0.0

class ProfitCalculationCreate(ProfitCalculationBase):
    pass

class ProfitCalculation(ProfitCalculationBase):
    calculation_id: str
    user_id: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# ============== Profit Calculation Endpoints ==============

@api_router.get("/profit-calculations")
async def get_profit_calculations(user: User = Depends(get_current_user)):
    """Get all profit calculations for current user"""
    calcs = await db.profit_calculations.find(
        {"user_id": user.user_id},
        {"_id": 0}
    ).sort("updated_at", -1).to_list(1000)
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

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
