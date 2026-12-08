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
<<<<<<< HEAD
=======
<<<<<<< HEAD
>>>>>>> 3bba7258cf81082e2faa8400d2c47513255c4d70

### Admin sidebar & attendance

The admin area (`/admin`) has a sidebar with **Users** and **Attendance**.

<<<<<<< HEAD
Attendance is **automatic**: every login creates a session, logout closes it, and the dashboard pings
the server every 2 minutes so "online" stays accurate (a closed tab counts as signed out at its last activity,
shown as "No sign-out"). Nothing is marked by hand. The page has three tabs:

- **Current day:** live status for everyone (Online / Signed out / Not in yet / Late), first login, last logout
  and time today. Refreshes every 30 seconds. Filter by role, status chip or search.
- **History:** every login and logout on any chosen day, with duration.
- **Monthly Attendance:** average login / logout time, working days (days with a login) and absent days per person.
  Click a row for the day-by-day breakdown. Sundays are excluded. Days before a person joined, or before
  attendance tracking started, are never counted as absent.

Settings (backend `.env`): `ATTENDANCE_TZ` (default `Asia/Kolkata`) decides which calendar day a login belongs to;
`LATE_AFTER` (default `10:30`) is the late cut-off.

Only logins made through `/login` are tracked. Logins from before this update (old tokens) and the dev
demo-user fallback have no session, so those people show as "Not in yet" until they sign in again.

Attendance API (admin only): `GET /api/admin/attendance/today`, `GET /api/admin/attendance/history?date=YYYY-MM-DD`,
`GET /api/admin/attendance/monthly?month=YYYY-MM` (history and monthly accept `&role=user|admin`).
=======
- **Attendance → Daily:** pick a date (defaults to today), set each active user to Present / Late / Half day /
  Absent / On leave, optionally add check-in/check-out times and a note. Changes save immediately.
  "Mark unmarked as present" fills in only people with no record yet and never overwrites existing ones.
- **Attendance → Monthly report:** per-user totals and an attendance % for any month
  (present + late + half-day x 0.5, divided by present + late + half-day + absent; leave is excluded).
- Deleting a user also deletes their attendance records. Deactivated users don't appear in attendance.

Attendance API (admin only): `GET /api/admin/attendance?date=YYYY-MM-DD`, `PUT /api/admin/attendance`,
`POST /api/admin/attendance/bulk`, `GET /api/admin/attendance/report?month=YYYY-MM`.
=======
>>>>>>> cd9585f42e04ae343b765107a7352ffb464df324
>>>>>>> 3bba7258cf81082e2faa8400d2c47513255c4d70
