# PayFlow — Real-Time Payment Processing System

A full-stack, production-structured payment platform built with Java/Spring Boot, React, Kafka, PostgreSQL, MongoDB, and Redis — all running from a single Docker Compose command.

---

## Quick Start

```bash
docker-compose up --build
```

| Service   | URL                        |
|-----------|----------------------------|
| Frontend  | http://localhost:3000       |
| Backend   | http://localhost:8080       |

> First build takes 3–5 minutes (Maven downloads dependencies, Docker pulls images).
> On subsequent runs, `docker-compose up` starts in ~60 seconds.

---

## Demo Credentials

| Role  | Email                 | Password    | Account No.    |
|-------|-----------------------|-------------|----------------|
| Admin | admin@payflow.com     | admin123    | —              |
| User  | alice@payflow.com     | password123 | ACC-ALICE-001  |
| User  | bob@payflow.com       | password123 | ACC-BOB-002    |

Both Alice and Bob start with **$10,000.00 USD**. Seed data is created automatically on first startup.

---

## Tech Stack

### Backend
| Technology | Version | Purpose |
|------------|---------|---------|
| Java | 17 | Language |
| Spring Boot | 3.2 | Application framework |
| Spring Security | 6.x | JWT authentication & authorization |
| Spring Data JPA | 3.x | PostgreSQL ORM |
| Spring Data MongoDB | 3.x | Audit log storage |
| Spring Data Redis | 3.x | Idempotency cache |
| Spring Kafka | 3.x | Async payment event streaming |
| Flyway | 9.x | Database schema versioning |
| MapStruct | 1.5 | DTO mapping |
| Lombok | 1.18 | Boilerplate reduction |
| jjwt | 0.11 | JWT token generation & validation |

### Frontend
| Technology | Version | Purpose |
|------------|---------|---------|
| React | 18 | UI framework |
| Vite | 5 | Build tool & dev server |
| Tailwind CSS | 3 | Utility-first styling |
| React Router | v6 | Client-side routing |
| TanStack Query | v5 | Server state, caching, polling |
| Axios | 1.x | HTTP client with interceptors |

### Infrastructure
| Service | Image | Purpose |
|---------|-------|---------|
| PostgreSQL | 15-alpine | Users, accounts, payments (source of truth) |
| MongoDB | 6 | Immutable audit log for every payment event |
| Redis | 7-alpine | Idempotency key cache (24h TTL) |
| Apache Kafka | Confluent 7.5 | Async payment processing pipeline |
| Zookeeper | Confluent 7.5 | Kafka broker coordination |
| Nginx | alpine | Reverse proxy — serves React build, proxies `/api` to backend |

---

## Project Structure

```
payflow/
├── docker-compose.yml          # Full stack orchestration
├── stress_test.py              # Automated API + load test suite
├── README.md
│
├── backend/
│   ├── Dockerfile              # Multi-stage: Maven build → JRE runtime
│   ├── pom.xml
│   └── src/main/
│       ├── java/com/payflow/
│       │   ├── PayFlowApplication.java
│       │   ├── DataSeeder.java             # Seeds demo users on startup
│       │   ├── api/                        # REST controllers
│       │   │   ├── AuthController.java     # /api/auth/register, /api/auth/login
│       │   │   ├── AccountController.java  # /api/accounts/me, /api/health
│       │   │   ├── PaymentController.java  # /api/payments/**
│       │   │   └── AdminController.java    # /api/admin/** (ROLE_ADMIN only)
│       │   ├── domain/                     # JPA entities + MongoDB document
│       │   │   ├── User.java
│       │   │   ├── Account.java            # @Version for optimistic locking
│       │   │   ├── Payment.java
│       │   │   ├── AuditLog.java           # MongoDB document
│       │   │   └── PaymentStatus.java      # PENDING / PROCESSING / SUCCESS / FAILED
│       │   ├── dto/                        # Request/response DTOs
│       │   ├── kafka/
│       │   │   ├── PaymentProducer.java
│       │   │   ├── PaymentConsumer.java    # Processes payments asynchronously
│       │   │   └── events/
│       │   │       ├── PaymentInitiatedEvent.java
│       │   │       └── PaymentProcessedEvent.java
│       │   ├── service/
│       │   │   ├── PaymentService.java
│       │   │   ├── AccountService.java
│       │   │   ├── IdempotencyService.java  # Redis-backed deduplication
│       │   │   ├── AuditService.java        # MongoDB write/read
│       │   │   └── AdminService.java
│       │   ├── security/
│       │   │   ├── JwtUtil.java
│       │   │   ├── JwtFilter.java
│       │   │   ├── UserDetailsServiceImpl.java
│       │   │   └── SecurityConfig.java
│       │   ├── config/
│       │   │   ├── KafkaConfig.java   # Topics + error handler + DLQ routing
│       │   │   ├── RedisConfig.java
│       │   │   └── MongoConfig.java
│       │   └── exception/
│       │       ├── GlobalExceptionHandler.java
│       │       ├── InsufficientFundsException.java
│       │       └── DuplicatePaymentException.java
│       └── resources/
│           ├── application.yml
│           └── db/migration/
│               ├── V1__create_users.sql
│               ├── V2__create_accounts.sql
│               ├── V3__create_payments.sql
│               └── V4__add_user_role.sql
│
└── frontend/
    ├── Dockerfile              # Multi-stage: Node build → Nginx runtime
    ├── nginx.conf              # Proxies /api → backend:8080
    └── src/
        ├── pages/
        │   ├── LoginPage.jsx
        │   ├── DashboardPage.jsx
        │   ├── SendPaymentPage.jsx         # Manual poll + auto-poll toggle
        │   ├── TransactionHistoryPage.jsx
        │   ├── AdminDashboardPage.jsx
        │   ├── AdminPaymentsPage.jsx
        │   └── AdminUsersPage.jsx
        ├── components/
        │   ├── Navbar.jsx                  # Switches between user/admin nav
        │   ├── PaymentForm.jsx
        │   ├── TransactionTable.jsx
        │   └── StatusBadge.jsx             # Color-coded by status
        ├── hooks/
        │   ├── usePayments.js
        │   ├── useAccount.js
        │   └── useAdmin.js
        └── api/
            └── axiosClient.js             # JWT interceptor + 401 redirect
```

