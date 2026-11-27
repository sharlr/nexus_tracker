# Run inside the API container:  docker compose exec tracker-api python -m tests.test_alert_rules
from datetime import datetime, time
from app.services.alert_engine import ping_alerts, shift_alert

N = "Amina"
types = lambda alerts: [a[0] for a in alerts]

# GPS off fires once, on the transition only
assert types(ping_alerts(N, {"gps_enabled": True}, False, 80, None, True)) == ["gps_off"]
assert types(ping_alerts(N, None, False, 80, None, True)) == ["gps_off"]
assert ping_alerts(N, {"gps_enabled": False}, False, 80, None, True) == []

# Low battery fires when crossing 15%, not again while staying low, not on unknown battery
assert types(ping_alerts(N, {"battery_level": 16}, True, 15, None, True)) == ["low_battery"]
assert ping_alerts(N, {"battery_level": 12}, True, 10, None, True) == []
assert ping_alerts(N, {"battery_level": 50}, True, None, None, True) == []

# Geofence entry fires on entering a new client, not while staying, not when toggled off
c = {"id": 7, "name": "Plateau Pharmacy"}
assert ping_alerts(N, {"inside_client_id": None}, True, 80, c, True) == [("geofence", "Amina arrived at Plateau Pharmacy")]
assert ping_alerts(N, {"inside_client_id": 7}, True, 80, c, True) == []
assert ping_alerts(N, {"inside_client_id": None}, True, 80, c, False) == []

# Late check-in / early check-out against duty times (15 min grace)
duty = {"duty_type": "standard", "start_time": time(8, 0), "end_time": time(17, 0)}
assert shift_alert("check_in", N, duty, datetime(2026, 11, 27, 8, 10)) is None
assert shift_alert("check_in", N, duty, datetime(2026, 11, 27, 8, 40))[0] == "late_checkin"
assert shift_alert("check_out", N, duty, datetime(2026, 11, 27, 16, 50)) is None
assert shift_alert("check_out", N, duty, datetime(2026, 11, 27, 15, 0)) == ("early_checkout", "Amina checked out 120 minutes early")
assert shift_alert("check_in", N, {"duty_type": "off"}, datetime(2026, 11, 27, 11, 0)) is None
assert shift_alert("check_in", N, None, datetime(2026, 11, 27, 11, 0)) is None

print("alert rules: all checks passed")
