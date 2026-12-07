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
