"""層の向き（pyproject.toml の [tool.importlinter]）を確かめる。"""

import shutil
import subprocess
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[1]


def test_import_contracts_are_kept() -> None:
    lint_imports = shutil.which("lint-imports")
    assert lint_imports is not None, "import-linter が入っていません（uv sync）"
    result = subprocess.run(  # noqa: S603 - 固定のコマンドを実行するだけ
        [lint_imports, "--no-cache"],
        cwd=PROJECT,
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode == 0, result.stdout + result.stderr
