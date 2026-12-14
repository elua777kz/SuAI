import os
import tempfile

_tmp = tempfile.mkdtemp()
os.environ["SUAI_DATABASE_URL"] = f"sqlite:///{_tmp}/test.db"
os.environ["SUAI_MODE"] = "demo"
os.environ["SUAI_INGEST_KEY"] = "test-key"
os.environ["SUAI_STATIC_DIR"] = ""  # tests mount their own static dir

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402


@pytest.fixture(scope="session")
def client():
    from suai.main import app

    with TestClient(app) as c:
        yield c
