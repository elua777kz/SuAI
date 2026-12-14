import httpx

from suai.weather.open_meteo import fetch_hourly


def test_parses_and_keeps_gaps():
    payload = {"hourly": {
        "time": ["2026-07-20T00:00", "2026-07-20T01:00"],
        "temperature_2m": [20.0, None],
        "relative_humidity_2m": [50, 55],
        "wind_speed_10m": [3.2, 3.0],
        "wind_direction_10m": [180, 190],
        "precipitation": [0.0, 0.1],
        "shortwave_radiation": [0.0, 0.0],
    }}
    transport = httpx.MockTransport(lambda req: httpx.Response(200, json=payload))
    rows = fetch_hourly("https://example.invalid/v1/forecast", 43, 77, client=httpx.Client(transport=transport))
    assert len(rows) == 1
    assert abs(rows[0]["wind_speed"] - 2.39) < 0.02
