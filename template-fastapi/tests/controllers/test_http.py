"""ルートを端から端まで試す。リポジトリはメモリ上の実物を使う。"""

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


@pytest.fixture
def client() -> TestClient:
    return TestClient(create_app(Settings()))


def test_health(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_item_lifecycle(client: TestClient) -> None:
    created = client.post("/api/items", json={"name": "りんご", "description": "赤い"})
    assert created.status_code == 201
    item_id = created.json()["id"]

    assert client.get(f"/api/items/{item_id}").json()["name"] == "りんご"
    assert [item["id"] for item in client.get("/api/items").json()] == [item_id]

    assert client.delete(f"/api/items/{item_id}").status_code == 204
    assert client.get(f"/api/items/{item_id}").status_code == 404


def test_invalid_input_is_400(client: TestClient) -> None:
    response = client.post("/api/items", json={"name": "  "})
    assert response.status_code == 400
    assert response.json() == {"detail": "名前を入力してください"}
