# Architecture

## One image, many restaurants
Scaniny is a single Docker image. Each restaurant is a separate deployment of that image with:
- its own **`.env`** (restaurant name, branding, languages, currency, admin account, a random 256-bit session secret),
- its own **SQLite database and uploads folder** in a mounted volume,
- its own **subdomain**, served by Caddy with automatic HTTPS.

Onboarding a restaurant is a script that generates the `.env` (random secrets and admin password), starts the container bound to `127.0.0.1:<port>`, and writes a Caddy site file. Updating every restaurant means building the image once and restarting each container; their data and config are untouched.

**Why not one shared multi-tenant database?** For a small number of restaurants on one server, physical isolation is simpler and safer: there's no tenant filter to forget, a client can be backed up, moved or deleted on its own, and a bug in one install can't expose another's orders.

## Request flow
1. The customer scans `https://<restaurant>.<domain>/t/<table-token>`. The token is 96 random bits per table, so it can't be guessed.
2. The menu is server-rendered in the customer's language (cookie), with RTL layout for Arabic.
3. **Place order** → `POST /api/t/<token>/order`: rate-limited, validated, priced from the database, saved, then an event is emitted.
4. The cashier dashboard holds a **Server-Sent Events** stream (`/api/admin/orders/stream`, behind auth). The in-process event bus pushes the new order and the dashboard plays a sound.
5. The customer's status page polls `/api/t/<token>/order/<id>`, which only answers if the order belongs to that table token.

## Data model
`Settings` (one row: branding and languages) · `User` (owner) · `Table` (label, QR token, active) · `Category` · `MenuItem` (translations stored as JSON, price, image, tags, availability) · `Order` (status workflow NEW → CONFIRMED → DONE / REJECTED / CANCELLED) · `OrderItem` (unit price **copied at order time**, so later price changes don't rewrite history). See [`code-samples/schema.prisma`](../code-samples/schema.prisma).

## Operations
- **Server:** Ubuntu VPS, Docker, Caddy, UFW (only 22/80/443 open), swap.
- **Backups:** nightly SQLite-safe backups of every restaurant, 14-day retention.
- **Billing reminders:** a small script sends renewal reminders to my phone.
