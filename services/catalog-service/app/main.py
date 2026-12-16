from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

from fastapi import Depends, FastAPI, HTTPException, Response, status
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest
from sqlalchemy import func, or_, select, text
from sqlalchemy.orm import Session

from app import config, metrics
from app.db import Base, engine, get_db
from app.models import Book, Loan
from app.notifier import send_notification
from app.schemas import BookCreate, BookOut, LoanCreate, LoanOut
from app.security import admin_user, current_user


def now() -> datetime:
    # UTC sans fuseau, compatible PostgreSQL et SQLite
    return datetime.now(timezone.utc).replace(tzinfo=None)


@asynccontextmanager
async def lifespan(_: FastAPI):
    if not config.JWT_SECRET:
        raise RuntimeError("JWT_SECRET est obligatoire")
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="BiblioCloud - catalog-service", version="1.0.0", lifespan=lifespan)
app.middleware("http")(metrics.metrics_middleware)


# ---------- Livres ----------

@app.get("/books", response_model=list[BookOut])
def list_books(search: str | None = None, db: Session = Depends(get_db)):
    query = select(Book).order_by(Book.title)
    if search:
        pattern = f"%{search.lower()}%"
        query = query.where(or_(func.lower(Book.title).like(pattern), func.lower(Book.author).like(pattern)))
    return db.scalars(query).all()


@app.get("/books/{book_id}", response_model=BookOut)
def get_book(book_id: int, db: Session = Depends(get_db)):
    book = db.get(Book, book_id)
    if not book:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Livre introuvable")
    return book


@app.post("/books", response_model=BookOut, status_code=201)
def create_book(data: BookCreate, db: Session = Depends(get_db), _admin: dict = Depends(admin_user)):
    if db.scalar(select(Book).where(Book.isbn == data.isbn)):
        raise HTTPException(status.HTTP_409_CONFLICT, "ISBN déjà présent dans le catalogue")
    book = Book(**data.model_dump(), available_copies=data.total_copies)
    db.add(book)
    db.commit()
    db.refresh(book)
    return book


@app.delete("/books/{book_id}", status_code=204)
def delete_book(book_id: int, db: Session = Depends(get_db), _admin: dict = Depends(admin_user)):
    book = db.get(Book, book_id)
    if not book:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Livre introuvable")
    if book.available_copies < book.total_copies:
        raise HTTPException(status.HTTP_409_CONFLICT, "Des exemplaires sont encore empruntés")
    db.delete(book)
    db.commit()


# ---------- Emprunts ----------

@app.post("/loans", response_model=LoanOut, status_code=201)
def borrow(data: LoanCreate, db: Session = Depends(get_db), user: dict = Depends(current_user)):
    book = db.get(Book, data.book_id)
    if not book:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Livre introuvable")
    if book.available_copies < 1:
        raise HTTPException(status.HTTP_409_CONFLICT, "Aucun exemplaire disponible")
    already = db.scalar(
        select(Loan).where(Loan.book_id == book.id, Loan.user_id == user["sub"], Loan.returned_at.is_(None))
    )
    if already:
        raise HTTPException(status.HTTP_409_CONFLICT, "Vous avez déjà emprunté ce livre")

    book.available_copies -= 1
    loan = Loan(book_id=book.id, user_id=user["sub"], borrowed_at=now(),
                due_date=now() + timedelta(days=config.LOAN_DAYS))
    db.add(loan)
    db.commit()
    db.refresh(loan)

    metrics.LOANS_CREATED.inc()
    metrics.ACTIVE_LOANS.inc()
    send_notification(user["sub"], "LOAN_CONFIRMED",
                      f"Emprunt confirmé : « {book.title} », à rendre avant le {loan.due_date:%d/%m/%Y}.", loan.id)
    return loan


@app.post("/loans/{loan_id}/return", response_model=LoanOut)
def return_book(loan_id: int, db: Session = Depends(get_db), user: dict = Depends(current_user)):
    loan = db.get(Loan, loan_id)
    if not loan:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Emprunt introuvable")
    if loan.user_id != user["sub"] and user.get("role") != "admin":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Cet emprunt ne vous appartient pas")
    if loan.returned_at:
        raise HTTPException(status.HTTP_409_CONFLICT, "Livre déjà rendu")

    loan.returned_at = now()
    loan.book.available_copies += 1
    db.commit()
    db.refresh(loan)

    metrics.LOANS_RETURNED.inc()
    metrics.ACTIVE_LOANS.dec()
    send_notification(loan.user_id, "RETURN_CONFIRMED", f"Retour enregistré : « {loan.book.title} ».", loan.id)
    return loan


@app.get("/loans/me", response_model=list[LoanOut])
def my_loans(db: Session = Depends(get_db), user: dict = Depends(current_user)):
    return db.scalars(select(Loan).where(Loan.user_id == user["sub"]).order_by(Loan.borrowed_at.desc())).all()


@app.post("/loans/check-overdue")
def check_overdue(db: Session = Depends(get_db), _admin: dict = Depends(admin_user)):
    """Envoie une alerte de retard pour chaque emprunt dépassé (appelé par un CronJob K8s)."""
    overdue = db.scalars(
        select(Loan).where(Loan.returned_at.is_(None), Loan.due_date < now(), Loan.overdue_notified == 0)
    ).all()
    for loan in overdue:
        send_notification(loan.user_id, "LOAN_OVERDUE",
                          f"Retard : « {loan.book.title} » devait être rendu le {loan.due_date:%d/%m/%Y}.", loan.id)
        loan.overdue_notified = 1
    db.commit()
    return {"overdue_notified": len(overdue)}


# ---------- Supervision ----------

@app.get("/health")
def health(response: Response, db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
        return {"status": "UP", "service": "catalog-service"}
    except Exception:
        response.status_code = 503
        return {"status": "DOWN", "service": "catalog-service"}


@app.get("/metrics")
def prometheus_metrics():
    return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)
