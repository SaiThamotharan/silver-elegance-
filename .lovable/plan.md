
# Sri Swastikaa Silvers — Advanced Upgrade Plan

A focused, phased build that keeps the current site structure intact and adds persistence, dashboards, admin tools, contact email, and a premium Gold + Wine Green redesign.

## 1. Database & Persistence (Lovable Cloud)

New / updated tables (migration):
- `cart_items` — `user_id`, `product_id`, `quantity` (RLS: user owns rows). Replaces localStorage cart for logged-in users.
- `wishlists` — already exists, keep as-is.
- `orders` — add: `shipping_name`, `shipping_phone`, `shipping_address`, `payment_method`, `tracking_status` (enum: `placed`, `confirmed`, `packed`, `shipped`, `out_for_delivery`, `delivered`, `cancelled`), `tracking_updated_at`.
- `order_items` — already exists; add `name` and `image_url` snapshots so history survives product edits.
- `profiles` — add `phone`, `address` columns.
- Storage bucket `product-images` (public read, admin write) for admin image uploads.

RLS:
- Users: read/write only their own cart, wishlist, orders, profile.
- Admins (`has_role`): full read on orders/profiles, full CRUD on products, update `tracking_status`.

## 2. Customer Features

- **Persistent cart**: `CartContext` syncs to `cart_items` when logged in; merges localStorage cart on first login; falls back to localStorage when guest.
- **Checkout page** (`/checkout`): collects name, phone, address, payment method (COD / UPI placeholder); creates `orders` + `order_items`; clears cart.
- **Customer Dashboard** (`/account`) with tabs:
  - Profile (edit name, phone, address, avatar)
  - Orders (list with status badge, expand for items + tracking timeline)
  - Wishlist (existing data, shown here too)
  - Saved cart preview
- **Order tracking page** (`/orders/:id`): status timeline, items, total, shipping address.

## 3. Admin Dashboard

Expand existing `/admin` (protected by `isAdmin`) into tabs:
- **Products**: list + add/edit/delete; image upload to `product-images` bucket; stock + featured toggle.
- **Orders**: all orders, filter by status, change `tracking_status`, view customer + items.
- **Customers**: list profiles + order count + total spent.
- Stat cards: total revenue, orders today, low-stock items.

## 4. Contact Form → Email

- Edge function `send-contact-email` using Lovable's built-in transactional email system (no third-party keys needed).
- First step: configure email sender domain via the email-setup dialog.
- Contact page form (zod-validated) calls the function; admin receives the message at a configured admin email.

## 5. Design Overhaul — Gold + Wine Green Luxury

Update `index.css` + `tailwind.config.ts`:
- `--background`: warm ivory/cream
- `--primary`: deep wine green (`hsl(120 25% 18%)`)
- `--accent` / `--gold`: antique gold (`hsl(43 65% 52%)`)
- Keep `--sandal` as soft neutral surface
- New tokens: `--shadow-luxe`, `--gradient-gold`, `--gradient-wine`
- Serif display font (Cormorant/Playfair) + Inter body
- Update Header: full-width logo lockup with gold ring on wine background, refined nav typography, gold underline hover.
- Hero: large logo + tagline on wine/cream gradient with gold accents.
- Buttons: `premium` variant (gold gradient, soft shadow, subtle scale on hover).
- Cards: hairline gold borders, hover lift, image zoom.
- Smooth transitions globally; responsive review at sm/md/lg.

## 6. Routing & Protection

- `<RequireAuth>` wrapper for `/account`, `/checkout`, `/orders/:id`.
- `<RequireAdmin>` wrapper for `/admin`.
- Add routes to `App.tsx`.

## Technical notes (for reference)

- Stack stays React + Vite + Tailwind + shadcn + Lovable Cloud (Supabase).
- All data fetched via `@tanstack/react-query` hooks; no hardcoded product lists.
- Cart sync uses upsert on `(user_id, product_id)`.
- Email: Lovable transactional email + `email_send_log`; admin recipient stored as a secret.

## Suggested execution order

1. Migration (schema + storage bucket + RLS).
2. Persistent cart + checkout + customer dashboard + order tracking.
3. Admin dashboard expansion (products CRUD + image upload + orders mgmt).
4. Contact email (domain setup → edge function → form wiring).
5. Gold + Wine Green theme + Header/Hero polish.

## Open questions

- Admin email address to receive contact-form messages?
- Payment: keep as COD/manual placeholder for now, or wire Stripe/Razorpay later?
- Do you already own a domain for branded sender emails (e.g. `notify@swastikaasilvers.com`)? If not, we can start with default Lovable sending and add a domain later.
