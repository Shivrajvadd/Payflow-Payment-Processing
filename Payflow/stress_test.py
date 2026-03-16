#!/usr/bin/env python3
"""
PayFlow Stress Test Suite
=========================
Validates every API endpoint and runs concurrent load tests.

Requirements:
    pip install requests

Usage:
    python stress_test.py                          # defaults: localhost:8080, 10 workers, 30 payments
    python stress_test.py --url http://localhost:8080
    python stress_test.py --concurrent 20 --payments 100
    python stress_test.py --skip-stress            # unit tests only
    python stress_test.py --stress-only            # load test only
"""

import argparse
import concurrent.futures
import json
import sys
import time
import uuid
from dataclasses import dataclass, field
from typing import Optional, List, Dict, Any
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

# ─────────────────────────── ANSI colours ────────────────────────────────────
GREEN  = "\033[92m"
RED    = "\033[91m"
YELLOW = "\033[93m"
CYAN   = "\033[96m"
BOLD   = "\033[1m"
RESET  = "\033[0m"
DIM    = "\033[2m"

def ok(msg):    print(f"  {GREEN}✔{RESET}  {msg}")
def fail(msg):  print(f"  {RED}✗{RESET}  {msg}")
def info(msg):  print(f"  {CYAN}ℹ{RESET}  {msg}")
def warn(msg):  print(f"  {YELLOW}⚠{RESET}  {msg}")
def section(title): print(f"\n{BOLD}{CYAN}{'─'*60}\n  {title}\n{'─'*60}{RESET}")

# ─────────────────────────── Result tracking ─────────────────────────────────
@dataclass
class TestResult:
    name: str
    passed: bool
    duration_ms: float
    detail: str = ""

@dataclass
class Suite:
    results: List[TestResult] = field(default_factory=list)

    def add(self, name: str, passed: bool, duration_ms: float, detail: str = ""):
        self.results.append(TestResult(name, passed, duration_ms, detail))
        if passed:
            ok(f"{name} {DIM}({duration_ms:.0f}ms){RESET}")
        else:
            fail(f"{name} {DIM}({duration_ms:.0f}ms){RESET} — {detail}")

    @property
    def passed(self): return sum(1 for r in self.results if r.passed)
    @property
    def failed(self): return sum(1 for r in self.results if not r.passed)
    @property
    def total(self): return len(self.results)

# ─────────────────────────── HTTP client ─────────────────────────────────────
def make_session() -> requests.Session:
    s = requests.Session()
    retry = Retry(total=3, backoff_factor=0.3, status_forcelist=[502, 503, 504])
    s.mount("http://", HTTPAdapter(max_retries=retry))
    s.mount("https://", HTTPAdapter(max_retries=retry))
    return s

class PayFlowClient:
    def __init__(self, base_url: str, token: Optional[str] = None):
        self.base = base_url.rstrip("/")
        self.session = make_session()
        self.token = token

    def _headers(self, extra: Optional[Dict] = None) -> Dict:
        h = {"Content-Type": "application/json"}
        if self.token:
            h["Authorization"] = f"Bearer {self.token}"
        if extra:
            h.update(extra)
        return h

    def get(self, path: str, **kwargs) -> requests.Response:
        return self.session.get(f"{self.base}{path}", headers=self._headers(), timeout=15, **kwargs)

    def post(self, path: str, body: Dict, extra_headers: Optional[Dict] = None) -> requests.Response:
        return self.session.post(
            f"{self.base}{path}",
            json=body,
            headers=self._headers(extra_headers),
            timeout=15
        )

# ─────────────────────────── Helpers ─────────────────────────────────────────
def timed(fn):
    """Run fn(), return (result, elapsed_ms)."""
    t0 = time.perf_counter()
    result = fn()
    return result, (time.perf_counter() - t0) * 1000

def poll_payment(client: PayFlowClient, payment_id: str,
                 max_wait: int = 20, interval: float = 0.8) -> Optional[Dict]:
    """Poll until payment reaches a terminal state or timeout."""
    deadline = time.time() + max_wait
    while time.time() < deadline:
        r = client.get(f"/api/payments/{payment_id}")
        if r.status_code == 200:
            data = r.json()
            if data.get("status") in ("SUCCESS", "FAILED"):
                return data
        time.sleep(interval)
    return None

