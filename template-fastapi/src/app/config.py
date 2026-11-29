"""環境変数（と .env）から読み込む設定。読むのは main.py だけ。"""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "template-fastapi"
    # CORS で許可するオリジン。空なら CORS のミドルウェアを付けない
    cors_origins: list[str] = []


@lru_cache
def get_settings() -> Settings:
    return Settings()
