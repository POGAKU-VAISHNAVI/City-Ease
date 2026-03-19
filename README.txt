
# CityEase Full‑Stack (Minimal)
Backend: Node.js + Express + SQLite
Frontend: Your existing `sp51.html` + `api-integration.js`

## 1) Backend setup
```
cd backend
cp .env.example .env   # (edit JWT_SECRET if you want)
npm install
npm run start
```
Server runs at http://localhost:3000

## 2) Frontend integration
At the very end of your existing HTML (right before </body>), add:
```html
<script>
  // Optionally point to a deployed API:
  // window.CITYEASE_API_BASE = 'https://your-domain.com';
</script>
<script src="./api-integration.js"></script>
```

This will wire:
- submitRegistration() -> POST /api/auth/register
- submitLogin()        -> POST /api/auth/login
- submitBooking()      -> POST /api/bookings (JWT required)

After login, a JWT is stored in localStorage (`ce_token`).

## 3) Test flow
1. Open your HTML (frontend/sp51.html or your original file).
2. Click "Create one" → register.
3. Login → book a service → proceed → confirm.

## Notes
- Services and professionals are served from simple JSON seed files.
- Payments are a stub endpoint returning ok (Cash on Delivery pattern).
- Extend controllers and DB schema as needed.
