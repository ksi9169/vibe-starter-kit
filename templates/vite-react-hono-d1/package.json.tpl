{
  "name": "__SLUG__",
  "private": true,
  "version": "0.1.0",
  "description": "__DESC__",
  "type": "module",
  "engines": {
    "node": ">=22"
  },
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "preview": "npm run build && vite preview",
    "db:migrate:local": "wrangler d1 migrations apply __SLUG__-db --local",
    "db:migrate:remote": "wrangler d1 migrations apply __SLUG__-db --remote",
    "deploy": "npm run build && wrangler deploy",
    "cf-typegen": "wrangler types",
    "doctor": "node scripts/doctor.mjs",
    "find": "node scripts/find-fn.mjs",
    "codemap": "node scripts/gen-codemap.mjs",
    "hooks:install": "node scripts/install-hooks.mjs"
  },
  "dependencies": {
    "hono": "^5.0.4",
    "lucide-react": "^1.94.0",
    "react": "^19.3.1",
    "react-dom": "^19.3.1",
    "react-router-dom": "^7.18.8"
  },
  "devDependencies": {
    "@cloudflare/vite-plugin": "^1.72.3",
    "@cloudflare/workers-types": "^5.20261217.1",
    "@tailwindcss/vite": "^4.3.5",
    "@types/react": "^19.3.4",
    "@types/react-dom": "^19.3.0",
    "@vitejs/plugin-react": "^6.3.1",
    "tailwindcss": "^4.3.5",
    "typescript": "^7.1.2",
    "vite": "^8.4.5",
    "wrangler": "^4.176.0"
  }
}
