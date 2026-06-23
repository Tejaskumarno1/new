# ScoreBoard System

A high-performance backend and an elegant live frontend that demonstrate API design, concurrency control, duplicate request handling, and fair ranking logic.

## Overview
This project provides a ranking system where users earn points via transactions. It features:
- **Idempotency**: Duplicate transactions (same `transaction_id`) are safely ignored without raising errors.
- **Concurrency**: Fast and thread-safe data updates using atomic Database UPSERT (`INSERT ... ON CONFLICT DO UPDATE`). 
- **Fair Ranking**: Rankings are calculated primarily by `total_points`, resolving ties with `transaction_count` (active users first), and then by `last_active` timestamp (early achievers first).
- **Validation**: Strict input validation via Pydantic and FastAPI, preventing negative logic holes or zero-point spamming.
- **Aesthetic Frontend**: Premium UI with glassmorphism and modern styling, fully interacting with the backend.

## Tech Stack
- **Backend**: Python, FastAPI, SQLAlchemy, SQLite (for ease of deployment, utilizing atomic updates for thread-safety).
- **Frontend**: Vanilla HTML/CSS/JS with modern UI features.

## How to Run Locally

### 1. Backend Server
Navigate to the `backend` directory, install requirements, and run:
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```
The backend API will be available at `http://localhost:8000`. Swagger documentation is auto-generated at `http://localhost:8000/docs`.

### 2. Frontend
Serve the `frontend` directory using any local web server. For example:
```bash
cd frontend
python3 -m http.server 8080
```
Open your browser and navigate to `http://localhost:8080`.

## API Endpoints

### 1. `POST /transaction`
Processes a transaction and updates the user's score atomically.
- **Payload**: `{"transaction_id": "uuid", "user_id": "string", "amount": number}`
- **Concurrency & Duplicates**: Relies on a unique constraint for `transaction_id`. If a duplicate is received, the system returns a `200 OK` with a status of `ignored`. Uses an atomic UPSERT to safely calculate total points even with simultaneous requests.

### 2. `GET /summary/{userId}`
Retrieves a user's total points, transaction count, and the last active timestamp.
- **Returns**: `{"user_id": "string", "total_points": float, "transaction_count": int, "last_active": "datetime"}`

### 3. `GET /ranking`
Retrieves the top 100 users based on the fair ranking algorithm.
- **Returns**: A list of users with their calculated rank and scores.

## Concurrency & Fairness Approach
1. **Handling Simultaneous Requests**: Traditional read-modify-write patterns result in race conditions. We bypass this entirely by using SQLite's native `INSERT ... ON CONFLICT DO UPDATE` capability (UPSERT). The database natively serializes these operations, ensuring complete accuracy of aggregate points.
2. **Duplicate Processing**: By forcing the client to provide an idempotency key (`transaction_id`) mapped as a primary key, any concurrent identical requests will fail gracefully at the database level (`IntegrityError`), allowing us to ignore them cleanly.
3. **Fairness**: Point ties are broken logically. Higher transaction counts are favored (to encourage activity), and for matching counts, the earliest achiever (lowest `last_active` upon reaching the score) would naturally win out. (Our code sorts by `last_active` ASC).

## Deployment & Demonstration
Watch the screen-recorded video (link provided) to see the system handling requests, gracefully rejecting duplicates, and instantly updating rankings.