---

## Architecture

```
                        ┌─────────────────────────────────────────────┐
                        │              Docker Network: payflow-net     │
                        │                                              │
  Browser               │  Nginx :80                                  │
  :3000 ──────────────► │  ├── /          → React SPA (static)        │
                        │  └── /api/**    → Spring Boot :8080         │
                        │                    │                        │
                        │         ┌──────────┴─────────┐              │
                        │         │   Spring Boot       │              │
                        │         │   (PayFlow API)      │              │
                        │         └──┬──────┬──────┬───┘              │
                        │            │      │      │                   │
                        │      Postgres  MongoDB  Redis                │
                        │      :5432    :27017    :6379                │
                        │      (users,  (audit    (idempotency         │
                        │       accts,   logs)     cache)              │
                        │       payments)                              │
                        │            │                                 │
                        │         Kafka :9092                          │
                        │      payments.initiated                      │
                        │      payments.processed                      │
                        │      payments.dlq                            │
                        └─────────────────────────────────────────────┘
```

---

## How a Payment Works (End-to-End)

```
User submits payment
        │
        ▼
POST /api/payments  ──► Check X-Idempotency-Key in Redis
        │                    │
        │               Key exists? ──► Return cached response (no duplicate)
        │
        ▼
Validate sender balance (fail fast with 422 if insufficient)
        │
        ▼
Save Payment(status=PENDING) → PostgreSQL
        │
        ▼
Store idempotency key → Redis (TTL 24h)
        │
        ▼
Publish PaymentInitiatedEvent → Kafka topic: payments.initiated
        │
        ▼
Return 202 Accepted (async — processing happens in background)

════════════════════════════════════════
Kafka Consumer (separate thread)
════════════════════════════════════════
        │
        ▼
Receive PaymentInitiatedEvent
        │
        ▼
Set status → PROCESSING
Write audit log (event=INITIATED) → MongoDB
        │
        ▼
Acquire optimistic locks on sender + receiver Account (@Version)
Debit sender balance
Credit receiver balance
        │
        │  ┌─ Success ──► status=SUCCESS
        └──┤
           └─ Failure ──► status=FAILED, failureReason saved

        │
        ▼
Publish PaymentProcessedEvent → Kafka topic: payments.processed
Write audit log (event=PROCESSED or FAILED) → MongoDB
Update idempotency cache in Redis
        │
        ▼
On unrecoverable error after 3 retries:
  → Route to payments.dlq (Dead Letter Queue)
```

---

## API Reference

### Auth

```bash
# Register new user
curl -X POST http://localhost:8080/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"secret123","fullName":"Test User"}'

# Login
curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@payflow.com","password":"password123"}'
# → returns { "token": "...", "email": "...", "fullName": "...", "role": "ROLE_USER" }

# Save token for subsequent requests
TOKEN=$(curl -s -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@payflow.com","password":"password123"}' | python -c "import sys,json; print(json.load(sys.stdin)['token'])")
```

### Account

```bash
# Get current user's account and balance
curl http://localhost:8080/api/accounts/me \
  -H "Authorization: Bearer $TOKEN"
```

