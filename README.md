# Scaniny: QR Ordering for Restaurants

Customers scan the QR code on their table, browse the menu in **English, French or Arabic**, and order from their phone. The order appears instantly on the cashier's screen with a sound alert. No app to install, no account to create.

I designed, built and deployed Scaniny on my own: Next.js app, Docker images, a self-managed Linux server, HTTPS, backups, and the security hardening described below.

> **This is a showcase repo.** Scaniny is a product I sell to restaurants, so the full source, deploy scripts and client data stay private. Here you'll find the architecture, the security design, screenshots, and the security-relevant parts of the code in [`code-samples/`](code-samples/).

| Customer (phone) | Cart | Arabic (RTL) |
|---|---|---|
| ![Menu](screenshots/customer-menu.png) | ![Cart](screenshots/customer-cart.png) | ![Arabic](screenshots/customer-menu-arabic.png) |

**Cashier dashboard: orders arrive live**
![Orders dashboard](screenshots/admin-orders.png)

| Menu management | Tables & printable QR codes |
|---|---|
| ![Menu admin](screenshots/admin-menu.png) | ![Tables](screenshots/admin-tables.png) |

## Features
- **Customer:** QR → menu with categories, search, tags (popular, vegetarian, new…), cart with per-item notes, live order status.
- **Three languages** with a full right-to-left layout for Arabic; any untranslated field falls back to the default language.
- **Cashier dashboard:** orders pushed live over Server-Sent Events with a sound alert; Confirm / Reject / Done workflow; history view; master "accepting orders" switch.
- **Owner admin:** categories and items (prices, photos, tags, sold-out toggle), tables, printable QR sheet.
- **White-label:** name, logo, brand colour, currency, languages and timezone come from config, so onboarding a restaurant needs no code change.

## Stack
Next.js 15 (App Router, Server Actions) · TypeScript · Tailwind · Prisma + SQLite · jose (JWT) · bcrypt · Docker · Caddy (automatic HTTPS) · Ubuntu VPS with UFW

## Architecture (short)
```
            HTTPS (Let's Encrypt)
 phone ──► Caddy ──► restaurant-a.<domain> ──► container A (Next.js + SQLite volume)
 cashier           └► restaurant-b.<domain> ──► container B (Next.js + SQLite volume)
                        one image, one container + one database per restaurant
```
Each restaurant gets its **own container and its own database**, so one client's data can never leak into another's through a missing `WHERE` clause. Containers listen on `127.0.0.1` only; Caddy is the single public entry point. Details: [docs/architecture.md](docs/architecture.md).

## Security
I audited the app against an 18-point checklist and fixed what it found. Highlights:
- Session JWTs signed with a required 256-bit secret: the app **refuses to run without it** (no `dev-secret` fallback).
- Login brute-force protection (per IP and per account), timing-safe for unknown emails; order-spam limits per IP and per table.
- **Prices are always taken from the database**, never from the client; customers can only see orders placed from their own table's token.
- Strict security headers (CSP, frame-ancestors, HSTS, nosniff…); `npm audit`: 0 vulnerabilities.

Full write-up, including what's still on the roadmap: [docs/security.md](docs/security.md).

## Status
Built and tested end-to-end, and ran in production on my own VPS with a demo restaurant (2026). It's currently being moved to new hosting; the next step is the first restaurant clients.

## Author
**Mohamed Aziz Jallouli**, Cyber Security Engineering student at Xiamen University Malaysia.
[LinkedIn](https://www.linkedin.com/in/mohamed-aziz-jallouli) · [GitHub](https://github.com/jallouly)

*Screenshots are from a local instance with demo data.*

## License
All rights reserved. Scaniny is a commercial product; this repository is a showcase for portfolio review. See [LICENSE](LICENSE).
