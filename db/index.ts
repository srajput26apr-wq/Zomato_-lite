import { neon } from "@neondatabase/serverless";

/**
 * Creates the database client when a request needs it.
 *
 * Keeping this lazy means the app can still build even if DATABASE_URL is
 * missing; the failure shows up as a clear server error when data is requested.
 */
export function getDb() {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL is not set. Add it to .env.local locally or to your Vercel project settings.",
    );
  }

  return neon(databaseUrl);
}
