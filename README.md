# Uber Ride Booking

A full-stack ride-booking application with separate rider, captain, and admin experiences. Riders can find pickup and destination locations, check fares, request rides, and follow ride progress. Captains can manage ride requests and trip status, while administrators can manage users, captains, and rides.

This is an independent learning project and is not affiliated with or endorsed by Uber.

## Features

- Rider and captain registration, login, and profile flows
- Ride fare estimates, ride requests, captain matching, OTP-based ride starts, and trip completion
- Live ride and captain updates over Socket.IO
- Location suggestions and ride mapping through Geoapify
- Admin dashboard for ride, user, and captain management, including audit-aware record deletion

## Tech stack

- **Frontend:** React, Vite, Tailwind CSS
- **Backend:** Node.js, Express, MongoDB/Mongoose, Socket.IO

## Requirements

- Node.js 20 or newer
- npm
- MongoDB running locally or a MongoDB connection URI
- A Geoapify API key for location search and map features

## Setup

1. Clone the repository and install dependencies in both applications:

   ```bash
   cd backend
   npm install
   cd ../frontend
   npm install
   ```

2. Configure the backend:

   ```bash
   cd ../backend
   cp .env.example .env
   ```

   On Windows PowerShell, use `Copy-Item .env.example .env` instead. Set `DB_CONNECT`, `JWT_SECRET`, and `GEOAPIFY_API_KEY` in `backend/.env`. Keep this file local; it contains secrets.

3. Configure the frontend:

   ```bash
   cd ../frontend
   cp .env.example .env
   ```

   On Windows PowerShell, use `Copy-Item .env.example .env` instead. `VITE_BASE_URL` should point to the backend (default: `http://localhost:4000`).

## Run locally

Start MongoDB, then run the backend and frontend in separate terminals:

```bash
cd backend
npm run dev
```

```bash
cd frontend
npm run dev
```

The frontend is served by Vite (usually at `http://localhost:5173`) and the backend listens on the configured `PORT` (default: `4000`). The backend allows the local Vite origin by default; configure `ADMIN_CORS_ORIGINS` as a comma-separated list when using other frontend origins.

## Admin account

Create an admin account using the backend script after configuring the database:

```bash
cd backend
npm run provision-admin -- "Admin Name" "admin@example.com" "a-long-password" superadmin
```

The role can be `admin` or `superadmin`. Use a unique password of at least eight characters.

## Main API routes

- `/users` — rider registration, login, profile, and logout
- `/captains` — captain registration, login, profile, and logout
- `/rides` — fare estimates and ride lifecycle
- `/maps` — location suggestions
- `/api/admin` — admin authentication, dashboard, and management endpoints

Authenticated endpoints use cookies. The frontend and backend must be configured with matching local origins and credentials enabled.
