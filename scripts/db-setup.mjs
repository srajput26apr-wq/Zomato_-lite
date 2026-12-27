import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { neon } from "@neondatabase/serverless";

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

/**
 * Minimal .env loader so the setup script works on any Node 20+ version.
 * Real environment variables always win over values from a file.
 */
function loadEnvFile(fileName) {
  const filePath = path.join(projectRoot, fileName);

  if (!existsSync(filePath)) {
    return;
  }

  for (const line of readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);

    if (!match) {
      continue;
    }

    const [, key, rawValue] = match;

    if (process.env[key] !== undefined) {
      continue;
    }

    let value = rawValue;

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    process.env[key] = value;
  }
}

loadEnvFile(".env.local");
loadEnvFile(".env");

if (!process.env.DATABASE_URL) {
  console.error(
    "DATABASE_URL is missing. Add it to .env.local before running npm run db:setup.",
  );
  process.exit(1);
}

const sql = neon(process.env.DATABASE_URL);

const schemaPath = path.join(projectRoot, "db", "schema.sql");
const schema = readFileSync(schemaPath, "utf8");
const statements = schema
  .split(";")
  .map((statement) => statement.trim())
  .filter(Boolean);

// Start from a clean slate so the seed is predictable every time it runs.
await sql.query("DROP TABLE IF EXISTS reviews");
await sql.query("DROP TABLE IF EXISTS restaurants");

for (const statement of statements) {
  await sql.query(statement);
}

const [restaurant] = await sql`
  INSERT INTO restaurants (name, cuisine, area)
  VALUES ('Ludhiana Burrito', 'Indian', 'Sector 32')
  RETURNING id, name, cuisine, area
`;

const seedReviews = [
  { rating: 5, comment: "Paneer burrito is unreal", daysAgo: 8 },
  { rating: 4, comment: "Good, but slow service", daysAgo: 6 },
  { rating: 4, comment: "Solid. Would repeat.", daysAgo: 2 },
];

for (const review of seedReviews) {
  await sql`
    INSERT INTO reviews (restaurant_id, rating, comment, created_at)
    VALUES (
      ${restaurant.id},
      ${review.rating},
      ${review.comment},
      NOW() - (${review.daysAgo}::int * INTERVAL '1 day')
    )
  `;
}

const restaurants = await sql`
  SELECT id, name, cuisine, area
  FROM restaurants
  ORDER BY id
`;

const reviews = await sql`
  SELECT id, restaurant_id, rating, comment, created_at
  FROM reviews
  ORDER BY created_at ASC, id ASC
`;

console.log("\nDatabase ready: restaurants and reviews tables created.\n");

console.log("restaurants");
console.table(
  restaurants.map((row) => ({
    id: row.id,
    name: row.name,
    cuisine: row.cuisine,
    area: row.area,
  })),
);

console.log("reviews");
console.table(
  reviews.map((row) => ({
    id: row.id,
    restaurant_id: row.restaurant_id,
    rating: row.rating,
    comment: row.comment,
    created_at: new Date(row.created_at).toISOString(),
  })),
);

console.log(
  "\nNotice what is NOT stored: there is no average_rating column and no latest_review column.",
);
console.log(
  "The API calculates AVG(rating), COUNT(*), and the newest review whenever the page asks.\n",
);
