"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeftIcon, ArrowRightIcon, StarIcon } from "@/components/icons";
import type {
  ApiErrorResponse,
  RestaurantResponse,
  ReviewCreatedResponse,
} from "@/lib/types";

const STAR_VALUES = [1, 2, 3, 4, 5];

type LoadState = "loading" | "ready" | "error";

function PageShell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen">
      <div className="mx-auto w-full max-w-[560px] px-5 pb-16 pt-10 sm:px-6 sm:pb-24 sm:pt-14">
        {children}
      </div>
    </main>
  );
}

export default function WriteReviewPage() {
  const params = useParams<{ restaurantId: string }>();
  const router = useRouter();
  const restaurantId = Number(params.restaurantId);

  const [restaurant, setRestaurant] = useState<RestaurantResponse | null>(
    null,
  );
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [loadError, setLoadError] = useState("");

  const [rating, setRating] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    setLoadState("loading");
    setLoadError("");

    fetch(`/api/restaurants/${params.restaurantId}`, { cache: "no-store" })
      .then(async (response) => {
        const body = (await response.json().catch(() => null)) as
          | (RestaurantResponse & { error?: string })
          | { error?: string }
          | null;

        if (cancelled) {
          return;
        }

        if (!response.ok) {
          const message =
            body && "error" in body && typeof body.error === "string"
              ? body.error
              : "We could not load this restaurant right now.";
          setLoadError(message);
          setLoadState("error");
          return;
        }

        if (!body || !("name" in body)) {
          setLoadError("We could not load this restaurant right now.");
          setLoadState("error");
          return;
        }

        setRestaurant(body);
        setLoadState("ready");
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError("Could not reach the server. Please try again.");
          setLoadState("error");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [params.restaurantId]);

  const canSubmit =
    rating !== null && comment.trim().length > 0 && !isSubmitting;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (rating === null || comment.trim().length === 0 || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId,
          rating,
          comment: comment.trim(),
        }),
      });

      const body = (await response.json().catch(() => null)) as
        | ReviewCreatedResponse
        | ApiErrorResponse
        | null;

      if (!response.ok) {
        // Show the backend's own message, never a made-up replacement.
        setError(
          body && "error" in body && typeof body.error === "string"
            ? body.error
            : "The review could not be saved.",
        );
        setIsSubmitting(false);
        return;
      }

      router.push(`/restaurant/${restaurantId}`);
    } catch {
      setError("Could not reach the server. Please try again.");
      setIsSubmitting(false);
    }
  }

  if (loadState === "loading") {
    return (
      <PageShell>
        <div
          role="status"
          aria-live="polite"
          className="flex min-h-[60vh] flex-col justify-center"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-accent">
            Write a review
          </p>
          <p className="mt-4 font-display text-4xl leading-tight text-ink">
            Loading restaurant&hellip;
          </p>
        </div>
      </PageShell>
    );
  }

  if (loadState === "error" || !restaurant) {
    return (
      <PageShell>
        <div className="border-b border-line pb-9">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-accent">
            Write a review
          </p>
          <h1 className="mt-5 font-display text-5xl leading-[0.95] tracking-[-0.02em] text-ink sm:text-6xl">
            We couldn&rsquo;t open this page.
          </h1>
          <p className="mt-5 text-[15px] leading-relaxed text-muted">
            {loadError}
          </p>
        </div>
        <Link
          href="/restaurant/1"
          className="mt-8 inline-flex items-center gap-2 text-sm font-medium text-ink underline decoration-line underline-offset-4 transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-paper"
        >
          Go to Ludhiana Burrito
          <ArrowRightIcon className="h-4 w-4" />
        </Link>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <Link
        href={`/restaurant/${restaurantId}`}
        className="inline-flex items-center gap-2 rounded-full text-sm text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-paper"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Back to restaurant
      </Link>

      <header className="mt-10 sm:mt-12">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-accent">
          Write a review
        </p>
        <h1 className="mt-3 font-display text-[52px] leading-[0.92] tracking-[-0.02em] text-ink sm:text-[62px]">
          {restaurant.name}
        </h1>
        <p className="mt-4 flex flex-wrap items-center gap-x-2 text-[15px] text-muted">
          <span>{restaurant.cuisine}</span>
          <span aria-hidden="true" className="text-[#b8afa2]">
            &middot;
          </span>
          <span>{restaurant.area}</span>
        </p>
      </header>

      <form onSubmit={handleSubmit} className="mt-10 sm:mt-12">
        <fieldset>
          <legend className="text-[15px] font-medium text-ink">
            How was your meal?
          </legend>

          <div
            role="radiogroup"
            aria-label="Rating from 1 to 5 stars"
            className="mt-4 flex items-center gap-2.5"
          >
            {STAR_VALUES.map((value) => {
              const isSelected = rating === value;
              const isFilled = rating !== null && value <= rating;

              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  aria-label={`${value} ${value === 1 ? "star" : "stars"}`}
                  onClick={() => {
                    setRating(value);
                    if (error) {
                      setError(null);
                    }
                  }}
                  className={`flex h-12 w-12 items-center justify-center rounded-full border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper ${
                    isSelected
                      ? "border-accent bg-[#f5e8dd] text-accent"
                      : isFilled
                        ? "border-[#d8b9a7] bg-surface text-accent"
                        : "border-line bg-surface text-[#c4bbae] hover:border-[#d8b9a7] hover:text-accent-soft"
                  }`}
                >
                  <StarIcon filled={isFilled} className="h-[22px] w-[22px]" />
                </button>
              );
            })}
          </div>

          <p
            aria-live="polite"
            className="mt-3 min-h-5 text-[13px] text-muted"
          >
            {rating === null
              ? "Tap a star from 1 to 5"
              : `${rating} out of 5 selected`}
          </p>
        </fieldset>

        <div className="mt-7">
          <label
            htmlFor="comment"
            className="text-[15px] font-medium text-ink"
          >
            Your review
          </label>
          <textarea
            id="comment"
            name="comment"
            rows={5}
            value={comment}
            onChange={(event) => {
              setComment(event.target.value);
              if (error) {
                setError(null);
              }
            }}
            placeholder="What did you order? How was it?"
            className="mt-3 w-full resize-none rounded-2xl border border-line bg-surface px-4 py-4 text-[15.5px] leading-relaxed text-ink placeholder:text-[#a39b90] transition-colors focus:border-[#c99f86] focus:outline-none focus:ring-2 focus:ring-[#e3cabb]"
          />
        </div>

        {error ? (
          <p
            role="alert"
            className="mt-4 rounded-2xl border border-[#deb29d] bg-[#fbeee6] px-4 py-3 text-sm leading-relaxed text-[#843a1f]"
          >
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={!canSubmit}
          className="group mt-6 inline-flex w-full items-center justify-between rounded-full bg-accent py-2 pl-6 pr-2 text-[15px] font-medium text-white transition-colors hover:bg-[#963f21] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper disabled:cursor-not-allowed disabled:bg-[#e9e3da] disabled:text-[#7d766c]"
        >
          <span>{isSubmitting ? "Submitting\u2026" : "Submit review"}</span>
          <span
            className={`flex h-11 w-11 items-center justify-center rounded-full transition-transform duration-200 ${
              canSubmit
                ? "bg-white/15 group-hover:translate-x-0.5"
                : "bg-[#dcd5ca]"
            }`}
          >
            <ArrowRightIcon className="h-[18px] w-[18px]" />
          </span>
        </button>
      </form>
    </PageShell>
  );
}
