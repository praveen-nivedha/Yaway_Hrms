import { defineConfig } from "prisma/config";

// Load .env for local development.
// In Docker production, DATABASE_URL is injected directly as an env var.
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const dotenv = require('dotenv') as typeof import('dotenv');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const path = require('path') as typeof import('path');
  dotenv.config({ path: path.resolve(__dirname, '../../.env') });
} catch {
  // dotenv not available — DATABASE_URL must be set in the environment
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
  },
});
