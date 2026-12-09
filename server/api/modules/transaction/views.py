from fastapi import APIRouter, Depends, Query
from . import logic, forms
import middleware

router = APIRouter()

@router.post('/{stock_id}')
async def transact(stock_id: str, form: forms.TransactForm, user: str = Depends(middleware.get_user)):
    return await logic.transact(stock_id, form.units, user)

@router.get('/')
async def get_transaction(
    page: int = Query(1, ge=1), limit: int = Query(25, ge=1, le=100), search: str = Query("", max_length=100),
    user: str = Depends(middleware.get_user)
):
    return await logic.get_transactions(user, page, limit, search.strip())
