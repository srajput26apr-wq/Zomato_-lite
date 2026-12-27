import { NextResponse } from "next/server";
import { getDb } from "@/db";

export const dynamic = "force-dynamic";

const POSTGRES_INTEGER_MAX = 2147483647;

type ReviewRow = {
  id: number;
  rating: number;
  comment: string;
  created_at: string | Date;
};

function notFound() {
  return NextResponse.json(
    { error: "Restaurant not found." },
    { status: 404, headers: { "Cache-Control": "no-store" } },
  );
}

function parseRestaurantId(rawId: string) {
  if (!/^[1-9]\d*$/.test(rawId)) {
    return null;
  }

  const id = Number(rawId);

  if (!Number.isSafeInteger(id) || id > POSTGRES_INTEGER_MAX) {
    return null;
  }

  return id;
}

function toReview(row: ReviewRow) {
  return {
    id: row.id,
    rating: row.rating,
    comment: row.comment,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id: rawId } = await context.params;
  const restaurantId = parseRestaurantId(rawId);

  if (restaurantId === null) {
    return notFound();
  }

  try {
    const sql = getDb();

    const [restaurant] = await sql`
      SELECT id, name, cuisine, area
      FROM restaurants
      WHERE id = ${restaurantId}
      LIMIT 1
    `;

    if (!restaurant) {
      return notFound();
    }

    // The answer is computed from the stored facts on every request.
    const [stats] = await sql`
      SELECT
        AVG(rating)::float8 AS average_rating,
        COUNT(*)::int AS total_reviews
      FROM reviews
      WHERE restaurant_id = ${restaurantId}
    `;

    const reviewRows = await sql`
      SELECT id, rating, comment, created_at
      FROM reviews
      WHERE restaurant_id = ${restaurantId}
      ORDER BY created_at DESC, id DESC
    `;

    const allReviews = (reviewRows as ReviewRow[]).map(toReview);
    const latestReview = allReviews.length > 0 ? allReviews[0] : null;
    const olderReviews = allReviews.slice(1);

    const rawAverage = stats.average_rating;
    const averageRating =
      rawAverage === null || rawAverage === undefined
        ? null
        : Math.round(Number(rawAverage) * 10) / 10;

    const totalReviews = Number(stats.total_reviews);

    return NextResponse.json(
      {
        name: restaurant.name,
        cuisine: restaurant.cuisine,
        area: restaurant.area,
        averageRating,
        totalReviews,
        latestReview,
        reviews: olderReviews,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("GET /api/restaurants/[id] failed:", error);

    return NextResponse.json(
      {
        error:
          "Something went wrong while loading the restaurant. Please try again.",
      },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
