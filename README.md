# Cementerio Parroquial de Julio Andrade — public portal (proposal)

[Español](README.es.md) · **Live demo:** https://cementerio-julio-andrade.vercel.app

## Business problem
A rural parish (GAD Parroquial Rural de Julio Andrade, Tulcán, Carchi) runs its cemetery on paper. Families travel to the office to find where a relative is buried, to ask for a burial, an exhumation, a niche lease or a certificate, and to check whether their request moved. Staff answer the same questions by phone every day, and renewals of burial rights are missed.

This portal puts those processes online behind **one QR code on the cemetery door**: search, map, a memorial page per person (with consent), eight request forms answered mostly with one tap, and request tracking. Staff get an admin panel.

## Architecture

```mermaid
flowchart LR
  QR[Door poster QR] --> SPA[Static site on Vercel<br/>index.html + app.js + tramites.js]
  SPA -- publishable key --> RPC[Supabase RPCs<br/>buscar_difuntos · memorial · mapa · crear_solicitud · estado_solicitud]
  RPC --> DB[(Postgres + RLS)]
  Admin[Admin panel] -- Supabase Auth --> DB
```

- **Public side never reads tables directly.** Visitors only call security-definer functions that return what a family authorised: names and years, never full dates or the responsible person's phone. Search needs at least 3 letters and returns at most 20 rows.
- **Publishing a memorial requires a signed family authorisation** (`consentimiento_fecha`; printable form at `#/autorizacion`).
- **Admins** are Supabase Auth users listed in `administradores`; Row Level Security enforces it.

## Impact (measured so far)
- 8 request types with conditional questions; checked end to end on the live site (request stored with its answers, then tracked by number + ID card).
- Privacy checks on the live site: direct table reads by an anonymous visitor are refused (`permission denied for table difuntos`); 2-letter searches return nothing; search is accent-insensitive.
- Not measured yet: time saved per request and phone calls avoided. These need a pilot with the parish office.

All 20 deceased records and 240 spaces are **fictional demo data**.

## Technical part
- `index.html`, `app.js` (views and admin), `tramites.js` (request forms), `fondos.css` (photo backgrounds), `config.js` (Supabase URL + publishable key, safe in the browser; access is enforced by RLS).
- `supabase/migrations/`: full schema, policies and functions.
- `cartel/`: A4 door poster with the central QR (HTML, PNG, PDF).
- CI (`.github/workflows/ci.yml`): full-history gitleaks scan, JavaScript syntax check, and a site check (every referenced file exists, no leftover demo banners).
- Run locally: `python -m http.server 5520` in this folder.

Photos: Gianna B, Gabriele Romano and Brett Jordan on [Unsplash](https://unsplash.com) (Unsplash license).

## License
MIT — see [LICENSE](LICENSE).
