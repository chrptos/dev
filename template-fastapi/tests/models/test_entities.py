import pytest

from app.models.entities import ITEM_NAME_MAX_CHARS, validate_item_fields
from app.models.errors import InvalidInput


def test_strips_whitespace() -> None:
    assert validate_item_fields("  りんご ", " 赤い ") == ("りんご", "赤い")


def test_rejects_empty_name() -> None:
    with pytest.raises(InvalidInput):
        validate_item_fields("   ", "")


def test_rejects_too_long_name() -> None:
    with pytest.raises(InvalidInput):
        validate_item_fields("a" * (ITEM_NAME_MAX_CHARS + 1), "")
