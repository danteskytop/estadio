"""
Backend regression tests for Parking Access Control & Stripe Payment System.
Covers: auth, ticket flow, Stripe checkout integration, parking & admin APIs.
"""
import os
import uuid
import requests
import pytest

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://qr-parking-hub-2.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@parking.com"
ADMIN_PASSWORD = "admin123"
GUARD_EMAIL = "guard@parking.com"
GUARD_PASSWORD = "guard123"


@pytest.fixture(scope="session")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def admin_session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, f"Admin login failed: {r.text}"
    return s


@pytest.fixture(scope="session")
def guard_session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    r = s.post(f"{API}/auth/login", json={"email": GUARD_EMAIL, "password": GUARD_PASSWORD})
    assert r.status_code == 200, f"Guard login failed: {r.text}"
    return s


# ============== HEALTH ==============
class TestHealth:
    def test_root(self, session):
        r = session.get(f"{API}/")
        assert r.status_code == 200
        assert "message" in r.json()


# ============== AUTH ==============
class TestAuth:
    def test_admin_login(self, session):
        r = session.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
        assert r.status_code == 200
        data = r.json()
        assert data["email"] == ADMIN_EMAIL
        assert data["role"] == "admin"
        assert "access_token" in r.cookies

    def test_guard_login(self, session):
        r = session.post(f"{API}/auth/login", json={"email": GUARD_EMAIL, "password": GUARD_PASSWORD})
        assert r.status_code == 200
        assert r.json()["role"] == "guard"

    def test_invalid_login(self, session):
        r = session.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": "wrong"})
        assert r.status_code == 401

    def test_me_requires_auth(self, session):
        s = requests.Session()
        r = s.get(f"{API}/auth/me")
        assert r.status_code == 401

    def test_me_with_auth(self, admin_session):
        r = admin_session.get(f"{API}/auth/me")
        assert r.status_code == 200
        assert r.json()["role"] == "admin"


# ============== TICKETS ==============
class TestTickets:
    def test_create_ticket_with_email(self, session):
        payload = {"full_name": "TEST_Juan Perez", "license_plate": "test-123", "email": "test@example.com"}
        r = session.post(f"{API}/tickets", json=payload)
        assert r.status_code == 200
        data = r.json()
        assert data["full_name"] == payload["full_name"]
        assert data["license_plate"] == "TEST-123"  # should be uppercased
        assert data["email"] == "test@example.com"
        assert data["status"] == "active"
        assert data["payment_status"] == "pending"
        assert "id" in data
        # GET verify persistence
        g = session.get(f"{API}/tickets/{data['id']}")
        assert g.status_code == 200
        assert g.json()["license_plate"] == "TEST-123"

    def test_create_ticket_without_email(self, session):
        payload = {"full_name": "TEST_NoEmail", "license_plate": "noem-1"}
        r = session.post(f"{API}/tickets", json=payload)
        assert r.status_code == 200
        assert r.json()["email"] in ("", None)

    def test_get_ticket_not_found(self, session):
        r = session.get(f"{API}/tickets/{uuid.uuid4()}")
        assert r.status_code == 404


# ============== STRIPE CHECKOUT ==============
@pytest.fixture(scope="class")
def fresh_ticket(session):
    payload = {"full_name": "TEST_Stripe User", "license_plate": "stp-001", "email": "stripe@test.com"}
    r = session.post(f"{API}/tickets", json=payload)
    assert r.status_code == 200
    return r.json()


