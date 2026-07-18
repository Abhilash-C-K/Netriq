# NetrIQ V2 — API Documentation

This document describes all registered FastAPI endpoints, authentication configurations, request/response models, and WebSockets channels in NetrIQ V2.

---

## 🔑 Authentication
The API utilizes JWT (JSON Web Token) bearer authentication.
* **Token Retrieval:** Send a `POST` request to `/login` to obtain an access token.
* **Header Format:** Include `Authorization: Bearer <your_token>` in all protected requests.

---

## 👥 Roles & Permissions
1. **Viewer:** Read-only access to all dashboards, charts, threat logs, and incident records.
2. **SOC Analyst:** Viewer access + prediction runs, registering feedback, and active response operations (blocking/quarantining/whitelisting IPs).
3. **Admin:** Full privileges, including user creation/deletion, viewing system logs, and destructive incident purges.

---

## 🛡️ Endpoints Map

### 1. Authentication

#### `POST /login`
* **Description:** Log in to obtain a JWT token.
* **Authentication:** None (Public)
* **Request Body:**
  ```json
  {
    "username": "admin",
    "password": "admin123"
  }
  ```
* **Response (200 OK):**
  ```json
  {
    "access_token": "eyJhbG...",
    "token_type": "bearer",
    "user": {
      "username": "admin",
      "role": "Admin"
    }
  }
  ```

#### `GET /me`
* **Description:** Retrieve current authenticated user details.
* **Authentication:** All Roles

---

### 2. Threat Analysis & ML Predictions

#### `POST /predict`
* **Description:** Run machine learning threat classification on a CSV log file.
* **Authentication:** SOC Analyst / Admin
* **Request Body:**
  ```json
  {
    "file_name": "incoming-logs/network_log.csv"
  }
  ```
* **Response (200 OK):**
  ```json
  {
    "results": [
      {
        "source_ip": "165.135.22.187",
        "prediction": "Attack",
        "confidence": 98.4,
        "severity": "High",
        "action": "Block"
      }
    ]
  }
  ```

#### `GET /model-info`
* **Description:** Get feature importances and parameters of the active Random Forest classifier.
* **Authentication:** All Roles

---

### 3. Incidents Lifecycle

#### `GET /incidents`
* **Description:** Get list of incidents with optional filters (`status`, `severity`, `assigned_to`).
* **Authentication:** All Roles

#### `POST /incidents`
* **Description:** Manually create a new incident.
* **Authentication:** SOC Analyst / Admin
* **Request Body:**
  ```json
  {
    "title": "Suspicious Port Sweep",
    "attack_type": "Port Scan",
    "severity": "Medium",
    "priority": "Medium",
    "source_ip": "10.0.0.1",
    "target_ip": "10.0.0.2"
  }
  ```

#### `PUT /incidents/{id}`
* **Description:** Update incident status, priority, severity, or analyst assignment.
* **Authentication:** SOC Analyst / Admin

#### `POST /incidents/{id}/comments`
* **Description:** Add investigation notes/comments.
* **Authentication:** SOC Analyst / Admin

#### `DELETE /incidents/{id}`
* **Description:** Permanently purge an incident (removes associated threat links).
* **Authentication:** Admin Only

---

### 4. Threat Response (SOAR)

#### `POST /response/block`
* **Description:** Block a target IP via Windows Firewall (Simulation or Live mode).
* **Authentication:** SOC Analyst / Admin
* **Request Body:**
  ```json
  {
    "ip": "192.168.1.99",
    "reason": "Suspicious DOS attempts"
  }
  ```

#### `POST /response/quarantine`
* **Description:** Isolate an endpoint IP from network traffic.
* **Authentication:** SOC Analyst / Admin

#### `POST /response/whitelist`
* **Description:** Mark an IP as trusted/safe (removes from active blocks/quarantines).
* **Authentication:** SOC Analyst / Admin

---

### 5. System Administration (Admin Only)

#### `GET /users`
* **Description:** Get a list of all registered accounts.
* **Authentication:** Admin Only

#### `POST /users`
* **Description:** Create a new user account.
* **Authentication:** Admin Only

#### `GET /audit-logs`
* **Description:** Fetch administrative audit trails.
* **Authentication:** Admin Only

---

### 6. Real-Time WebSockets

#### `WebSocket /ws`
* **Description:** Broadcasts threat detection events and response operations to connected clients in real-time.
* **Authentication:** None (Connection established via client WS protocols).
* **Payload Format:**
  ```json
  {
    "type": "action_update",
    "source_ip": "192.168.1.99",
    "status": "Blocked"
  }
  ```
