# Neuro

## Run it (Windows / any OS)

You need Node.js and MongoDB (local install or a free MongoDB Atlas URI).

### Backend
```
cd backend
npm install
copy .env.example .env      (macOS/Linux: cp .env.example .env)
```
Edit `.env` and set `MONGO_URI` and `JWT_SECRET`, then:
```
npm run seed     # creates demo user, manager and tasks
npm run dev      # http://localhost:5000
```

### Frontend
```
cd frontend
npm install
npm run dev      # http://localhost:5173
```

The frontend proxies `/api` to the backend. In development the dashboard
uses the seeded demo user (demo@neuro.com / demo1234) until a login page exists.

## Admin panel

`npm run seed` also creates an admin: **admin@neuro.com / admin1234** (change it after first login).

1. Open http://localhost:5173/login and sign in as the admin.
2. You land on `/admin`. Admins also get an **Admin Panel** link in the dashboard sidebar.
3. From the panel you can add users (name, email, password, role, reporting manager), edit them,
   reset passwords, deactivate/reactivate, and delete (this also deletes their tasks).

Already have a database and don't want to re-seed (seeding wipes all tasks)? Promote an existing user in Mongo:
```
db.users.updateOne({ email: "you@company.com" }, { $set: { role: "admin" } })
```

Admin API (all require an admin login): `GET /api/admin/stats`, `GET|POST /api/admin/users`,
`PATCH|DELETE /api/admin/users/:id`.