def register_and_login(client: PayFlowClient, email: str,
                       password: str, full_name: str) -> Optional[str]:
    """Register a user (ignore 400 if already exists) then login, return token."""
    client.post("/api/auth/register", {
        "email": email, "password": password, "fullName": full_name
    })
    r = client.post("/api/auth/login", {"email": email, "password": password})
    if r.status_code == 200:
        return r.json().get("token")
    return None

# ─────────────────────────── Test sections ───────────────────────────────────

def test_health(suite: Suite, client: PayFlowClient):
    section("1 · Health Check")
    r, ms = timed(lambda: client.get("/api/health"))
    suite.add("GET /api/health → 200", r.status_code == 200, ms)
    if r.status_code == 200:
        suite.add("Health body has status=UP",
                  r.json().get("status") == "UP", ms)


def test_auth(suite: Suite, client: PayFlowClient) -> Dict[str, str]:
    """Returns {alice_token, bob_token, admin_token}."""
    section("2 · Authentication")
    tokens = {}

    # --- Register a brand-new user ---
    email = f"stress_{uuid.uuid4().hex[:8]}@payflow.com"
    r, ms = timed(lambda: client.post("/api/auth/register", {
        "email": email, "password": "Test1234!", "fullName": "Stress Tester"
    }))
    suite.add("POST /api/auth/register → 201", r.status_code == 201, ms)
    if r.status_code == 201:
        suite.add("Register response has token", "token" in r.json(), ms)
        suite.add("Register response has role",  "role" in r.json(), ms)

    # --- Duplicate email rejected ---
    r2, ms2 = timed(lambda: client.post("/api/auth/register", {
        "email": email, "password": "Test1234!", "fullName": "Dup"
    }))
    suite.add("Duplicate email → 400", r2.status_code == 400, ms2)

    # --- Login with wrong password ---
    r3, ms3 = timed(lambda: client.post("/api/auth/login",
                                        {"email": email, "password": "wrong"}))
    suite.add("Wrong password → 401", r3.status_code == 401, ms3)

    # --- Login demo users ---
    for name, em, pw in [
        ("alice", "alice@payflow.com", "password123"),
        ("bob",   "bob@payflow.com",   "password123"),
        ("admin", "admin@payflow.com", "admin123"),
    ]:
        r, ms = timed(lambda em=em, pw=pw: client.post(
            "/api/auth/login", {"email": em, "password": pw}))
        passed = r.status_code == 200 and "token" in r.json()
        suite.add(f"Login {name} → 200 + token", passed, ms)
        if passed:
            tokens[name] = r.json()["token"]
            if name == "admin":
                suite.add(f"Admin role is ROLE_ADMIN",
                          r.json().get("role") == "ROLE_ADMIN", ms)

    return tokens


def test_accounts(suite: Suite, client: PayFlowClient, tokens: Dict[str, str]):
    section("3 · Accounts")

    for name in ("alice", "bob"):
        token = tokens.get(name)
        if not token:
            warn(f"Skipping account test for {name} — no token")
            continue
        c = PayFlowClient(client.base, token)
        r, ms = timed(lambda c=c: c.get("/api/accounts/me"))
        suite.add(f"GET /api/accounts/me ({name}) → 200", r.status_code == 200, ms)
        if r.status_code == 200:
            data = r.json()
            suite.add(f"{name} account has balance field",
                      "balance" in data and data["balance"] is not None, ms)
            suite.add(f"{name} balance ≥ 0",
                      float(data.get("balance", -1)) >= 0, ms)

    # Unauthenticated request
    anon = PayFlowClient(client.base)
    r, ms = timed(lambda: anon.get("/api/accounts/me"))
    suite.add("Unauthenticated /api/accounts/me → 401/403",
              r.status_code in (401, 403), ms)


