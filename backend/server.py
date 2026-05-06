from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional, Dict
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt
from bson import ObjectId
from emergentintegrations.payments.stripe.checkout import StripeCheckout, CheckoutSessionResponse, CheckoutStatusResponse, CheckoutSessionRequest

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
JWT_ALGORITHM = "HS256"
JWT_SECRET = os.environ.get("JWT_SECRET", "parking-system-secret-key-change-in-production-12345678")

# Parking Configuration
PARKING_CAPACITY = 1500

# Stripe Configuration
STRIPE_API_KEY = os.environ.get("STRIPE_API_KEY")

# Parking fee (defined server-side to prevent price manipulation)
PARKING_FEE = 11.50

# Create the main app
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ============== MODELS ==============

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str
    role: str = "guard"

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    email: str
    name: str
    role: str

class TicketCreate(BaseModel):
    full_name: str
    license_plate: str
    email: Optional[str] = None

class TicketResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    full_name: str
    license_plate: str
    email: Optional[str] = None
    status: str  # active, used, invalid
    payment_status: str  # pending, completed, failed
    created_at: str
    used_at: Optional[str] = None

class CreateCheckoutRequest(BaseModel):
    ticket_id: str
    origin_url: str

class ParkingStatus(BaseModel):
    capacity: int
    occupied: int
    available: int
    is_closed: bool

class ActivityLogEntry(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    ticket_id: str
    full_name: str
    license_plate: str
    action: str
    timestamp: str
    guard_name: Optional[str] = None

# ============== PASSWORD HASHING ==============

def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password.encode("utf-8"), salt)
    return hashed.decode("utf-8")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))

# ============== JWT TOKENS ==============

def create_access_token(user_id: str, email: str, role: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(hours=24),
        "type": "access"
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="No autenticado")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Tipo de token inválido")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="Usuario no encontrado")
        return {
            "id": str(user["_id"]),
            "email": user["email"],
            "name": user["name"],
            "role": user["role"]
        }
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expirado")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token inválido")

# ============== AUTH ENDPOINTS ==============

@api_router.post("/auth/login")
async def login(credentials: UserLogin, response: Response):
    email = credentials.email.lower()
    user = await db.users.find_one({"email": email})
    if not user:
        raise HTTPException(status_code=401, detail="Credenciales inválidas")
    if not verify_password(credentials.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Credenciales inválidas")
    
    access_token = create_access_token(str(user["_id"]), user["email"], user["role"])
    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        secure=False,
        samesite="lax",
        max_age=86400,
        path="/"
    )
    return {
        "id": str(user["_id"]),
        "email": user["email"],
        "name": user["name"],
        "role": user["role"]
    }

@api_router.get("/auth/me")
async def get_me(request: Request):
    user = await get_current_user(request)
    return user

@api_router.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    return {"message": "Sesión cerrada exitosamente"}

# ============== TICKET ENDPOINTS ==============

@api_router.post("/tickets", response_model=TicketResponse)
async def create_ticket(ticket: TicketCreate):
    # Check if parking is closed
    settings = await db.parking_settings.find_one({})
    if settings and settings.get("is_closed", False):
        raise HTTPException(status_code=400, detail="El estacionamiento está cerrado para nuevos registros")
    
    # Check capacity
    occupied = await db.tickets.count_documents({"status": "used"})
    if occupied >= PARKING_CAPACITY:
        raise HTTPException(status_code=400, detail="El estacionamiento está lleno")
    
    ticket_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc)
    
    ticket_doc = {
        "id": ticket_id,
        "full_name": ticket.full_name,
        "license_plate": ticket.license_plate.upper(),
        "email": ticket.email or "",
        "status": "active",
        "payment_status": "pending",
        "created_at": now.isoformat(),
        "used_at": None
    }
    
    await db.tickets.insert_one(ticket_doc)
    return TicketResponse(**ticket_doc)

@api_router.post("/tickets/{ticket_id}/pay")
async def process_payment(ticket_id: str):
    """Legacy mock payment endpoint - kept for backwards compatibility"""
    ticket = await db.tickets.find_one({"id": ticket_id}, {"_id": 0})
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket no encontrado")
    
    if ticket["payment_status"] == "completed":
        raise HTTPException(status_code=400, detail="El pago ya fue completado")
    
    await db.tickets.update_one(
        {"id": ticket_id},
        {"$set": {"payment_status": "completed"}}
    )
    
    updated_ticket = await db.tickets.find_one({"id": ticket_id}, {"_id": 0})
    return TicketResponse(**updated_ticket)

