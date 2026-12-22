# Cholo Server 🚗🏍️

REST API for **Cholo**, a car & bike rental platform.

> Work in progress. The full README (roles, features, live links, admin login, design decisions) will be completed as the project grows.

## Tech stack

- Node.js + Express 5 + TypeScript
- MongoDB + Mongoose
- Zod (validation)

## Run locally

```bash
pnpm install
cp .env.example .env   # then fill in the values
pnpm dev
```

## Scripts

| Script | What it does |
| --- | --- |
| `pnpm dev` | Run in watch mode with `tsx` |
| `pnpm build` | Compile TypeScript to `dist/` |
| `pnpm start` | Run the compiled server |
| `pnpm typecheck` | Type-check without emitting files |
