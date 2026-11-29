"""サービスのテストで使う偽物。services/interfaces.py の Protocol を満たす。"""

from app.models.entities import Item, ItemId


class FakeItemRepository:
    def __init__(self) -> None:
        self.items: dict[ItemId, Item] = {}

    async def add(self, item: Item) -> None:
        self.items[item.id] = item

    async def get(self, item_id: ItemId) -> Item | None:
        return self.items.get(item_id)

    async def list(self) -> list[Item]:
        return list(self.items.values())

    async def delete(self, item_id: ItemId) -> bool:
        return self.items.pop(item_id, None) is not None