class TestStripeCheckout:
    def test_create_checkout_session_success(self, session, fresh_ticket):
        payload = {
            "ticket_id": fresh_ticket["id"],
            "origin_url": BASE_URL,
        }
        r = session.post(f"{API}/checkout/session", json=payload)
        assert r.status_code == 200, f"checkout/session failed: {r.text}"
        data = r.json()
        assert "url" in data
        assert "session_id" in data
        assert data["url"].startswith("https://")
        assert "stripe.com" in data["url"] or "checkout.stripe.com" in data["url"]
        # store session_id for next test
        TestStripeCheckout.session_id = data["session_id"]

    def test_get_checkout_status(self, session):
        sid = getattr(TestStripeCheckout, "session_id", None)
        if not sid:
            pytest.skip("No session id from previous test")
        r = session.get(f"{API}/checkout/status/{sid}")
        assert r.status_code == 200, f"status failed: {r.text}"
        data = r.json()
        assert "status" in data
        assert "payment_status" in data
        # Initially the session is open and not paid
        assert data["payment_status"] in ("unpaid", "no_payment_required", "paid")
        assert data["amount_total"] is not None
        # 1150 cents = $11.50
        assert data["amount_total"] == 1150 or data["amount_total"] == 11.50

    def test_create_checkout_invalid_ticket(self, session):
        r = session.post(f"{API}/checkout/session", json={"ticket_id": str(uuid.uuid4()), "origin_url": BASE_URL})
        assert r.status_code == 404

    def test_create_checkout_already_paid(self, session):
        # create + force-pay via legacy endpoint, then ensure stripe checkout returns 400
        t = session.post(f"{API}/tickets", json={"full_name": "TEST_Paid", "license_plate": "pd-1"}).json()
        pay = session.post(f"{API}/tickets/{t['id']}/pay")
        assert pay.status_code == 200
        r = session.post(f"{API}/checkout/session", json={"ticket_id": t["id"], "origin_url": BASE_URL})
        assert r.status_code == 400

    def test_webhook_endpoint_exists(self, session):
        # Send empty body without signature - should not 404
        r = session.post(f"{API}/webhook/stripe", data="{}", headers={"Content-Type": "application/json"})
        assert r.status_code != 404


# ============== PARKING ==============
class TestParking:
    def test_parking_status(self, session):
        r = session.get(f"{API}/parking/status")
        assert r.status_code == 200
        data = r.json()
        assert data["capacity"] == 1500
        assert "occupied" in data
        assert "available" in data
        assert "is_closed" in data

    def test_parking_toggle_admin(self, admin_session):
        r1 = admin_session.post(f"{API}/parking/toggle")
        assert r1.status_code == 200
        first = r1.json()["is_closed"]
        # toggle back
        r2 = admin_session.post(f"{API}/parking/toggle")
        assert r2.status_code == 200
        assert r2.json()["is_closed"] != first

    def test_parking_toggle_forbidden_for_guard(self, guard_session):
        r = guard_session.post(f"{API}/parking/toggle")
        assert r.status_code == 403


# ============== ADMIN ==============
class TestAdmin:
    def test_admin_stats(self, admin_session):
        r = admin_session.get(f"{API}/admin/stats")
        assert r.status_code == 200
        data = r.json()
        assert data["capacity"] == 1500
        for key in ("occupied", "available", "total_tickets", "active_tickets", "used_tickets", "pending_payment"):
            assert key in data

    def test_admin_logs(self, admin_session):
        r = admin_session.get(f"{API}/admin/logs")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_admin_stats_forbidden_for_guard(self, guard_session):
        r = guard_session.get(f"{API}/admin/stats")
        assert r.status_code == 403


# ============== GUARD VERIFY/ALLOW FLOW ==============
class TestGuardFlow:
    def test_full_flow(self, session, guard_session):
        # create ticket
        t = session.post(f"{API}/tickets", json={"full_name": "TEST_Flow", "license_plate": "flw-99"}).json()
        tid = t["id"]

        # verify before payment -> unpaid
        r = guard_session.post(f"{API}/tickets/{tid}/verify")
        assert r.status_code == 200
        assert r.json()["status"] == "unpaid"

        # pay via legacy
        session.post(f"{API}/tickets/{tid}/pay")

        # verify after payment -> valid
        r = guard_session.post(f"{API}/tickets/{tid}/verify")
        assert r.status_code == 200
        assert r.json()["valid"] is True

        # allow access
        r = guard_session.post(f"{API}/tickets/{tid}/allow-access")
        assert r.status_code == 200
        assert r.json()["success"] is True

        # second allow-access should fail (already used)
        r = guard_session.post(f"{API}/tickets/{tid}/allow-access")
        assert r.status_code == 400
