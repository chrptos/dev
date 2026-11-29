from datetime import UTC, datetime

import pytest

from app.models.entities import ItemId
from app.models.errors import InvalidInput, NotFound
from app.services.items import ItemService
from tests.fakes import FakeItemRepository

pytestmark = pytest.mark.anyio

NOW = datetime(2026, 1, 1, tzinfo=UTC)


def make_service() -> tuple[ItemService, FakeItemRepository]:
    repository = FakeItemRepository()
    service = ItemService(repository, clock=lambda: NOW, new_id=lambda: ItemId("id-1"))
    return service, repository


async def test_create_saves_item() -> None:
    service, repository = make_service()
    item = await service.create(" りんご ", "赤い")
    assert item.id == "id-1"
    assert item.name == "りんご"
    assert item.created_at == NOW
    assert repository.items[ItemId("id-1")] == item


async def test_create_rejects_invalid_name() -> None:
    service, repository = make_service()
    with pytest.raises(InvalidInput):
        await service.create("")
    assert repository.items == {}


async def test_get_missing_raises_not_found() -> None:
    service, _ = make_service()
    with pytest.raises(NotFound):
        await service.get(ItemId("missing"))


async def test_delete_missing_raises_not_found() -> None:
    service, _ = make_service()
    with pytest.raises(NotFound):
        await service.delete(ItemId("missing"))
