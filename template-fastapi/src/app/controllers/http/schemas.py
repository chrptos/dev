"""リクエストとレスポンスの形。models の型を API の形に変える。"""

from datetime import datetime

from pydantic import BaseModel

from ...models.entities import Item


class ItemCreate(BaseModel):
    # 文字数などの決まりは models で確かめる（ここでは形だけを決める）
    name: str
    description: str = ""


class ItemOut(BaseModel):
    id: str
    name: str
    description: str
    created_at: datetime

    @classmethod
    def from_item(cls, item: Item) -> "ItemOut":
        return cls(
            id=item.id,
            name=item.name,
            description=item.description,
            created_at=item.created_at,
        )


class HealthOut(BaseModel):
    status: str
