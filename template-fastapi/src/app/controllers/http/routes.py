"""ルート。サービスを呼んで結果を返すだけにする。決まりごとはここに書かない。"""

from fastapi import APIRouter, status

from ...models.entities import ItemId
from .deps import Services
from .schemas import HealthOut, ItemCreate, ItemOut

router = APIRouter()


@router.get("/health", tags=["system"])
async def health() -> HealthOut:
    return HealthOut(status="ok")


@router.get("/api/items", tags=["items"])
async def list_items(services: Services) -> list[ItemOut]:
    return [ItemOut.from_item(item) for item in await services.items.list()]


@router.post("/api/items", status_code=status.HTTP_201_CREATED, tags=["items"])
async def create_item(body: ItemCreate, services: Services) -> ItemOut:
    item = await services.items.create(body.name, body.description)
    return ItemOut.from_item(item)


@router.get("/api/items/{item_id}", tags=["items"])
async def get_item(item_id: str, services: Services) -> ItemOut:
    return ItemOut.from_item(await services.items.get(ItemId(item_id)))


@router.delete("/api/items/{item_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["items"])
async def delete_item(item_id: str, services: Services) -> None:
    await services.items.delete(ItemId(item_id))
