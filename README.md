#  CodeVector Products Browser (200,000+ Records)

[![Node.js](https://img.shields.io/badge/Node.js-v20+-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-5.2.1-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![Prisma](https://img.shields.io/badge/Prisma-7.8.0-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16+-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)

A high-performance backend and companion frontend designed to query, filter, and paginate through **200,000+ products** instantaneously (sub-10ms response times) using **Keyset (Cursor-based) Pagination** and **Snapshot isolation** to prevent duplicates or missed items during high-concurrency writes.

---

##  Key Architectural & Design Decisions

### 1. Keyset (Cursor-Based) Pagination vs. Offset Pagination
Traditional offset pagination (`LIMIT 20 OFFSET 100000`) becomes increasingly slow in relational databases. PostgreSQL must perform a full index scan and discard the first 100,000 matching rows, resulting in $O(N)$ query complexity. 

This project uses **Keyset Pagination** (`WHERE (createdAt, id) < (cursorCreatedAt, cursorId)`). By filtering on the index keys directly, query performance remains **$O(1)$ constant time** regardless of whether the user is on page 1 or page 5,000.

### 2. Snapshot-Based Data Consistency
In real-world e-commerce catalogs, products are constantly created or updated. If 50 new products are created while a user is on page 1:
* **Without a Snapshot**: When the user requests page 2, the newly added products shift the pagination boundary downward. Older products are pushed to page 2, causing the user to see duplicate entries.
* **With a Snapshot**: At the start of the browsing session, the server registers a **snapshot timestamp**. All subsequent pagination queries use a strict upper-bound condition: `createdAt <= snapshotTime`. This effectively isolates the user's view, ensuring they neither see duplicate listings nor miss items due to concurrent database insertions.

### 3. Stable Tie-Breaker Sorting
When sorting items by creation time, sorting solely on `createdAt` is dangerous because multiple rows can share the exact same timestamp (especially during bulk inserts/seeding). If timestamps match, the database ordering is non-deterministic.
To solve this, this implementation uses `id` (UUID) as a deterministic tie-breaker:
* **Sort Order**: `orderBy: [{ createdAt: "desc" }, { id: "desc" }]`
* **Cursor Filters**: 
  ```javascript
  where: {
    OR: [
      { createdAt: { lt: cursorCreatedAt } },
      { createdAt: cursorCreatedAt, id: { lt: cursorId } }
    ]
  }
  ```
This guarantees absolute ordering determinism across pages.

---

##  Database Performance & Indexing Strategy

To keep query performance under **10ms** across **200,000 records**, composite database indexes were explicitly added in [schema.prisma](file:///Users/saubhagyaanubhav/Desktop/Codevector_Assignment/codevector-products/server/prisma/schema.prisma):

```prisma
model Product {
  id        String   @id @default(uuid())
  name      String
  category  String
  price     Decimal  @db.Decimal(10, 2)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([createdAt, id])
  @@index([category, createdAt, id])
}
```

### Why these indexes match the query planner:
1. **Global Feed**: When browsing all products, the database query filters and sorts by `createdAt` and `id`. The composite index `[createdAt, id]` allows the query optimizer to perform a fast index range scan in reverse order without a disk-based filesort.
2. **Category Feed**: When filtering by category, the composite index `[category, createdAt, id]` is used. PostgreSQL performs an index equality lookup on the first column (`category`) and then range-scans the pre-ordered `createdAt` and `id` segments instantly.

---

##  Local Setup Instructions

### Prerequisites
* **Node.js** (v20 or higher)
* **PostgreSQL** database instance (local or hosted on Supabase/Neon)

### 1. Server Setup

Navigate to the `server` directory and install dependencies:
```bash
cd server
npm install
```

Create a `.env` file based on `.env.example`:
```bash
cp .env.example .env
```
Update `DATABASE_URL` in `.env` with your PostgreSQL connection string.

Run the Prisma migrations to create the database schema and indexes:
```bash
npx prisma migrate dev
```

Seed the database with **200,000** mock products. The seed script inserts records in efficient batches of 5,000:
```bash
npm run seed
```

Start the development server:
```bash
npm run dev
```
The server will start on port `5001` (configured in `.env`).

---

### 2. Client Setup

Navigate to the `client` directory and install dependencies:
```bash
cd ../client
npm install
```

Create a `.env` file based on `.env.example`:
```bash
cp .env.example .env
```
Make sure `VITE_API_BASE_URL` points to your backend server (e.g., `http://localhost:5001`).

Start the frontend development server:
```bash
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

---

##  API Reference

### Get Products
Retrieves a paginated list of products.

* **Endpoint**: `/api/products`
* **Method**: `GET`
* **Query Parameters**:
  * `limit` *(optional)*: Number of records to return (Default: `20`, Max: `100`).
  * `category` *(optional)*: Filter products by category name.
  * `cursor` *(optional)*: Base64 encoded keyset cursor for pagination.
  * `snapshot` *(optional)*: ISO-8601 timestamp representing the browse session ceiling.

* **Response Example (200 OK)**:
```json
{
  "data": [
    {
      "id": "c6a7dbde-c793-4a0b-ac43-cf85c0746e50",
      "name": "Product 1",
      "category": "electronics",
      "price": "520.45",
      "createdAt": "2026-06-24T12:00:00.000Z",
      "updatedAt": "2026-06-24T12:00:00.000Z"
    }
  ],
  "pagination": {
    "limit": 20,
    "hasMore": true,
    "nextCursor": "eyJjcmVhdGVkQXQiOiIyMDI2LTA2LTI0VDEyOjAwOjAwLjAwMFoiLCJpZCI6ImM2YTdkYmRlLWM3OTMtNGEwYi1hYzQzLWNmODVjMDc0NmU1MCJ9",
    "snapshot": "2026-06-24T12:30:00.000Z"
  }
}
```

---

##  AI Usage Disclosure

### How AI was utilized:
* **Frontend Scaffolding**: AI assisted in generating the base React layout, setting up CSS transitions, and styling cards/badges.
* **Seed Script Scaffolding**: AI helped structure the batching logic (`createMany`) and index calculation.

### Manually Added/Corrected Items:
* **SQL Query Planning**: Verified Postgres query plans (`EXPLAIN ANALYZE`) to ensure composite indexes were properly utilized during index-scans for composite `OR` logic.
* **Deployment Scripts**: Fixed missing `"build"` command scripts on the server and converted dev database migration commands into production-ready `prisma migrate deploy` scripts to prevent deployment failures.
* **Snapshot Consistency Loop**: Refined the frontend snapshot state management to ensure that shifting filters (such as switching categories) correctly clears the current snapshot, while standard page transitions preserve it.

---

## Future Improvements (Given More Time)

1. **Prisma Native Database Connector**: Currently, the server uses the `@prisma/adapter-pg` JavaScript driver adapter. While functional, removing the JS pool adapter and leveraging Prisma's native Rust-compiled PostgreSQL query engine would improve query throughput and reduce runtime memory footprints.
2. **Robust Cursor Error Handling**: Add decryption safeguards to return user-friendly error details if a user attempts to pass a malformed base64 cursor string.
3. **Database Column Mapping**: Map database column names to snake_case (`created_at` and `updated_at`) using Prisma's `@map` decorator to adhere to PostgreSQL column standards while keeping camelCase in JavaScript code.
