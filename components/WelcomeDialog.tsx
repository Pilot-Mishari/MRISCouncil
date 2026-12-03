"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

const COOKIE = "mris_welcomed";

const FEATURES = [
  {
    href: "/volunteer",
    label: "Volunteering",
    body: "Browse open opportunities and apply with your school ID, check your verified hours, and climb the leaderboard.",
  },
  {
    href: "/activities",
    label: "Activities",
    body: "Every fixture, result and event on the council calendar.",
  },
  {
    href: "/clubs",
    label: "Clubs",
    body: "See each club on campus and what they're working on right now.",
  },
  {
    href: "/news",
    label: "News",
    body: "The latest issue of the council newsletter, straight from the team.",
  },
  {
    href: "/media",
    label: "Media",
    body: "Photo of the week and the highlights we've been collecting.",
  },
  {
    href: "/team",
    label: "Team",
    body: "Meet the students you elected to represent you.",
  },
];

export default function WelcomeDialog() {
  const [open, setOpen] = useState(false);

  // Runs after hydration, so the cookie check stays out of the server render.
  useEffect(() => {
    const hasVisited = document.cookie.split("; ").some((c) => c.startsWith(`${COOKIE}=`));
    if (hasVisited) return;
    const frame = requestAnimationFrame(() => setOpen(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const close = () => {
    document.cookie = `${COOKIE}=1; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`;
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 px-4 py-8 backdrop-blur-sm"
      onClick={close}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-title"
        className="card relative max-h-[90vh] w-full max-w-lg overflow-y-auto bg-white p-7 dark:bg-[#0a0f1e] sm:p-9"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={close}
          aria-label="Close welcome"
          className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-lg text-lg leading-none text-blue-700/60 transition hover:bg-blue-50 hover:text-blue-900 dark:text-blue-300/60 dark:hover:bg-blue-900/30 dark:hover:text-blue-100"
        >
          ×
        </button>

        <p className="text-[.65rem] font-bold uppercase tracking-[.24em] text-blue-600">First time here?</p>
        <h2
          id="welcome-title"
          className="mt-2 text-2xl font-black uppercase leading-tight text-blue-900 dark:text-blue-100"
        >
          Welcome to MRIS Council
        </h2>
        <p className="mt-3 text-sm text-blue-700 dark:text-blue-300">
          Everything the student council does lives on this site. Here&apos;s what you can do with it:
        </p>

        <ul className="mt-5 space-y-3">
          {FEATURES.map((f) => (
            <li key={f.href}>
              <Link
                href={f.href}
                onClick={close}
                className="block rounded-xl border border-blue-100 px-3.5 py-2.5 transition hover:border-blue-300 hover:bg-blue-50/60 dark:border-blue-900 dark:hover:border-blue-700 dark:hover:bg-blue-900/20"
              >
                <span className="text-sm font-black text-blue-900 dark:text-blue-100">{f.label}</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-blue-700/70 dark:text-blue-300/70">
                  {f.body}
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <p className="mt-5 text-[.7rem] text-blue-700/60 dark:text-blue-300/60">
          Council and staff can sign in from the lock icon in the top right.
        </p>

        <button
          type="button"
          onClick={close}
          className="mt-5 w-full rounded-xl bg-blue-900 py-3 text-sm font-bold uppercase tracking-wider text-white transition-colors hover:bg-blue-800"
        >
          Start exploring
        </button>
      </div>
    </div>
  );
}
