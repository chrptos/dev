"""ルートに渡すもの。main.py が app.state.services に入れたサービスを取り出す。"""

from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, Request

from ...services.items import ItemService


@dataclass(frozen=True)
class HttpServices:
    """HTTP の入口が使うサービスの入れ物。main.py で作る。"""

    items: ItemService


def get_services(request: Request) -> HttpServices:
    return request.app.state.services


Services = Annotated[HttpServices, Depends(get_services)]