def test_payments(suite: Suite, client: PayFlowClient,
                  tokens: Dict[str, str]) -> Optional[str]:
    """Returns a payment ID for further audit tests."""
    section("4 · Payment Flow")

    alice_token = tokens.get("alice")
    if not alice_token:
        warn("Skipping payment tests — alice token missing")
        return None

    alice = PayFlowClient(client.base, alice_token)

    # --- Normal payment ---
    idem_key = str(uuid.uuid4())
    r, ms = timed(lambda: alice.post(
        "/api/payments",
        {"receiverAccountNumber": "ACC-BOB-002", "amount": 50.00, "currency": "USD"},
        {"X-Idempotency-Key": idem_key}
    ))
    suite.add("POST /api/payments → 202 Accepted", r.status_code == 202, ms)
    payment_id = None
    if r.status_code == 202:
        data = r.json()
        payment_id = data.get("id")
        suite.add("Payment has id",     bool(payment_id), ms)
        suite.add("Payment status PENDING", data.get("status") == "PENDING", ms)

        # --- Poll to completion ---
        t0 = time.perf_counter()
        final = poll_payment(alice, payment_id)
        poll_ms = (time.perf_counter() - t0) * 1000
        if final:
            suite.add(f"Payment reached terminal state ({final.get('status')})",
                      final.get("status") in ("SUCCESS", "FAILED"), poll_ms)
            suite.add("Payment status is SUCCESS", final.get("status") == "SUCCESS", poll_ms)
        else:
            suite.add("Payment reached terminal state (timeout)", False, poll_ms,
                      "Timed out waiting for terminal status")

        # --- GET single payment ---
        r2, ms2 = timed(lambda: alice.get(f"/api/payments/{payment_id}"))
        suite.add("GET /api/payments/{id} → 200", r2.status_code == 200, ms2)

    # --- Idempotency: same key twice ---
    r_idem, ms_idem = timed(lambda: alice.post(
        "/api/payments",
        {"receiverAccountNumber": "ACC-BOB-002", "amount": 50.00, "currency": "USD"},
        {"X-Idempotency-Key": idem_key}
    ))
    suite.add("Duplicate idempotency key → 202 (cached)", r_idem.status_code == 202, ms_idem)
    if r_idem.status_code == 202 and payment_id:
        suite.add("Idempotent response has same payment ID",
                  r_idem.json().get("id") == payment_id, ms_idem)

    # --- Missing idempotency header ---
    r_no_idem, ms_no_idem = timed(lambda: alice.post(
        "/api/payments",
        {"receiverAccountNumber": "ACC-BOB-002", "amount": 1.00, "currency": "USD"}
    ))
    suite.add("Missing X-Idempotency-Key → 4xx",
              r_no_idem.status_code >= 400, ms_no_idem)

    # --- Insufficient funds ---
    r_insuf, ms_insuf = timed(lambda: alice.post(
        "/api/payments",
        {"receiverAccountNumber": "ACC-BOB-002", "amount": 9_999_999.00, "currency": "USD"},
        {"X-Idempotency-Key": str(uuid.uuid4())}
    ))
    suite.add("Insufficient funds → 422",
              r_insuf.status_code == 422, ms_insuf)

    # --- Send to own account ---
    alice_acct = None
    r_me = alice.get("/api/accounts/me")
    if r_me.status_code == 200:
        alice_acct = r_me.json().get("accountNumber")
    if alice_acct:
        r_self, ms_self = timed(lambda: alice.post(
            "/api/payments",
            {"receiverAccountNumber": alice_acct, "amount": 1.00, "currency": "USD"},
            {"X-Idempotency-Key": str(uuid.uuid4())}
        ))
        suite.add("Self-payment → 4xx", r_self.status_code >= 400, ms_self)

    # --- Invalid receiver ---
    r_inv, ms_inv = timed(lambda: alice.post(
        "/api/payments",
        {"receiverAccountNumber": "ACC-DOES-NOT-EXIST", "amount": 1.00, "currency": "USD"},
        {"X-Idempotency-Key": str(uuid.uuid4())}
    ))
    suite.add("Invalid receiver → 4xx", r_inv.status_code >= 400, ms_inv)

    # --- Payment list (paginated) ---
    r_list, ms_list = timed(lambda: alice.get("/api/payments?page=0&size=10"))
    suite.add("GET /api/payments → 200", r_list.status_code == 200, ms_list)
    if r_list.status_code == 200:
        data = r_list.json()
        suite.add("Payments list has 'content' key", "content" in data, ms_list)

    return payment_id


