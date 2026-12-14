def test_meta_and_health(client):
    meta = client.get("/api/v1/meta").json()
    assert meta["mode"] == "demo" and meta["now"].endswith("Z") and meta["data_notice"]
    h = client.get("/api/v1/health").json()
    names = {c["name"]: c["status"] for c in h["components"]}
    assert names["database"] == "ok" and names["api"] == "ok"
    assert "weather_provider" in names and "sensor_ingest" in names


def test_farms_and_fields(client):
    farms = client.get("/api/v1/farms").json()
    assert len(farms) == 2 and all(f["is_demo"] for f in farms)
    fields = client.get("/api/v1/fields", params={"farm_id": farms[0]["id"]}).json()
    assert {f["code"] for f in fields} == {"F-01", "F-02", "F-03"}
    for f in fields:
        assert f["status"] in ("optimal", "attention", "critical")
        assert 0 <= f["ks"] <= 1
        assert f["raw_mm"] <= f["taw_mm"]
    d = client.get(f"/api/v1/fields/{fields[0]['id']}").json()
    assert d["theta_wp"] < d["theta_refill"] < d["theta_fc"]
    assert len(d["sensors"]) == 3
    assert client.get("/api/v1/fields/9999").status_code == 404


def test_demo_contains_engineered_faults(client):
    sensors = client.get("/api/v1/sensors").json()
    statuses = {s["code"]: s["status"] for s in sensors}
    assert statuses["F-04-SM60"] == "offline"
    assert statuses["F-05-SM10"] == "stale"
    assert any(s["battery_pct"] is None for s in sensors)  # pivot sensors don't report battery


def test_moisture_has_gaps_not_zeros(client):
    m = client.get("/api/v1/fields/2/moisture", params={"hours": 24 * 14}).json()
    s30 = next(s for s in m["series"] if s["depth_cm"] == 30)
    values = [p["value"] for p in s30["points"]]
    assert None in values  # outage stays a gap
    assert all(v is None or v > 0 for v in values)
    assert m["target_min"] < m["target_max"]


def test_water_balance_and_recommendation(client):
    wb = client.get("/api/v1/fields/1/water-balance", params={"days": 14, "ahead": 3}).json()
    assert len(wb["days"]) == 18 and wb["days"][-1]["is_forecast"]
    for d in wb["days"]:
        assert 0 <= d["depletion"] <= d["taw"]
    for fid in range(1, 6):
        r = client.get(f"/api/v1/fields/{fid}/recommendation").json()
        assert r["action"] in ("irrigate", "monitor", "no_action")
        if r["action"] == "irrigate":
            assert r["volume_m3"] > 0
    furrow = client.get("/api/v1/fields/4/recommendation").json()
    assert "missing_flow_rate" in furrow["warnings"]


def test_heatmap_missing_vs_zero(client):
    h = client.get("/api/v1/irrigation/heatmap", params={"farm_id": 1, "days": 7}).json()
    assert len(h["days"]) == 7
    assert all(len(d["cells"]) == 24 for d in h["days"])
    last = h["days"][-1]["cells"]
    assert last[23]["volume_m3"] is None  # future hours are "no data", not zero
    assert any(c["volume_m3"] == 0 for d in h["days"] for c in d["cells"])
    assert h["max_volume_m3"] > 0


def test_analytics_and_weather(client):
    a = client.get("/api/v1/analytics/water", params={"farm_id": 1, "days": 7}).json()
    assert a["total_m3"] == round(sum(f["total_m3"] for f in a["fields"]), 1)
    w = client.get("/api/v1/weather", params={"farm_id": 1}).json()
    assert w["source"] == "demo" and w["hours"] and w["days"]
    assert any(h["is_forecast"] for h in w["hours"])
    assert all(0 < d["et0"] < 15 for d in w["days"])


def test_ai_analysis(client):
    a = client.get("/api/v1/ai/fields/1/analysis").json()
    assert a["validation_status"] in ("validated", "not_better_than_baseline", "insufficient_data")
    assert a["model_version"] and a["metrics"] and a["backtest"]
    assert "demo_data" in a["limitations"]


def test_activity_and_overview(client):
    acts = client.get("/api/v1/activity", params={"limit": 20}).json()
    assert acts and all(a["level"] in ("info", "warning", "critical") for a in acts)
    o = client.get("/api/v1/overview", params={"farm_id": 1}).json()
    assert len(o["fields"]) == 3 and len(o["recommendations"]) == 3


def test_ingest_requires_key(client):
    body = {"readings": [{"ts": "2026-07-20T08:30:00Z", "vwc_pct": 24.5, "battery_pct": 81, "signal_dbm": -71}]}
    assert client.post("/api/v1/sensors/F-01-SM10/readings", json=body).status_code == 401
    # authentication is checked before the body is validated
    assert client.post("/api/v1/sensors/F-01-SM10/readings", json={"readings": []}).status_code == 401
    r = client.post("/api/v1/sensors/F-01-SM10/readings", json=body, headers={"X-API-Key": "wrong"})
    assert r.status_code == 401
    r = client.post("/api/v1/sensors/F-01-SM10/readings", json=body, headers={"X-API-Key": "test-key"})
    assert r.status_code == 201 and r.json()["accepted"] == 1
    sensor = next(x for x in client.get("/api/v1/sensors").json() if x["code"] == "F-01-SM10")
    assert sensor["battery_pct"] == 81 and sensor["signal_dbm"] == -71
    h = {"X-API-Key": "test-key"}
    url = "/api/v1/sensors/F-01-SM10/readings"
    def post(readings):
        return client.post(url, json={"readings": readings}, headers=h).status_code

    assert post([{"ts": "2026-07-20T08:30:00Z", "vwc_pct": 140}]) == 422  # out of range
    assert post([]) == 422  # empty batch
    assert post([{"ts": "2026-07-21T09:00:00Z", "vwc_pct": 20}]) == 422  # future timestamp
    assert client.post("/api/v1/sensors/NOPE/readings", json=body, headers=h).status_code == 404


def test_weather_sync_disabled_in_demo(client):
    assert client.post("/api/v1/weather/sync", params={"farm_id": 1}).status_code == 401
    r = client.post("/api/v1/weather/sync", params={"farm_id": 1}, headers={"X-API-Key": "test-key"})
    assert r.status_code == 409


def test_weather_source_independent_of_window(client):
    farm_id = client.get("/api/v1/farms").json()[0]["id"]
    r = client.get("/api/v1/weather", params={"farm_id": farm_id, "hours_back": 0, "hours_ahead": 0, "days_back": 1})
    assert r.status_code == 200
    assert r.json()["source"] == "demo"


def test_spa_fallback_does_not_escape_static_dir(tmp_path):
    from fastapi.testclient import TestClient

    from suai import main

    (tmp_path / "index.html").write_text("<!doctype html><title>SuAI</title>")
    (tmp_path / "app.js").write_text("console.log(1)")
    before = len(main.app.router.routes)
    main._mount_frontend(str(tmp_path))
    try:
        c = TestClient(main.app)
        assert c.get("/fields/3").text.startswith("<!doctype html>")
        assert c.get("/app.js").text == "console.log(1)"
        assert "SuAI" in c.get("/..%2F..%2Fetc%2Fpasswd").text
        assert c.get("/api/v1/nope").status_code == 404
        assert c.get("/assets/missing.js").status_code == 404
    finally:
        del main.app.router.routes[before:]
