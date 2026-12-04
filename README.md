# Marketplace MONO

React marketplace and admin dashboard for MONO/VAULT.

## Local development

```bash
npm install
npm run dev
```

Frontend: `http://localhost:5173`

## Spring Boot API

```bash
npm run api:dev
```

API: `http://localhost:8080`

Local development uses H2 and demo admin credentials. Neon requires the `neon` Spring profile and environment variables documented in `.env.example`.

## Demo admin

Use only in local development. Replace demo credentials with Neon-backed Argon2 authentication before production.