### Payments

```bash
# Send a payment (idempotency key required)
curl -X POST http://localhost:8080/api/payments \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -H "X-Idempotency-Key: $(python -c 'import uuid; print(uuid.uuid4())')" \
  -d '{"receiverAccountNumber":"ACC-BOB-002","amount":250.00,"currency":"USD"}'
# → 202 Accepted, { "id": "...", "status": "PENDING", ... }

# Poll payment status
curl http://localhost:8080/api/payments/{id} \
  -H "Authorization: Bearer $TOKEN"

# List all payments (paginated)
curl "http://localhost:8080/api/payments?page=0&size=20" \
  -H "Authorization: Bearer $TOKEN"

# Get audit trail for a payment (from MongoDB)
curl http://localhost:8080/api/payments/{id}/audit \
  -H "Authorization: Bearer $TOKEN"

# Health check (no auth required)
curl http://localhost:8080/api/health
# → { "status": "UP" }
```

### Admin (ROLE_ADMIN only)

```bash
ADMIN_TOKEN=$(curl -s -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@payflow.com","password":"admin123"}' | python -c "import sys,json; print(json.load(sys.stdin)['token'])")

# System-wide stats
curl http://localhost:8080/api/admin/stats \
  -H "Authorization: Bearer $ADMIN_TOKEN"

# All payments across all users (paginated)
curl "http://localhost:8080/api/admin/payments?page=0&size=20" \
  -H "Authorization: Bearer $ADMIN_TOKEN"

# Single payment by ID
curl http://localhost:8080/api/admin/payments/{id} \
  -H "Authorization: Bearer $ADMIN_TOKEN"

# All users with account balances
curl http://localhost:8080/api/admin/users \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

---

## How to Test

### 1 · Manual UI Test (Browser)

**As a regular user (Alice):**

1. Open http://localhost:3000 — should redirect to `/login`
2. Login as `alice@payflow.com` / `password123`
3. **Dashboard** — see account `ACC-ALICE-001` with balance `$10,000.00`
4. Click **Send** → fill in receiver `ACC-BOB-002`, amount `250`, currency `USD`
5. Submit — status page shows `PENDING`
6. Click **Check Status** manually — should move to `SUCCESS` within a few seconds
7. Enable **Auto-Poll** toggle → select interval (3s / 5s / 10s / 30s) → watch status update automatically
8. Return to Dashboard — balance shows `$9,750.00`
9. Check **History** — transaction appears with green `SUCCESS` badge

**As admin:**

1. Logout and login as `admin@payflow.com` / `admin123`
2. Lands on `/admin` — Overview shows stats (total payments, success rate, volume)
3. Click **Refresh Stats** to manually pull latest numbers
4. **Payments** tab — shows ALL system payments; click **View** on any row to open detail modal; click **Refresh Status** inside modal
5. **Users** tab — shows all users with live balances; Alice's balance reflects the $250 debit

**Edge cases to test:**
- Send $99,999 → error: *Insufficient funds*
- Send to `ACC-FAKE-999` → error: *Receiver account not found*
- Submit same payment twice (same idempotency key) → returns same cached response
- Visit `/admin` while logged in as Alice → redirected to Dashboard

---

### 2 · Automated API + Stress Test (Python)

**Install:**
```bash
pip install requests
```

**Run full suite** (unit tests + 30-payment load test, 10 threads):
```bash
python stress_test.py
```

**Options:**
```bash
# Unit tests only — no load test
python stress_test.py --skip-stress

# Heavy load — 100 payments, 20 workers
python stress_test.py --concurrent 20 --payments 100

# Load test only (skip unit tests)
python stress_test.py --stress-only --concurrent 15 --payments 50

# Custom backend URL
python stress_test.py --url http://localhost:8080

# Wait 30s for services to start (useful right after docker-compose up)
python stress_test.py --wait 30
```

**What the test suite validates:**

| Section | Checks |
|---------|--------|
| Health | `GET /api/health` returns `status: UP` |
| Auth | Register, duplicate email rejection, wrong password, login all 3 users, admin role returned correctly |
| Accounts | Balance fetch for alice + bob, unauthenticated request → 401 |
| Payments | Full PENDING→SUCCESS flow, idempotency (same key = same response), insufficient funds → 422, self-payment → 4xx, invalid receiver → 4xx, paginated list |
| Audit | MongoDB audit log has INITIATED event, correct structure |
| Admin | Stats fields present, all-payments list, users list, regular user → 403, unauthenticated → 401 |
| Stress | N concurrent payments with progress bar, P50/P95/P99 latencies, throughput (payments/sec), success rate ≥ 95% |

**Sample output:**
```
PayFlow Test Suite
  Target  : http://localhost:8080
  Workers : 10
  Payments: 30