def test_audit(suite: Suite, client: PayFlowClient,
               tokens: Dict[str, str], payment_id: Optional[str]):
    section("5 · Audit Log (MongoDB)")
    if not payment_id:
        warn("Skipping audit tests — no payment ID available")
        return

    alice = PayFlowClient(client.base, tokens.get("alice"))
    r, ms = timed(lambda: alice.get(f"/api/payments/{payment_id}/audit"))
    suite.add("GET /api/payments/{id}/audit → 200", r.status_code == 200, ms)
    if r.status_code == 200:
        logs = r.json()
        suite.add("Audit log is a list",       isinstance(logs, list), ms)
        suite.add("Audit log has ≥1 entries",  len(logs) >= 1, ms,
                  f"got {len(logs)} entries")
        if logs:
            suite.add("Audit entry has paymentId field",
                      "paymentId" in logs[0], ms)
            events = [l.get("event") for l in logs]
            suite.add("Audit log contains INITIATED event",
                      "INITIATED" in events, ms)


def test_admin(suite: Suite, client: PayFlowClient, tokens: Dict[str, str]):
    section("6 · Admin Endpoints")

    admin_token = tokens.get("admin")
    alice_token = tokens.get("alice")

    if not admin_token:
        warn("Skipping admin tests — admin token missing")
        return

    admin = PayFlowClient(client.base, admin_token)

    # --- Stats ---
    r, ms = timed(lambda: admin.get("/api/admin/stats"))
    suite.add("GET /api/admin/stats → 200", r.status_code == 200, ms)
    if r.status_code == 200:
        data = r.json()
        for field in ("totalPayments", "successPayments", "failedPayments",
                      "totalVolume", "totalUsers"):
            suite.add(f"Stats has '{field}' field", field in data, ms)

    # --- All payments ---
    r, ms = timed(lambda: admin.get("/api/admin/payments?page=0&size=10"))
    suite.add("GET /api/admin/payments → 200", r.status_code == 200, ms)

    # --- All users ---
    r, ms = timed(lambda: admin.get("/api/admin/users"))
    suite.add("GET /api/admin/users → 200", r.status_code == 200, ms)
    if r.status_code == 200:
        users = r.json()
        suite.add("Users list is non-empty", len(users) > 0, ms)
        emails = [u.get("email") for u in users]
        suite.add("alice@payflow.com in users",  "alice@payflow.com" in emails, ms)
        suite.add("admin@payflow.com in users",  "admin@payflow.com" in emails, ms)

    # --- Regular user cannot reach admin endpoints ---
    if alice_token:
        alice = PayFlowClient(client.base, alice_token)
        r, ms = timed(lambda: alice.get("/api/admin/stats"))
        suite.add("Regular user → /api/admin/stats returns 403",
                  r.status_code == 403, ms)

    # --- Unauthenticated ---
    anon = PayFlowClient(client.base)
    r, ms = timed(lambda: anon.get("/api/admin/stats"))
    suite.add("Unauthenticated /api/admin/stats → 401/403",
              r.status_code in (401, 403), ms)


# ─────────────────────────── Stress test ─────────────────────────────────────

@dataclass
class StressResult:
    total: int = 0
    success: int = 0
    failed_http: int = 0
    failed_payment: int = 0
    errors: int = 0
    latencies_ms: List[float] = field(default_factory=list)


def _send_one_payment(base_url: str, token: str,
                      sender_acct: str, receiver_acct: str,
                      amount: float) -> Dict[str, Any]:
    client = PayFlowClient(base_url, token)
    idem = str(uuid.uuid4())
    t0 = time.perf_counter()
    try:
        r = client.post(
            "/api/payments",
            {"receiverAccountNumber": receiver_acct,
             "amount": amount, "currency": "USD"},
            {"X-Idempotency-Key": idem}
        )
        elapsed = (time.perf_counter() - t0) * 1000
        if r.status_code == 202:
            payment_id = r.json().get("id")
            final = poll_payment(client, payment_id, max_wait=30)
            status = final.get("status") if final else "TIMEOUT"
        else:
            status = f"HTTP_{r.status_code}"
        return {"status": status, "latency_ms": elapsed, "idem_key": idem}
    except Exception as e:
        elapsed = (time.perf_counter() - t0) * 1000
        return {"status": "ERROR", "latency_ms": elapsed, "error": str(e)}


