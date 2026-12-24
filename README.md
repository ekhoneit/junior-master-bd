# Junior Master BD — Monorepo

Smart Toys for Little Superheroes — kids toy e-commerce platform (Next.js, Express, Prisma, Supabase PostgreSQL `juniormaster` schema, Better Auth, BizMation order sync).

## Structure
- `junior-master-frontend/`: Next.js customer storefront
- `junior-master-admin/`: Next.js admin panel (orders, POS, inventory, CMS)
- `junior-master-server/`: Express REST API with Prisma (`juniormaster` schema), Better Auth, BizMation, PDF invoices

Each app has a Dockerfile for Dokploy (Build Type = Dockerfile, Build Path = the app folder).
