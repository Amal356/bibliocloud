from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class BookCreate(BaseModel):
    title: str = Field(min_length=1)
    author: str = Field(min_length=1)
    isbn: str = Field(min_length=10, max_length=20)
    category: Optional[str] = None
    total_copies: int = Field(default=1, ge=1)


class BookOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    author: str
    isbn: str
    category: Optional[str]
    total_copies: int
    available_copies: int


class LoanCreate(BaseModel):
    book_id: int


class LoanOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    book_id: int
    user_id: str
    borrowed_at: datetime
    due_date: datetime
    returned_at: Optional[datetime]
