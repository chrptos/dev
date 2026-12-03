"""アプリの型と決まりごと。

例として「アイテム」を置いている。自分のアプリの型に置き換えて使う。
"""

from dataclasses import dataclass
from datetime import datetime
from typing import NewType

from .errors import InvalidInput

ItemId = NewType("ItemId", str)

ITEM_NAME_MAX_CHARS = 100
ITEM_DESCRIPTION_MAX_CHARS = 1_000


@dataclass(frozen=True)
class Item:
    id: ItemId
    name: str
    description: str
    created_at: datetime


def validate_item_fields(name: str, description: str) -> tuple[str, str]:
    """名前と説明を確かめ、前後の空白を取り除いて返す。"""
    name = name.strip()
    description = description.strip()
    if not name:
        raise InvalidInput("名前を入力してください")
    if len(name) > ITEM_NAME_MAX_CHARS:
        raise InvalidInput(f"名前は{ITEM_NAME_MAX_CHARS}文字以内にしてください")
    if len(description) > ITEM_DESCRIPTION_MAX_CHARS:
        raise InvalidInput(f"説明は{ITEM_DESCRIPTION_MAX_CHARS}文字以内にしてください")
    return name, description