────────────────────────────────────────────────────────────
  1 · Health Check
────────────────────────────────────────────────────────────
  ✔  GET /api/health → 200 (43ms)
  ✔  Health body has status=UP (43ms)

────────────────────────────────────────────────────────────
  7 · Stress Test  (30 payments, 10 workers)
────────────────────────────────────────────────────────────
  [██████████████████████████████] 30/30

  Stress Test Results
  Total payments            30
  Successful                30
  Failed (payment)          0
  Success rate              100.0%
  Throughput                3.2 payments/sec

  Latency (initiate → terminal)
  Avg        1842 ms
  P50        1700 ms
  P95        2900 ms
  P99        3100 ms

  All checks passed ✔
```

---

## Key Design Decisions

### Idempotency
Every `POST /api/payments` requires an `X-Idempotency-Key` (UUID) header.
The key is stored in Redis with a 24-hour TTL. If the same key is sent again, the cached `PaymentResponse` is returned immediately — no duplicate transaction, no duplicate Kafka event.

### Optimistic Locking
`Account` has a `@Version` field. When the Kafka consumer debits and credits accounts in parallel, Hibernate detects concurrent modifications and throws `OptimisticLockException`, preventing double-spend.

### BigDecimal for Money
All monetary values use `java.math.BigDecimal` (DECIMAL 19,4 in PostgreSQL). `double` and `float` are never used for money.

### Async Payment Processing
The HTTP request returns `202 Accepted` immediately after saving the payment and publishing to Kafka. The actual balance transfer happens asynchronously in the Kafka consumer. The frontend polls for the terminal status.

### Dead Letter Queue
If the Kafka consumer fails after 3 retries (2s apart), the message is routed to `payments.dlq`. The payment status is set to `FAILED` with a reason before routing, so the UI always shows a final state.

### Role-Based Access Control
- `ROLE_USER` — can only access their own payments and account
- `ROLE_ADMIN` — can access `/api/admin/**` endpoints; sees all users, all payments, system stats
- Admin routes on the frontend are guarded by both React route guards (UI) and Spring Security `@PreAuthorize` (API)

### Audit Trail
Every payment lifecycle event (INITIATED, PROCESSED, FAILED) is written to MongoDB as an immutable `AuditLog` document with a timestamp and metadata. This is separate from PostgreSQL so audit history is preserved even if the payment record is updated.

---

## Database Schema

```sql
-- PostgreSQL
users      (id UUID, email, password [bcrypt], full_name, role, created_at)
accounts   (id UUID, user_id FK, account_number, balance DECIMAL(19,4), currency, version)
payments   (id UUID, sender_account_id FK, receiver_account_id FK,
            amount DECIMAL(19,4), currency, status, idempotency_key,
            failure_reason, created_at, updated_at)

-- MongoDB
audit_logs { paymentId, event, amount, senderId, receiverId, timestamp, metadata }
```

---

## Environment Variables (set in docker-compose.yml)

| Variable | Description |
|----------|-------------|
| `POSTGRES_URL` | JDBC connection URL |
| `POSTGRES_USER` | PostgreSQL username |
| `POSTGRES_PASSWORD` | PostgreSQL password |
| `MONGO_URI` | MongoDB connection string |
| `REDIS_HOST` | Redis hostname |
| `KAFKA_BOOTSTRAP_SERVERS` | Kafka broker address |
| `JWT_SECRET` | HMAC-SHA256 signing key (≥ 256 bits) |
| `JWT_EXPIRY_MS` | Token lifetime in milliseconds (default 86400000 = 24h) |

---

## Troubleshooting

| Symptom | Cause | Fix |
|---------|-------|-----|
| Payments stuck in `PENDING` | Kafka type headers misconfigured | Ensure `spring.json.add.type.headers` is NOT set to `false`; consumer trusted packages = `"*"` |
| Admin payments page empty | `LazyInitializationException` on account associations | `AdminService` uses `@Transactional(readOnly=true)` + `findAllWithAccounts` (JOIN FETCH) |
| Port 3000 blank page | Frontend container didn't start | Check `docker-compose logs frontend`; backend must be healthy first |
| Zookeeper unhealthy | `nc` not available in Confluent image | Health check uses `cub zk-ready` (built into Confluent images) |
| 401 on all requests | JWT expired or missing | Re-login to get a fresh token |
| `circular reference` on startup | `JwtFilter` ↔ `SecurityConfig` cycle | `UserDetailsServiceImpl` is a separate `@Service` — don't define it as a `@Bean` inside `SecurityConfig` |
