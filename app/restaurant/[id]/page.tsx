"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowRightIcon } from "@/components/icons";
import { formatReviewDate } from "@/lib/format";
import type { RestaurantResponse } from "@/lib/types";

type PageState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: RestaurantResponse };

function PageShell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen">
      <div className="mx-auto w-full max-w-[560px] px-5 pb-16 pt-12 sm:px-6 sm:pb-24 sm:pt-20">
        {children}
      </div>
    </main>
  );
}

export default function RestaurantPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [state, setState] = useState<PageState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;

    setState({ status: "loading" });

    fetch(`/api/restaurants/${id}`, { cache: "no-store" })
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
          setState({ status: "error", message });
          return;
        }

        if (!body || !("name" in body)) {
          setState({
            status: "error",
            message: "We could not load this restaurant right now.",
          });
          return;
        }

        setState({ status: "ready", data: body });
      })
      .catch(() => {
        if (!cancelled) {
          setState({
            status: "error",
            message: "Could not reach the server. Please try again.",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  if (state.status === "loading") {
    return (
      <PageShell>
        <div
          role="status"
          aria-live="polite"
          className="flex min-h-[55vh] flex-col justify-center"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-accent">
            Zomato Lite
          </p>
          <p className="mt-4 font-display text-4xl leading-tight text-ink">
            Loading restaurant&hellip;
          </p>
        </div>
      </PageShell>
    );
  }

  if (state.status === "error") {
    return (
      <PageShell>
        <div className="border-b border-line pb-9">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-accent">
            Zomato Lite
          </p>
          <h1 className="mt-5 font-display text-5xl leading-[0.95] tracking-[-0.02em] text-ink sm:text-6xl">
            We couldn&rsquo;t open this page.
          </h1>
          <p className="mt-5 text-[15px] leading-relaxed text-muted">
            {state.message}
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

  const { data } = state;
  const olderReviews = data.reviews;

  // The frontend simply prints the value the backend computed. No maths here.
  const averageToPrint =
    data.averageRating === null ? "\u2014" : data.averageRating;

  const reviewCountLabel = `${data.totalReviews} ${
    data.totalReviews === 1 ? "review" : "reviews"
  }`;

  return (
    <PageShell>
      <article>
        <header>
          <h1 className="font-display text-[52px] leading-[0.92] tracking-[-0.02em] text-ink sm:text-[64px]">
            {data.name}
          </h1>
          <p className="mt-4 flex flex-wrap items-center gap-x-2 text-[15px] text-muted">
            <span>{data.cuisine}</span>
            <span aria-hidden="true" className="text-[#b8afa2]">
              &middot;
            </span>
            <span>{data.area}</span>
          </p>
        </header>

        <section
          aria-label="Overall rating"
          className="mt-10 flex items-end gap-4 border-b border-line pb-9 sm:mt-12"
        >
          <p className="font-display text-[96px] leading-[0.75] tracking-[-0.045em] text-ink sm:text-[116px]">
            {averageToPrint}
          </p>
          <div className="pb-0.5">
            <p className="text-[15px] font-medium leading-none text-ink">
              {data.totalReviews === 0 ? "No ratings yet" : "stars"}
            </p>
            <p className="mt-2 text-[13px] leading-none text-muted">
              {reviewCountLabel}
            </p>
          </div>
        </section>

        {data.latestReview ? (
          <>
            <section aria-labelledby="latest-review-heading" className="mt-9">
              <article className="rounded-[22px] border border-[#e3d2c2] bg-[#f0e5d8] px-6 py-6 sm:px-7 sm:py-7">
                <div className="flex items-center justify-between gap-4">
                  <h2
                    id="latest-review-heading"
                    className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#9a4423]"
                  >
                    Latest review
                  </h2>
                  <time
                    dateTime={data.latestReview.createdAt}
                    className="shrink-0 text-xs text-muted"
                  >
                    {formatReviewDate(data.latestReview.createdAt)}
                  </time>
                </div>

                <blockquote className="mt-5">
                  <p className="whitespace-pre-wrap break-words font-display text-[29px] leading-[1.16] tracking-[-0.01em] text-ink sm:text-[33px]">
                    &ldquo;{data.latestReview.comment}&rdquo;
                  </p>
                </blockquote>

                <p className="mt-5 text-[13px] font-medium text-[#6d5b4e]">
                  {data.latestReview.rating} out of 5
                </p>
              </article>
            </section>

            {olderReviews.length > 0 ? (
              <section aria-labelledby="older-reviews-heading" className="mt-10">
                <h2
                  id="older-reviews-heading"
                  className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted"
                >
                  Older reviews
                </h2>
                <ol className="mt-2 divide-y divide-line">
                  {olderReviews.map((review) => (
                    <li key={review.id} className="py-5 last:pb-0">
                      <div className="flex items-baseline justify-between gap-4">
                        <p className="text-sm font-medium text-ink">
                          {review.rating} out of 5
                        </p>
                        <time
                          dateTime={review.createdAt}
                          className="shrink-0 text-xs text-muted"
                        >
                          {formatReviewDate(review.createdAt)}
                        </time>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap break-words text-[15.5px] leading-[1.65] text-[#3d3933]">
                        {review.comment}
                      </p>
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}
          </>
        ) : (
          <section
            aria-labelledby="empty-reviews-heading"
            className="mt-9 rounded-[22px] border border-line bg-surface px-6 py-9 text-center"
          >
            <h2
              id="empty-reviews-heading"
              className="font-display text-3xl leading-tight text-ink"
            >
              No reviews yet.
            </h2>
            <p className="mx-auto mt-3 max-w-[34ch] text-[15px] leading-relaxed text-muted">
              Be the first to tell people what to order at {data.name}.
            </p>
          </section>
        )}

        <div className="mt-10">
          <Link
            href={`/review/${id}`}
            className="group inline-flex w-full items-center justify-between rounded-full bg-accent py-2 pl-6 pr-2 text-[15px] font-medium text-white transition-colors hover:bg-[#963f21] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
          >
            <span>
              {data.totalReviews === 0
                ? "Write the first review"
                : "Write a review"}
            </span>
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 transition-transform duration-200 group-hover:translate-x-0.5">
              <ArrowRightIcon className="h-[18px] w-[18px]" />
            </span>
          </Link>
        </div>
      </article>
    </PageShell>
  );
}
