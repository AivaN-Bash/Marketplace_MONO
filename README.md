# Marketplace MONO

React marketplace and admin dashboard for MONO/VAULT.

## Local development

Install dependencies, then run the frontend and API in separate terminals:

```bash
npm install
npm run dev
```

Frontend: `http://localhost:5173`

In a second terminal:

```bash
npm run api:dev
```

API: `http://localhost:8080`

Run `npm run format` to format the frontend source.

## Spring Boot API

Local development uses H2. Neon requires the `neon` Spring profile and environment variables documented in `.env.example`.

The storefront includes separate customer and admin sign-in pages. Customers can create an account at `/account`; customer accounts cannot access admin endpoints.

## Production deployment

Vercel Services deploy the storefront and Spring Boot API as two container services in the same project. Requests under `/api/` route to Spring Boot; all other paths route to the storefront, so the browser uses one origin for the API and secure admin cookies. The project root in Vercel must be the repository root (`.`).

1. Rotate any Neon password that has been shared. Do not commit or share the replacement.
2. In Vercel, set the project's Function Region to Singapore (`sin1`), set `PORT=8080` for Production and Preview, and keep **Enable access to System Environment Variables** enabled. Ensure the project is not forcing the old Rust framework/build configuration.
3. Add these Vercel environment variables for the API: `SPRING_PROFILES_ACTIVE=neon`, `DATABASE_URL` (Neon JDBC URL), `DATABASE_USERNAME`, `DATABASE_PASSWORD`, `JWT_SECRET` (at least 32 random characters), `ADMIN_EMAIL`, and `ADMIN_PASSWORD`.
4. Deploy the `main` branch. The Vercel Services and Container Runtime features are Beta; the configuration builds both containers and runs Flyway against Neon.

You can use `.env.example` with Vercel's **Import .env** option after replacing every placeholder locally. Do not import it unchanged or commit actual credentials.

Vercel Container Runtime and Services are Beta and use metered compute. The Hobby plan currently includes monthly compute allowances; check Vercel Usage and billing because exceeding allowances can pause deployments or require paid usage.

The API allows the exact production and deployment hostnames from Vercel's system variables for credentialed CORS; no wildcard Vercel origin is used.

## Local demo accounts

Use these mock accounts with the local H2 development database:

| Account | Login ID | Password |
| --- | --- | --- |
| Admin | `admin` | `admin123` |
| Customer | `demo.customer@monovault.local` | `customer123` |

The mock customer can sign in at `/account`; the admin uses `/admin`. Demo accounts are enabled for local development and disabled in the `neon` production profile. Never use these passwords in production.

On Vercel, the admin signs in with `ADMIN_EMAIL` or the part before `@` as the username, and uses `ADMIN_PASSWORD`. Email matching is case-insensitive. Customers can create their own accounts through the customer sign-up page.

The database migration seeds the storefront catalog with 100 units per item. Order checkout decrements each item's database stock transactionally; insufficient stock rejects the entire order.
