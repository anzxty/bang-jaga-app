# Bang Jaga App

Point of sale with ingredient-based stock for small cafés and shops. Web, responsive for phone, tablet and desktop.

**Status: ready for user testing.** Data lives in Supabase (Postgres with row-level security per shop, Auth, Storage). Copy `.env.example` to `.env.local` and fill in the project URL and publishable key.

## Run it

```powershell
npm install
npm run dev
```

Open http://localhost:3000 and choose **Use demo account** on the login page.

## Pages

| Route | What it does |
| --- | --- |
| `/login` | Email and password login (demo account in `lib/seed.ts`) |
| `/sell` | Menu grid by category, order panel, checkout (cash with change, or QRIS, recorded as a note) |
| `/orders` | Sales by day, order detail, void (puts ingredients back), printable receipt at `/receipt/[id]` |
| `/summary` | Sales, orders, average order, sales by hour or day, cash vs QRIS, best sellers, low stock |
| `/menu` | Add, edit, hide and delete items: picture, price, category, recipe. Packaged items (cigarettes, bottled water) count 1:1 |
| `/stock` | Ingredients, restock, waste, stock count, per-item history |
| `/team` | Up to 5 users per shop, all with the same access |
| `/settings` | Shop details for receipts, own name and password, light or dark, reset demo data |

## Design system

Built on the **Untitled UI** design system. `design/tokens.json` is a copy of its tokens; `npm run tokens` regenerates `app/tokens.css`, which maps them to Tailwind utilities (`bg-brand-solid`, `text-secondary`, `border-primary`, `text-fg-quaternary`, `bg-utility-green-50`, ...). Base components live in `components/ui`. To change the brand colour, repoint the 11 `brand-*` slots in the tokens and rerun `npm run tokens`.

## Code map

- `lib/types.ts`: app-side data shapes
- `lib/supabase.ts`: browser Supabase client and row-to-app mapping
- `lib/store.ts`: app state. Loads the shop from Supabase after login, updates the screen at once and saves in the background. Sales, payments, voids and stock changes run as database functions
- `lib/seed.ts`: demo login and the 5-user limit
- `supabase/migrations`: database schema, policies and functions (applied to the project)
- `supabase/seed.sql`: creates the demo shop and its two test logins on a fresh database
- `supabase/functions/team`: edge function that adds and removes shop users
- `lib/cart.ts`: the current order (in memory)
