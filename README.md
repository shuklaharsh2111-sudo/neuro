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

### Admin sidebar & attendance

The admin area (`/admin`) has a sidebar with **Users**, **Attendance**, **Online**, **Companies** and **Announcements**.
HR has its own separate panel (see below).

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
`GET /api/admin/attendance/monthly?month=YYYY-MM` (history and monthly accept `&role=user|hr|admin`).

## HR panel (separate from the admin panel)

HR lives at **`/hr`**, with its own login redirect, sidebar and API. It is no longer part of the admin panel.

**Roles:** `user` (employee), `hr`, `admin`.
- HR staff sign in at `/login` and land on `/hr`. Admins create HR accounts from **Admin -> Users -> Add user**
  (pick the *HR* role) or promote an existing user with *Edit*.
- Admins can open `/hr` too (there is no link to it in the admin sidebar). To make it HR-only, change `HR_PANEL_ROLES`
  in `backend/middleware/auth.js` and `frontend/src/utils/roles.js`.
- An HR user who opens the normal dashboard sees an **HR Panel** button in the sidebar.

**HR panel pages:** *Dashboard* (headcount, attendance, birthdays, roles and new joiners at a glance) and
*Employees* (searchable directory). **Onboard Employee** and every employee record use the full HR form:
personal details, employment, responsibilities, payroll, statutory, documents, verification, assets, HR notes.

**What HR can and cannot do** (enforced on the server, `backend/routes/hr.js`):
- Can: onboard employees, edit employee records, upload photos/documents.
- Cannot: choose or change roles (onboarded accounts are always plain employees), change an existing password,
  activate/deactivate or delete accounts, edit admin accounts, or call any `/api/admin/*` route.

**What admins do now:** the Users page manages *accounts* (name, email, role, reporting manager, password reset,
activate/deactivate, delete) with a compact form. Payroll, documents and other employee details are edited in the HR panel.

`npm run seed` also creates **hr@neuro.com / hr123456** (change it after first login).

`npm run seed` also creates a Client Servicing user, **client@neuro.com / client123** (change it after first login). Client Servicing employees can create tasks, like admins.

HR API (HR or admin): `GET /api/hr/dashboard`, `GET|POST /api/hr/users`, `PATCH /api/hr/users/:id`, `POST /api/hr/upload`.
