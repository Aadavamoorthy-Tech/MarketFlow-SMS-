from fastapi import APIRouter, HTTPException, Depends
import os, requests
import middleware
from modules.misc.views import NEWS_UPDATES

from tortoise.exceptions import IntegrityError
from tortoise.transactions import in_transaction

from . import forms
from lib.cache import Cache
from lib.config import ENGINE_HOST, ENGINE_HEADERS
from modules.user.models import User
from modules.stock.models import Stock, StockEntry

CACHE = Cache()

router = APIRouter()

@router.post('/login')
async def login(form: forms.LoginForm):
    if form.username == os.environ['ADMIN_USERNAME'] and \
        form.password == os.environ['ADMIN_PASSWORD']:
            return { "token": middleware.sign_jwt({ "username": form.username, "password": form.password }) }

    raise HTTPException(401, detail={"message": "Incorrect username or password"})


@router.post('/news')
async def post_news(data: forms.NewsForm, _: None = Depends(middleware.check_admin)):
    NEWS_UPDATES.publish(data.message)
    return { "message": "News update sent successfully" }



@router.get('/stock')
async def get_status(_: None = Depends(middleware.check_admin)):
    res = requests.get(ENGINE_HOST + '/', headers=ENGINE_HEADERS)
    return res.json()

@router.post('/stock')
async def start_provider(_: None = Depends(middleware.check_admin)):
    requests.post(ENGINE_HOST + '/', headers=ENGINE_HEADERS)
    return {  "message": "Stock provider started successfully" }

@router.delete('/stock')
async def stop_provider(_: None = Depends(middleware.check_admin)):
    requests.delete(ENGINE_HOST + '/', headers=ENGINE_HEADERS)
    return {  "message": "Stock provider stopped successfully" }

@router.post('/events')
async def trigger_event(data: forms.StockEventForm, _: None = Depends(middleware.check_admin)):
    requests.post(ENGINE_HOST + '/events', json={"events": data.events}, headers=ENGINE_HEADERS)
    return { "message": "Stock event triggered successfully" }

@router.post('/patterns')
async def trigger_pattern(data: forms.StockEventForm, _: None = Depends(middleware.check_admin)):
    requests.post(ENGINE_HOST + '/patterns', json={"events": data.events}, headers=ENGINE_HEADERS)
    return { "message": "Stock pattern triggered successfully" }



@router.get('/user')
async def get_user(_: None = Depends(middleware.check_admin)):
    return {"users": [
        {"username": user.username, "verified": user.verified, "balance": user.balance}
        for user in await User.all().order_by("username")
    ]}

@router.put('/user/{username}')
async def verify_user(username: str, _: None = Depends(middleware.check_admin)):
    res = await User.filter(username=username).update(verified=True)
    if not res: raise HTTPException(404, detail={"message": "User not found!"})
    return {"message": "User verified successfully."}

@router.delete('/user/{username}')
async def suspend_user(username: str, _: None = Depends(middleware.check_admin)):
    res = await User.filter(username=username).update(verified=False)
    if not res: raise HTTPException(404, detail={"message": "User not found!"})
    return {"message": "User suspended successfully."}

@router.put('/user')
async def verify_users(form: forms.UsersForm, _: None = Depends(middleware.check_admin)):
    await User.filter(username__in=form.users).update(verified=True)
    return { "message": "Users verified successfully" }

@router.delete('/user')
async def suspend_users(form: forms.UsersForm, _: None = Depends(middleware.check_admin)):
    await User.filter(username__in=form.users).update(verified=False)
    return { "message": "Users suspended successfully" }



@router.post('/account')
async def create_account(form: forms.CreateAccountForm, _: None = Depends(middleware.check_admin)):
    username = form.username.strip()
    if not username: raise HTTPException(400, detail={"message": "Username cannot be empty"})

    user = User(username=username, password=form.password, balance=form.balance)
    user.verified = form.verified
    try: await user.save()
    except IntegrityError: raise HTTPException(400, detail={"message": "Username already taken!"})

    return {"message": f"Account '{username}' created successfully."}

@router.patch('/account/{username}')
async def update_account(username: str, form: forms.UpdateAccountForm, _: None = Depends(middleware.check_admin)):
    if form.password is None and form.balance is None:
        raise HTTPException(400, detail={"message": "Nothing to update"})

    user = await User.get_or_none(username=username)
    if not user: raise HTTPException(404, detail={"message": "User not found!"})

    if form.password is not None: user.set_password(form.password)
    if form.balance is not None: user.balance = form.balance
    await user.save()
    return {"message": f"Account '{username}' updated successfully."}

@router.delete('/account/{username}')
async def delete_account(username: str, _: None = Depends(middleware.check_admin)):
    # Holdings and transactions are removed with the user (ON DELETE CASCADE)
    res = await User.filter(username=username).delete()
    if not res: raise HTTPException(404, detail={"message": "User not found!"})
    return {"message": f"Account '{username}' deleted."}



@router.post('/stocks')
async def create_stock(form: forms.CreateStockForm, _: None = Depends(middleware.check_admin)):
    name = form.name.strip()
    if not name: raise HTTPException(400, detail={"message": "Stock name cannot be empty"})
    if await Stock.exists(name=name):
        raise HTTPException(400, detail={"message": f"A stock named '{name}' already exists"})

    async with in_transaction():
        stock = await Stock.create(name=name)
        entry = StockEntry(value=form.price, stock=stock)
        await entry.save(is_update=False)

    # Make the price available to traders right away; the engine takes over at its next candle
    CACHE.set(stock.uid.hex, str(entry))
    return {"message": f"Stock '{name}' added at ₹{form.price:.2f}.", "uid": stock.uid.hex}
