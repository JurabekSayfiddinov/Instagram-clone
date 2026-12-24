import Link from "next/link";
import type { ReactNode } from "react";

export default function PostsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#11131b] text-white">
      <header className="border-b border-slate-700">
        <nav className="mx-auto flex max-w-xl items-center justify-between p-4">
          <Link href="/" className="text-xl font-bold">
            Moments
          </Link>
          <Link
            href="/posts/new"
            className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold transition hover:bg-violet-500"
          >
            New post
          </Link>
        </nav>
      </header>
      <main className="p-4 sm:py-8">{children}</main>
    </div>
  );
}