def run_stress_test(base_url: str, tokens: Dict[str, str],
                    num_payments: int, concurrency: int) -> StressResult:
    section(f"7 · Stress Test  ({num_payments} payments, {concurrency} workers)")

    alice_token = tokens.get("alice")
    bob_token   = tokens.get("bob")
    if not alice_token or not bob_token:
        warn("Need alice + bob tokens for stress test — skipping")
        return StressResult()

    # Get account numbers
    alice_client = PayFlowClient(base_url, alice_token)
    bob_client   = PayFlowClient(base_url, bob_token)
    alice_acct   = alice_client.get("/api/accounts/me").json().get("accountNumber")
    bob_acct     = bob_client.get("/api/accounts/me").json().get("accountNumber")

    amount_per_payment = 1.00  # small so balance doesn't run out
    result = StressResult()
    start_time = time.perf_counter()

    info(f"Sending {num_payments} × ${amount_per_payment} payments "
         f"alternating Alice↔Bob with {concurrency} threads...")

    with concurrent.futures.ThreadPoolExecutor(max_workers=concurrency) as pool:
        futures = []
        for i in range(num_payments):
            # Alternate direction to keep balances healthy
            if i % 2 == 0:
                token, receiver = alice_token, bob_acct
            else:
                token, receiver = bob_token, alice_acct
            futures.append(pool.submit(
                _send_one_payment, base_url, token, "", receiver, amount_per_payment
            ))

        for future in concurrent.futures.as_completed(futures):
            r = future.result()
            result.total += 1
            result.latencies_ms.append(r["latency_ms"])

            status = r.get("status", "")
            if status == "SUCCESS":
                result.success += 1
            elif status == "ERROR":
                result.errors += 1
            elif status.startswith("HTTP_"):
                result.failed_http += 1
            else:
                result.failed_payment += 1

            # Progress bar
            pct = result.total / num_payments
            bar = "█" * int(pct * 30) + "░" * (30 - int(pct * 30))
            print(f"\r  [{bar}] {result.total}/{num_payments}", end="", flush=True)

    total_time = time.perf_counter() - start_time
    print()  # newline after progress bar

    if result.latencies_ms:
        sorted_lat = sorted(result.latencies_ms)
        p50 = sorted_lat[int(len(sorted_lat) * 0.50)]
        p95 = sorted_lat[int(len(sorted_lat) * 0.95)]
        p99 = sorted_lat[int(len(sorted_lat) * 0.99)]
        avg = sum(result.latencies_ms) / len(result.latencies_ms)
        tps = result.total / total_time

        print(f"\n  {BOLD}Stress Test Results{RESET}")
        print(f"  {'Total payments':<25} {result.total}")
        print(f"  {'Successful':<25} {GREEN}{result.success}{RESET}")
        print(f"  {'Failed (payment)':<25} {RED if result.failed_payment else ''}{result.failed_payment}{RESET}")
        print(f"  {'Failed (HTTP)':<25} {RED if result.failed_http else ''}{result.failed_http}{RESET}")
        print(f"  {'Errors':<25} {RED if result.errors else ''}{result.errors}{RESET}")
        print(f"  {'Success rate':<25} {result.success / result.total * 100:.1f}%")
        print(f"  {'Throughput':<25} {tps:.1f} payments/sec")
        print(f"  {'Total duration':<25} {total_time:.2f}s")
        print(f"\n  {BOLD}Latency (initiate → terminal){RESET}")
        print(f"  {'Avg':<10} {avg:.0f} ms")
        print(f"  {'P50':<10} {p50:.0f} ms")
        print(f"  {'P95':<10} {p95:.0f} ms")
        print(f"  {'P99':<10} {p99:.0f} ms")

    return result


# ─────────────────────────── Final report ────────────────────────────────────

