"""メモリ上に置くリポジトリ。プロセスを止めると消える。

DB を使うときは、同じメソッドを持つクラス（例: repositories/sql.py）を作り、
main.py で差し替える。
"""

from ..models.entities import Item, ItemId


class InMemoryItemRepository:
    def __init__(self) -> None:
        self._items: dict[ItemId, Item] = {}

    async def add(self, item: Item) -> None:
        self._items[item.id] = item

    async def get(self, item_id: ItemId) -> Item | None:
        return self._items.get(item_id)

    async def list(self) -> list[Item]:
        return sorted(self._items.values(), key=lambda item: item.created_at)

    async def delete(self, item_id: ItemId) -> bool:
        return self._items.pop(item_id, None) is not None
