"""Restaurar desde la terminal (python -m app.backup restore) sobre una base vacía.

Caso real (servidor de casa, Fase R): la primera restauración se hace antes de haber arrancado
Caudal, con la base recién creada y sin tablas. La copia previa no tiene nada que guardar y,
sin la tabla backup_log, fallaba al apuntarse: no se restauraba nada.
"""

from collections.abc import Iterator
from datetime import UTC, datetime
from pathlib import Path

import pytest
from sqlalchemy import Engine, create_engine

import app.backup.__main__ as cli
from app.backup.restore import BackupFile, recreate_database
from app.config import Settings, get_settings
from tests.test_sync_service import _drop


@pytest.fixture
def empty_database() -> Iterator[tuple[Settings, Engine]]:
    base = get_settings()
    settings = base.model_copy(update={"postgres_db": f"{base.postgres_db}_empty"})
    recreate_database(settings, settings.postgres_db)
    engine = create_engine(settings.database_url)
    yield settings, engine
    engine.dispose()
    _drop(settings, settings.postgres_db)


def test_database_is_empty_detects_fresh_and_migrated_databases(empty_database) -> None:
    from app.db import engine as migrated_engine

    _, empty_engine = empty_database
    assert cli.database_is_empty(empty_engine)
    assert not cli.database_is_empty(migrated_engine)


def _fake_restore(monkeypatch: pytest.MonkeyPatch, *, empty: bool) -> list[str]:
    """Sustituye lo que toca la base de verdad y apunta qué se ha llamado."""
    calls: list[str] = []
    monkeypatch.setattr(cli, "_ask", lambda _prompt: "RESTAURAR")
    monkeypatch.setattr(cli, "database_is_empty", lambda _engine: empty)
    monkeypatch.setattr(cli, "_backup_before_restore", lambda: calls.append("backup") or True)
    monkeypatch.setattr(cli, "recreate_database", lambda *_a: calls.append("recreate"))
    monkeypatch.setattr(cli, "restore_dump", lambda *_a: calls.append("restore"))
    return calls


def _chosen(tmp_path: Path) -> BackupFile:
    name = "caudal_2026-11-08_2003.dump.enc"
    return BackupFile("cloud", tmp_path / name, 0, datetime(2026, 11, 8, 19, 3, tzinfo=UTC))


def test_restore_on_empty_database_skips_backup_before(monkeypatch, tmp_path: Path) -> None:
    calls = _fake_restore(monkeypatch, empty=True)
    chosen = _chosen(tmp_path)

    assert cli._confirm_and_restore(chosen, tmp_path / "dump", get_settings()) == 0
    assert calls == ["recreate", "restore"]


def test_restore_on_database_with_data_makes_backup_before(monkeypatch, tmp_path: Path) -> None:
    calls = _fake_restore(monkeypatch, empty=False)
    chosen = _chosen(tmp_path)

    assert cli._confirm_and_restore(chosen, tmp_path / "dump", get_settings()) == 0
    assert calls == ["backup", "recreate", "restore"]
