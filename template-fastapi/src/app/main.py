"""組み立て。どの実装を使うかを決めるのは、ここだけ。

起動: uv run uvicorn --factory app.main:create_app --reload
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import Settings, get_settings
from .controllers.http.deps import HttpServices
from .controllers.http.errors import install_error_handlers
from .controllers.http.routes import router
from .repositories.memory import InMemoryItemRepository
from .services.interfaces import ItemRepository
from .services.items import ItemService


def create_app(
    settings: Settings | None = None,
    item_repository: ItemRepository | None = None,
) -> FastAPI:
    """アプリを作る。テストでは settings やリポジトリを差し替えて渡す。"""
    settings = settings or get_settings()

    app = FastAPI(title=settings.app_name)
    app.state.services = HttpServices(
        items=ItemService(item_repository or InMemoryItemRepository()),
    )

    if settings.cors_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.cors_origins,
            allow_methods=["*"],
            allow_headers=["*"],
        )

    install_error_handlers(app)
    app.include_router(router)
    return app
