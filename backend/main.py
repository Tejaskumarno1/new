from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from sqlalchemy.dialects.sqlite import insert
import models, database
from pydantic import BaseModel, Field
from typing import List, Optional
import datetime

models.Base.metadata.create_all(bind=database.engine)

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

def get_db():
    db = database.SessionLocal()
    try:
        yield db
    finally:
        db.close()

class TransactionRequest(BaseModel):
    transaction_id: str = Field(..., description="Unique ID for idempotency")
    user_id: str = Field(..., min_length=1, max_length=100)
    amount: float = Field(..., gt=0, lt=1000000, description="Amount of points must be positive and less than 1,000,000 to prevent manipulation")

class UserSummary(BaseModel):
    user_id: str
    total_points: float
    transaction_count: int
    last_active: datetime.datetime

@app.post("/transaction")
def process_transaction(tx: TransactionRequest, db: Session = Depends(get_db)):
    try:
        # 1. Insert transaction. This handles duplicate requests gracefully due to the primary key.
        db_tx = models.Transaction(
            transaction_id=tx.transaction_id,
            user_id=tx.user_id,
            amount=tx.amount,
            timestamp=datetime.datetime.utcnow()
        )
        db.add(db_tx)
        # Flush to catch IntegrityError early
        db.flush()
        
        # 2. Update user score atomically using SQLite UPSERT
        stmt = insert(models.UserScore).values(
            user_id=tx.user_id,
            total_points=tx.amount,
            transaction_count=1,
            last_active=db_tx.timestamp
        )
        stmt = stmt.on_conflict_do_update(
            index_elements=['user_id'],
            set_=dict(
                total_points=models.UserScore.total_points + stmt.excluded.total_points,
                transaction_count=models.UserScore.transaction_count + 1,
                last_active=stmt.excluded.last_active
            )
        )
        db.execute(stmt)
        db.commit()
    except IntegrityError:
        db.rollback()
        return {"status": "ignored", "message": "Transaction already processed"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))
        
    return {"status": "success", "message": "Transaction applied successfully"}

@app.get("/summary/{user_id}", response_model=UserSummary)
def get_summary(user_id: str, db: Session = Depends(get_db)):
    user_score = db.query(models.UserScore).filter(models.UserScore.user_id == user_id).first()
    if not user_score:
        raise HTTPException(status_code=404, detail="User not found")
    return user_score

@app.get("/ranking")
def get_ranking(db: Session = Depends(get_db)):
    # Ranking logic:
    # 1. Total points (descending)
    # 2. Transaction count (descending) - active users get a slight edge if points tie
    # 3. Last active (ascending) - users who reached the score earlier get a slight edge
    rankings = db.query(models.UserScore).order_by(
        models.UserScore.total_points.desc(),
        models.UserScore.transaction_count.desc(),
        models.UserScore.last_active.asc()
    ).limit(100).all()
    
    return [
        {
            "rank": i + 1,
            "user_id": r.user_id,
            "total_points": r.total_points,
            "transaction_count": r.transaction_count
        }
        for i, r in enumerate(rankings)
    ]
