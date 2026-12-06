from pydantic import BaseModel, Field

class NewsForm(BaseModel):
    message: str

class LoginForm(BaseModel):
    username: str
    password: str

class StockEventForm(BaseModel):
    events: list[dict]

class UsersForm(BaseModel):
    users: list[str]

class CreateAccountForm(BaseModel):
    username: str = Field(min_length=1, max_length=255)
    password: str = Field(min_length=1)
    balance: float = Field(default=100000, ge=0)
    verified: bool = True

class UpdateAccountForm(BaseModel):
    password: str | None = Field(default=None, min_length=1)
    balance: float | None = Field(default=None, ge=0)

class CreateStockForm(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    price: float = Field(gt=0)
