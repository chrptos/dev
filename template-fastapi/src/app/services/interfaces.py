"""サービスが外の技術（DB など）に求める約束。実装は repositories/ に置く。"""

from collections.abc import Callable
from datetime import datetime
from typing import Protocol

from ..models.entities import Item, ItemId


class ItemRepository(Protocol):
    async def add(self, item: Item) -> None: ...

    async def get(self, item_id: ItemId) -> Item | None: ...

    async def list(self) -> list[Item]: ...

    async def delete(self, item_id: ItemId) -> bool:
        """消せたら True、見つからなければ False を返す。"""
        ...


Clock = Callable[[], datetime]
IdGenerator = Callable[[], ItemId]
