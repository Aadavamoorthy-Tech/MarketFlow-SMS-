from fastapi import APIRouter
import asyncio, json
from lib.cache import Cache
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
