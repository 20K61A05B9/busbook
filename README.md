# BusBook

Bus ticket booking with a live seat map and an admin dashboard.
React (Vite) + Node/Express + MongoDB. Admin login uses a JWT in an HttpOnly cookie.

## Run it

You need Node 18+ and MongoDB running locally (or an Atlas connection string).

```bash
# 1. Backend
cd backend
npm install
# edit .env: MONGO_URI, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm run seed      # creates the admin and sample buses
npm run dev       # API on http://localhost:5000

# 2. Frontend (new terminal)
cd frontend
npm install
npm run dev       # site on http://localhost:5173
```

Open http://localhost:5173. Admin page: http://localhost:5173/#/admin
Default admin (from `.env`): admin@busbook.com / Admin@12345 — change it before deploying.

## Login flow

1. Admin enters email and password.
2. `POST /api/admin/login` finds the admin and compares the bcrypt hash.
3. Wrong credentials → 401 "Login failed". Correct → JWT is signed and set as an HttpOnly cookie.
4. Every admin API call sends the cookie; `verifyAdmin` checks the JWT.
5. Invalid or missing token → 401 "Access denied". Valid → the admin operation runs.

## Before going live

Set `NODE_ENV=production` (cookie becomes `secure`), use a long random `JWT_SECRET`,
set `CLIENT_ORIGIN` to your site URL, and consider adding rate limiting to the login route.
