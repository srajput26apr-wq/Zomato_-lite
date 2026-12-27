import { NextResponse } from "next/server";
import { getDb } from "@/db";

export const dynamic = "force-dynamic";

function badRequest(error: string) {
  return NextResponse.json({ error }, { status: 400 });
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return badRequest("Request body must be valid JSON.");
  }

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return badRequest("Request body must be a JSON object.");
  }

  const { restaurantId, rating, comment } = body as {
    restaurantId?: unknown;
    rating?: unknown;
    comment?: unknown;
  };

  // 1. Rating: a whole number from 1 to 5.
  if (
    typeof rating !== "number" ||
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5
  ) {
    return badRequest("Rating must be a whole number between 1 and 5.");
  }

  // 2. Comment: a non-empty string after trimming whitespace.
  if (typeof comment !== "string" || comment.trim().length === 0) {
    return badRequest("Comment cannot be empty.");
  }

  // 3. Restaurant: must actually exist in the database.
  if (
    typeof restaurantId !== "number" ||
    !Number.isInteger(restaurantId) ||
    restaurantId < 1
  ) {
    return badRequest("Restaurant does not exist.");
  }

  try {
    const sql = getDb();

    const restaurant = await sql`
      SELECT id
      FROM restaurants
      WHERE id = ${restaurantId}
      LIMIT 1
    `;

    if (restaurant.length === 0) {
      return badRequest("Restaurant does not exist.");
    }

    const [savedReview] = await sql`
      INSERT INTO reviews (restaurant_id, rating, comment)
      VALUES (${restaurantId}, ${rating}, ${comment.trim()})
      RETURNING id
    `;

    return NextResponse.json(
      { success: true, reviewId: savedReview.id },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST /api/reviews failed:", error);

    return NextResponse.json(
      {
        error:
          "Something went wrong while saving the review. Please try again.",
      },
      { status: 500 },
    );
  }
}
