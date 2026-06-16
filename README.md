# Project Name - Task Manager

## Description


A full-stack task and collaboration app built with React, TypeScript, Express, MongoDB, and Socket.IO.

## Overview

This repository is organized as a single codebase with two runtime parts:

- Frontend in the repository root, built with Vite + React
- Backend in [`backend/`](./backend), built with Express + MongoDB

The app includes:

- Authentication
- Users
- Tasks
- Notes
- Comments
- Attachments
- History tracking
- Real-time updates through Socket.IO

## Tech Stack

- Frontend: React, TypeScript, Vite
- Backend: Node.js, Express, Socket.IO
- Database: MongoDB with Mongoose
- Security: Helmet, CORS, rate limiting, XSS filtering
- Tooling: ESLint, TypeScript

## Project Structure

```text
/
|-- src/                 # Frontend source code
|-- public/              # Static assets served by Vite
|-- backend/             # API server
|   |-- config/          # Database connection and config
|   |-- middleware/      # Express middleware
|   |-- models/          # Mongoose models
|   |-- routes/          # API routes
|   |-- services/        # Backend utility services
|   `-- index.js         # Backend entry point
|-- dist/                # Frontend build output
|-- README.md
|-- package.json
`-- vite.config.ts
```

## Frontend

Main frontend files:

- [`src/main.tsx`](./src/main.tsx)
- [`src/App.tsx`](./src/App.tsx)
- [`src/App.css`](./src/App.css)
- [`src/index.css`](./src/index.css)

## Backend

Backend entry point:

- [`backend/index.js`](./backend/index.js)

Backend folders:

- [`backend/config/`](./backend/config)
- [`backend/middleware/`](./backend/middleware)
- [`backend/models/`](./backend/models)
- [`backend/routes/`](./backend/routes)
- [`backend/services/`](./backend/services)

API route groups:

- `/auth`
- `/users`
- `/tasks`
- `/notes`
- `/comments`
- `/attachments`
- `/history`

Utility endpoints:

- `GET /` returns a basic backend status response
- `GET /test` returns a simple API health check

## Requirements

- Node.js 18 or newer
- MongoDB database
- A frontend environment variable for the API URL if deployed separately

## Setup

1. Install dependencies:

```bash
npm install
```

2. Configure environment variables.

Frontend example:

```bash
VITE_API_URL=http://localhost:4000
```

Backend example:

```bash
CLIENT_ORIGIN=http://localhost:5173
PORT=4000
```

3. Start the backend:

```bash
npm run dev:api
```

4. Start the frontend:

```bash
npm run dev
```

## Available Scripts

From the repository root:

```bash
npm run dev
npm run dev:api
npm run build
npm run lint
npm run preview
```

- `npm run dev` starts the frontend with Vite
- `npm run dev:api` starts the backend API server
- `npm run build` type-checks and builds the frontend
- `npm run lint` runs ESLint
- `npm run preview` serves the frontend production build locally

## Development Notes

- The frontend runs on `http://localhost:5173` by default
- The backend runs on `http://localhost:4000` by default
- The backend enables CORS for the configured `CLIENT_ORIGIN`
- Socket.IO is initialized in the backend server
- Uploaded files are served from the backend `/uploads` path

## Deployment

Recommended approach:

- Keep one repository
- Deploy the frontend and backend separately
- Point the frontend to the deployed API with `VITE_API_URL`
- Set `CLIENT_ORIGIN` on the backend to the deployed frontend URL

This works well because:

- The code stays in sync in one repo
- You still get independent deployments
- Local development remains simple

Separate repos only make sense if:

- Different teams own frontend and backend
- The backend needs to serve multiple clients
- You want completely separate release cycles

## Repository Guidance

If you keep this as one repo, the current layout is already valid:

- Frontend at the root
- Backend in `backend/`
- Shared project docs at the root

If you later split it, the frontend and backend can become independent repos without changing the internal app structure much.

## Next Step

Replace `Project Name` at the top with the actual app name before publishing.