# ============== STRIPE PAYMENT ENDPOINTS ==============

@api_router.post("/checkout/session")
async def create_checkout_session(req: CreateCheckoutRequest, http_request: Request):
    ticket = await db.tickets.find_one({"id": req.ticket_id}, {"_id": 0})
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket no encontrado")
    
    if ticket["payment_status"] == "completed":
        raise HTTPException(status_code=400, detail="El pago ya fue completado")
    
    # Build URLs from frontend origin
    success_url = f"{req.origin_url}/payment-success?session_id={{CHECKOUT_SESSION_ID}}&ticket_id={req.ticket_id}"
    cancel_url = f"{req.origin_url}/payment/{req.ticket_id}"
    
    # Initialize Stripe
    host_url = str(http_request.base_url)
    webhook_url = f"{host_url}api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
    
    # Create checkout session with server-defined amount
    checkout_request = CheckoutSessionRequest(
        amount=PARKING_FEE,
        currency="usd",
        success_url=success_url,
        cancel_url=cancel_url,
        metadata={
            "ticket_id": req.ticket_id,
            "full_name": ticket["full_name"],
            "license_plate": ticket["license_plate"]
        }
    )
    
    session: CheckoutSessionResponse = await stripe_checkout.create_checkout_session(checkout_request)
    
    # Create payment transaction record
    transaction_doc = {
        "id": str(uuid.uuid4()),
        "session_id": session.session_id,
        "ticket_id": req.ticket_id,
        "amount": PARKING_FEE,
        "currency": "usd",
        "payment_status": "initiated",
        "metadata": {
            "ticket_id": req.ticket_id,
            "full_name": ticket["full_name"],
            "license_plate": ticket["license_plate"]
        },
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.payment_transactions.insert_one(transaction_doc)
    
    return {"url": session.url, "session_id": session.session_id}

@api_router.get("/checkout/status/{session_id}")
async def get_checkout_status(session_id: str, http_request: Request):
    # First check local payment_transactions (webhook updates this)
    transaction = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
    
    if not transaction:
        raise HTTPException(status_code=404, detail="Sesión de pago no encontrada")
    
    # If already completed locally (via webhook), return immediately
    if transaction["payment_status"] == "completed":
        return {
            "status": "complete",
            "payment_status": "paid",
            "amount_total": int(transaction["amount"] * 100),
            "currency": transaction["currency"],
            "metadata": transaction.get("metadata", {}),
            "ticket_id": transaction["ticket_id"]
        }
    
    # Try Stripe API as fallback (may fail with proxy key)
    try:
        host_url = str(http_request.base_url)
        webhook_url = f"{host_url}api/webhook/stripe"
        stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
        
        checkout_status: CheckoutStatusResponse = await stripe_checkout.get_checkout_status(session_id)
        
        if checkout_status.payment_status == "paid":
            if transaction["payment_status"] != "completed":
                await db.payment_transactions.update_one(
                    {"session_id": session_id},
                    {"$set": {"payment_status": "completed", "updated_at": datetime.now(timezone.utc).isoformat()}}
                )
                await db.tickets.update_one(
                    {"id": transaction["ticket_id"]},
                    {"$set": {"payment_status": "completed"}}
                )
            return {
                "status": checkout_status.status,
                "payment_status": checkout_status.payment_status,
                "amount_total": checkout_status.amount_total,
                "currency": checkout_status.currency,
                "metadata": checkout_status.metadata,
                "ticket_id": transaction["ticket_id"]
            }
        elif checkout_status.status == "expired":
            await db.payment_transactions.update_one(
                {"session_id": session_id},
                {"$set": {"payment_status": "expired", "updated_at": datetime.now(timezone.utc).isoformat()}}
            )
            return {
                "status": "expired",
                "payment_status": "unpaid",
                "amount_total": checkout_status.amount_total,
                "currency": checkout_status.currency,
                "metadata": checkout_status.metadata,
                "ticket_id": transaction["ticket_id"]
            }
    except Exception as e:
        logger.warning(f"Stripe status check fallback failed: {str(e)}")
    
    # Return current local state (webhook will update it)
    return {
        "status": "open",
        "payment_status": transaction["payment_status"],
        "amount_total": int(transaction["amount"] * 100),
        "currency": transaction["currency"],
        "metadata": transaction.get("metadata", {}),
        "ticket_id": transaction["ticket_id"]
    }

@api_router.post("/webhook/stripe")
async def stripe_webhook(request: Request):
    body = await request.body()
    signature = request.headers.get("Stripe-Signature", "")
    
    if not body:
        raise HTTPException(status_code=400, detail="Cuerpo de solicitud vacío")
    
    host_url = str(request.base_url)
    webhook_url = f"{host_url}api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
    
    try:
        webhook_response = await stripe_checkout.handle_webhook(body, signature)
        
        if hasattr(webhook_response, 'payment_status') and webhook_response.payment_status == "paid":
            session_id = webhook_response.session_id
            transaction = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
            
            if transaction and transaction["payment_status"] != "completed":
                await db.payment_transactions.update_one(
                    {"session_id": session_id},
                    {"$set": {"payment_status": "completed", "updated_at": datetime.now(timezone.utc).isoformat()}}
                )
                await db.tickets.update_one(
                    {"id": transaction["ticket_id"]},
                    {"$set": {"payment_status": "completed"}}
                )
                logger.info(f"Webhook: Pago completado para ticket {transaction['ticket_id']}")
        
        return {"status": "ok"}
    except Exception as e:
        logger.error(f"Error en webhook: {str(e)}")
        raise HTTPException(status_code=400, detail=f"Error procesando webhook: {str(e)}")

@api_router.get("/tickets/{ticket_id}", response_model=TicketResponse)
async def get_ticket(ticket_id: str):
    ticket = await db.tickets.find_one({"id": ticket_id}, {"_id": 0})
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket no encontrado")
    return TicketResponse(**ticket)

@api_router.post("/tickets/{ticket_id}/verify")
async def verify_ticket(ticket_id: str, request: Request):
    user = await get_current_user(request)
    if user["role"] not in ["guard", "admin"]:
        raise HTTPException(status_code=403, detail="Acceso denegado")
    
    ticket = await db.tickets.find_one({"id": ticket_id}, {"_id": 0})
    if not ticket:
        return {
            "valid": False,
            "status": "invalid",
            "message": "Ticket no encontrado"
        }
    
    if ticket["status"] == "used":
        return {
            "valid": False,
            "status": "already_used",
            "message": "Este código QR ya ha sido utilizado",
            "ticket": TicketResponse(**ticket).model_dump()
        }
    
    if ticket["payment_status"] != "completed":
        return {
            "valid": False,
            "status": "unpaid",
            "message": "Pago no completado",
            "ticket": TicketResponse(**ticket).model_dump()
        }
    
    # Check capacity
    settings = await db.parking_settings.find_one({})
    if settings and settings.get("is_closed", False):
        return {
            "valid": False,
            "status": "parking_closed",
            "message": "El estacionamiento está cerrado",
            "ticket": TicketResponse(**ticket).model_dump()
        }
    
    occupied = await db.tickets.count_documents({"status": "used"})
    if occupied >= PARKING_CAPACITY:
        return {
            "valid": False,
            "status": "parking_full",
            "message": "El estacionamiento está lleno",
            "ticket": TicketResponse(**ticket).model_dump()
        }
    
    return {
        "valid": True,
        "status": "valid",
        "message": "Ticket válido - listo para acceso",
        "ticket": TicketResponse(**ticket).model_dump()
    }

@api_router.post("/tickets/{ticket_id}/allow-access")
async def allow_access(ticket_id: str, request: Request):
    user = await get_current_user(request)
    if user["role"] not in ["guard", "admin"]:
        raise HTTPException(status_code=403, detail="Acceso denegado")
    
    ticket = await db.tickets.find_one({"id": ticket_id}, {"_id": 0})
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket no encontrado")
    
    if ticket["status"] == "used":
        raise HTTPException(status_code=400, detail="El ticket ya fue utilizado")
    
    if ticket["payment_status"] != "completed":
        raise HTTPException(status_code=400, detail="Pago no completado")
    
    now = datetime.now(timezone.utc)
    await db.tickets.update_one(
        {"id": ticket_id},
        {"$set": {"status": "used", "used_at": now.isoformat()}}
    )
    
    # Log the activity
    log_entry = {
        "id": str(uuid.uuid4()),
        "ticket_id": ticket_id,
        "full_name": ticket["full_name"],
        "license_plate": ticket["license_plate"],
        "action": "entry",
        "timestamp": now.isoformat(),
        "guard_name": user["name"]
    }
    await db.activity_logs.insert_one(log_entry)
    
    updated_ticket = await db.tickets.find_one({"id": ticket_id}, {"_id": 0})
    return {
        "success": True,
        "message": "Acceso concedido",
        "ticket": TicketResponse(**updated_ticket).model_dump()
    }

# ============== PARKING ENDPOINTS ==============

@api_router.get("/parking/status", response_model=ParkingStatus)
async def get_parking_status():
    occupied = await db.tickets.count_documents({"status": "used"})
    settings = await db.parking_settings.find_one({})
    is_closed = settings.get("is_closed", False) if settings else False
    
    return ParkingStatus(
        capacity=PARKING_CAPACITY,
        occupied=occupied,
        available=PARKING_CAPACITY - occupied,
        is_closed=is_closed
    )

@api_router.post("/parking/toggle")
async def toggle_parking(request: Request):
    user = await get_current_user(request)
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Se requiere acceso de administrador")
    
    settings = await db.parking_settings.find_one({})
    current_status = settings.get("is_closed", False) if settings else False
    new_status = not current_status
    
    await db.parking_settings.update_one(
        {},
        {"$set": {"is_closed": new_status}},
        upsert=True
    )
    
    return {"is_closed": new_status, "message": f"Estacionamiento {'cerrado' if new_status else 'abierto'}"}

# ============== ADMIN ENDPOINTS ==============

@api_router.get("/admin/stats")
async def get_admin_stats(request: Request):
    user = await get_current_user(request)
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Se requiere acceso de administrador")
    
    total_tickets = await db.tickets.count_documents({})
    active_tickets = await db.tickets.count_documents({"status": "active", "payment_status": "completed"})
    used_tickets = await db.tickets.count_documents({"status": "used"})
    pending_payment = await db.tickets.count_documents({"payment_status": "pending"})
    
    return {
        "capacity": PARKING_CAPACITY,
        "occupied": used_tickets,
        "available": PARKING_CAPACITY - used_tickets,
        "total_tickets": total_tickets,
        "active_tickets": active_tickets,
        "used_tickets": used_tickets,
        "pending_payment": pending_payment
    }

@api_router.get("/admin/logs", response_model=List[ActivityLogEntry])
async def get_activity_logs(request: Request, limit: int = 50):
    user = await get_current_user(request)
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Se requiere acceso de administrador")
    
    logs = await db.activity_logs.find({}, {"_id": 0}).sort("timestamp", -1).limit(limit).to_list(limit)
    return [ActivityLogEntry(**log) for log in logs]

# ============== ROOT ENDPOINT ==============

@api_router.get("/")
async def root():
    return {"message": "API de Control de Acceso al Estacionamiento"}

# Include the router in the main app
app.include_router(api_router)

# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ============== STARTUP EVENTS ==============

@app.on_event("startup")
async def startup_event():
    # Create indexes
    await db.users.create_index("email", unique=True)
    await db.tickets.create_index("id", unique=True)
    await db.activity_logs.create_index("timestamp")
    await db.payment_transactions.create_index("session_id", unique=True)
    await db.payment_transactions.create_index("ticket_id")
    
    # Seed admin and guard users
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@parking.com")
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
    guard_email = os.environ.get("GUARD_EMAIL", "guard@parking.com")
    guard_password = os.environ.get("GUARD_PASSWORD", "guard123")
    
    # Seed admin
    existing_admin = await db.users.find_one({"email": admin_email})
    if not existing_admin:
        await db.users.insert_one({
            "email": admin_email,
            "password_hash": hash_password(admin_password),
            "name": "Admin User",
            "role": "admin",
            "created_at": datetime.now(timezone.utc).isoformat()
        })
        logger.info(f"Admin user created: {admin_email}")
    
    # Seed guard
    existing_guard = await db.users.find_one({"email": guard_email})
    if not existing_guard:
        await db.users.insert_one({
            "email": guard_email,
            "password_hash": hash_password(guard_password),
            "name": "Security Guard",
            "role": "guard",
            "created_at": datetime.now(timezone.utc).isoformat()
        })
        logger.info(f"Guard user created: {guard_email}")
    
    # Initialize parking settings
    settings = await db.parking_settings.find_one({})
    if not settings:
        await db.parking_settings.insert_one({"is_closed": False})
    
    logger.info("Startup complete")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
