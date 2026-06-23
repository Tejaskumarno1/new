from sqlalchemy import Column, Integer, String, DateTime, Float
from database import Base
import datetime

class UserScore(Base):
    __tablename__ = "user_scores"

    user_id = Column(String, primary_key=True, index=True)
    total_points = Column(Float, default=0.0)
    transaction_count = Column(Integer, default=0)
    last_active = Column(DateTime, default=datetime.datetime.utcnow)

class Transaction(Base):
    __tablename__ = "transactions"

    transaction_id = Column(String, primary_key=True, index=True)
    user_id = Column(String, index=True)
    amount = Column(Float)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)