def print_summary(suite: Suite, stress: Optional[StressResult]):
    section("Summary")
    print(f"  Unit tests   : {GREEN}{suite.passed} passed{RESET}  "
          f"{(RED + str(suite.failed) + ' failed' + RESET) if suite.failed else DIM + '0 failed' + RESET}")
    if stress and stress.total > 0:
        rate = stress.success / stress.total * 100
        colour = GREEN if rate >= 95 else YELLOW if rate >= 80 else RED
        print(f"  Stress test  : {colour}{stress.success}/{stress.total} succeeded "
              f"({rate:.1f}%){RESET}")

    if suite.failed > 0:
        print(f"\n  {RED}{BOLD}Failed tests:{RESET}")
        for r in suite.results:
            if not r.passed:
                print(f"    {RED}✗{RESET} {r.name}  {DIM}{r.detail}{RESET}")

    overall_ok = suite.failed == 0 and (
        stress is None or stress.total == 0 or
        (stress.success / stress.total) >= 0.95
    )
    print()
    if overall_ok:
        print(f"  {GREEN}{BOLD}All checks passed ✔{RESET}")
    else:
        print(f"  {RED}{BOLD}Some checks failed ✗{RESET}")
    return overall_ok


# ─────────────────────────── Entry point ─────────────────────────────────────

def main():
    parser = argparse.ArgumentParser(description="PayFlow Stress Test Suite")
    parser.add_argument("--url",         default="http://localhost:8080",
                        help="Backend base URL (default: http://localhost:8080)")
    parser.add_argument("--concurrent",  type=int, default=10,
                        help="Worker threads for stress test (default: 10)")
    parser.add_argument("--payments",    type=int, default=30,
                        help="Total payments to send in stress test (default: 30)")
    parser.add_argument("--skip-stress", action="store_true",
                        help="Run unit tests only, skip stress test")
    parser.add_argument("--stress-only", action="store_true",
                        help="Run stress test only, skip unit tests")
    parser.add_argument("--wait",        type=int, default=0,
                        help="Seconds to wait before starting (useful after docker-compose up)")
    args = parser.parse_args()

    print(f"\n{BOLD}{CYAN}PayFlow Test Suite{RESET}")
    print(f"  Target  : {args.url}")
    print(f"  Workers : {args.concurrent}")
    print(f"  Payments: {args.payments}")

    if args.wait > 0:
        info(f"Waiting {args.wait}s for services to stabilise…")
        time.sleep(args.wait)

    client = PayFlowClient(args.url)

    # ── Quick connectivity check ──────────────────────────────────────────────
    try:
        resp = client.get("/api/health")
        if resp.status_code != 200:
            print(f"\n{RED}Backend not reachable at {args.url} (status {resp.status_code}).{RESET}")
            print("Make sure docker-compose is running: docker-compose up --build\n")
            sys.exit(1)
    except requests.exceptions.ConnectionError:
        print(f"\n{RED}Cannot connect to {args.url}.{RESET}")
        print("Make sure docker-compose is running: docker-compose up --build\n")
        sys.exit(1)

    suite = Suite()
    tokens: Dict[str, str] = {}
    payment_id: Optional[str] = None
    stress_result: Optional[StressResult] = None

    if not args.stress_only:
        test_health(suite, client)
        tokens = test_auth(suite, client)
        test_accounts(suite, client, tokens)
        payment_id = test_payments(suite, client, tokens)
        test_audit(suite, client, tokens, payment_id)
        test_admin(suite, client, tokens)
    else:
        # Still need tokens for stress test
        section("Login (stress-only mode)")
        for name, em, pw in [
            ("alice", "alice@payflow.com", "password123"),
            ("bob",   "bob@payflow.com",   "password123"),
        ]:
            tok = register_and_login(client, em, pw, name.title())
            if tok:
                tokens[name] = tok
                info(f"Logged in as {name}")

    if not args.skip_stress:
        stress_result = run_stress_test(
            args.url, tokens, args.payments, args.concurrent)

    success = print_summary(suite, stress_result)
    sys.exit(0 if success else 1)


if __name__ == "__main__":
    main()
