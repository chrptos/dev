"""サービスが投げるエラー。メッセージは利用者にそのまま見せてよい文にする。

HTTP ステータスへの変換は controllers/http/errors.py で行う。
"""


class DomainError(Exception):
    """利用者に伝えてよいエラーの基底クラス。"""

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class NotFound(DomainError):
    """対象が見つからない。"""


class InvalidInput(DomainError):
    """入力が決まりに合わない。"""
