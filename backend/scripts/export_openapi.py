"""Write the OpenAPI document used to generate frontend types: python scripts/export_openapi.py"""

import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))

from suai.main import app  # noqa: E402

out = pathlib.Path(__file__).resolve().parents[2] / "frontend" / "openapi.json"
out.parent.mkdir(exist_ok=True)
out.write_text(json.dumps(app.openapi(), indent=2, ensure_ascii=False) + "\n")
print(f"wrote {out}")
