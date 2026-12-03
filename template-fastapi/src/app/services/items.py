"""アイテムのサービス。必ず守る決まりはここ（と models）に書く。"""

import uuid
from datetime import UTC, datetime

from ..models.entities import Item, ItemId, validate_item_fields
from ..models.errors import NotFound
from .interfaces import Clock, IdGenerator, ItemRepository


def _now() -> datetime:
    return datetime.now(UTC)


def _new_id() -> ItemId:
    return ItemId(uuid.uuid4().hex)


class ItemService:
    def __init__(
        self,
        repository: ItemRepository,
        clock: Clock = _now,
        new_id: IdGenerator = _new_id,
    ) -> None:
        self._repository = repository
        self._clock = clock
        self._new_id = new_id

    async def create(self, name: str, description: str = "") -> Item:
        name, description = validate_item_fields(name, description)
        item = Item(id=self._new_id(), name=name, description=description, created_at=self._clock())
        await self._repository.add(item)
        return item

    async def get(self, item_id: ItemId) -> Item:
        item = await self._repository.get(item_id)
        if item is None:
            raise NotFound("アイテムが見つかりません")
        return item

    async def list(self) -> list[Item]:
        return await self._repository.list()

    async def delete(self, item_id: ItemId) -> None:
        if not await self._repository.delete(item_id):
            raise NotFound("アイテムが見つかりません")
