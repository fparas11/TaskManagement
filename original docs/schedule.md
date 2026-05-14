
1. Environment Preparation (1 day)
- Install Node.js LTS (20+), Yarn (npm i -g yarn), PostgreSQL (locally or Docker).
- Download VS Code + extensions: ES7+ React/Redux, Prisma, Thunder Client, Draw.io Integration.
- Install Git, create GitHub repo (git init, git remote add origin).
- Create folder structure:
  
  task-manager/
  ├── backend/     ├── frontend/     ├── docs/         ├── prisma/         ├── tests/         ├── docker-compose.yml  └── README.md
  
- Docker-compose.yml: postgres + redis.
- .gitignore: node_modules, .env, dist.

2. Documentation (2-3 days) – exam priority
- *Engineering Problem* (architecture.md): Describe distributed synchronization challenges, CAP theorem (CP), edit conflicts, ACL multi-tenant.
- *Architecture Diagram* (Draw.io): Client (React+WebSocket) → Nginx → Node.js cluster (PM2) → Prisma → PostgreSQL/Redis. Export PNG+SVG.
- *Data Model* (model_data.md + ERD diagram):
 | Entity    | Key Fields                             | Relations                 |
| --------- | -------------------------------------- | ------------------------- |
| User      | id, email, password_hash, created_at   | 1:N Lists, N:M Roles      |
| List      | id, name, owner_id, is_shared, version | 1:N Tasks, 1:N ChangeLogs |
| Task      | id, list_id, title, done, updated_at   | belongs_to List           |
| Role      | user_id, list_id, type (owner/collab)  | M:N User-List             |
| ChangeLog | list_id, user_id, action, timestamp    | belongs_to List           |
- *Use Cases* (PlantUML or Markdown): Registration → create/share list → collab edit → conflict resolution.
- *Requirements*:
  - Functional: CRUD lists/tasks, real-time sync, roles, change history.
  - Non-functional: <1s sync latency, 99% uptime, JWT expiry 15min, bcrypt salt 12+.

## 3. Backend Setup (3 days)

cd backend && yarn init -y
yarn add express socket.io jsonwebtoken bcryptjs prisma @prisma/client cors helmet morgan dotenv ioredis
yarn add -D nodemon supertest @types/*

- .env: DATABASE_URL, JWT_SECRET, REDIS_URL, PORT=5000.
- prisma/schema.prisma: define models above, npx prisma migrate dev --name init.
- Structure: src/index.js, controllers/auth.js, sockets/lists.js, middleware/auth.js.
- Implement:
  1. Auth: register/login (JWT + refresh token in Redis).
  2. REST API: CRUD lists/tasks (role checks).
  3. WebSocket: rooms per list_id, broadcast changes, conflict: last-write-wins (timestamp).

## 4. Frontend Setup (3 days)

npx create-vite@latest frontend --template react && cd frontend
yarn add react-router-dom axios socket.io-client zustand
yarn add -D vitest @vitejs/plugin-react

- Structure: src/components/Lists/, hooks/useAuth.js, hooks/useRealtime.js, services/api.js.
- Implement:
  1. Auth pages (login/register).
  2. Dashboard: private/shared lists.
  3. Real-time: Socket.io connect, subscribe to list rooms, optimistic updates.
  4. Role UI: owner can share/delete, collab only CRUD tasks.

## 5. Integration & Core Features (4 days)
- Connect frontend-backend: Axios interceptor with JWT.
- Synchronization: WebSocket emit 'task_updated' → validation → DB → broadcast.
- Change history: auto-log on every update (ChangeLog insert).
- Conflicts: client sends version/timestamp, server reject + merge if older.

## 6. Testing (2 days)

yarn global add artillery pm2

- *Unit API*: Supertest (auth, CRUD) – target 80% coverage.
- *Load tests*: Artillery YAML: 1000 users, 10k req/s on WebSocket.
- *E2E*: Playwright/Vitest (login → create list → share → concurrent edit).
- *Security*: Test SQL injection, XSS, JWT expiry.

## 7. Optional (bonus, 2 days)
- Offline: Service Worker + IndexedDB + sync queue.
- Notifications: Socket.io 'notify' for new tasks.
- Analytics: task completion stats (Chart.js).

## 8. Finalization & Demo (1 day)
- Deploy: Render/Vercel (frontend), Railway (backend+DB).
- README.md: setup instructions, diagrams, API docs (Swagger?).
- Presentation: 10min demo (2 browsers, live collab edit).
- Commit and push everything.

## Execution Priority
1. Documentation + diagrams (exam).
2. Auth + REST CRUD.
3. WebSocket sync.
4. Tests + deploy.