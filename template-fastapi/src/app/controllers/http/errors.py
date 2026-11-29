"""ドメインのエラーを HTTP のレスポンスに変える。変換はここでだけ行う。"""

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from ...models.errors import DomainError, InvalidInput, NotFound

# 上から順に調べる（子クラスを親クラスより先に書く）
_STATUS: list[tuple[type[DomainError], int]] = [
    (NotFound, 404),
    (InvalidInput, 400),
]


def status_for(error: DomainError) -> int:
    for cls, status in _STATUS:
        if isinstance(error, cls):
            return status
    return 400


async def _handle(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, DomainError)  # noqa: S101 - DomainError にだけ登録している
    return JSONResponse(status_code=status_for(exc), content={"detail": exc.message})


def install_error_handlers(app: FastAPI) -> None:
    app.add_exception_handler(DomainError, _handle)
