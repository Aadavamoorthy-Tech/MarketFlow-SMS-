from fastapi import APIRouter, Depends, HTTPException
import requests, os, asyncio, json
import middleware
from lib.cache import Cache
from lib.config import MIRA_HOST
from lib.pubsub import PubSub
from . import logic, consumer


def market_broadcast(msg):
    loop = asyncio.new_event_loop()
    loop.run_until_complete(consumer.market_layer.group_send(
        "stocks", 
        {
            "type": "market.update",
            "data": json.loads(msg['data'])
        }
    ))
    loop.close()

CACHE = Cache()
MARKET_UPDATES = PubSub(CACHE, "market_update")
MARKET_UPDATES.subscribe(market_broadcast)

router = APIRouter()

@router.get('/')
async def get_stocks():
    return await logic.get_stocks()

router.add_websocket_route('/', consumer.StockConsumer.as_asgi())

@router.get('/mira/{stock_id}')
async def ask_mira(stock_id: str, user: str = Depends(middleware.get_user)):
    if MIRA_HOST is None:
        raise HTTPException(503, detail={"message": "Mira is not available on this deployment"})
    data = await logic.ask_mira(user, stock_id, CACHE)
    res = requests.post(MIRA_HOST + '/', json=data)
    return res.json()