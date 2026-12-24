import { Suspense } from "react"
import Link from "next/link"
import SearchUsers from "./SearchUsers"

export default function SearchPage() {
  return (
    <div className="min-h-dvh bg-[#11131b] text-white md:grid md:grid-cols-[12rem_minmax(0,1fr)]">
      <nav className="hidden border-r border-slate-800 px-6 py-8 md:block" aria-label="Main navigation">
        <Link href="/" className="text-xl font-bold">Moments</Link>
        <Link href="/" className="mt-9 block text-sm text-slate-300 hover:text-white">Home</Link>
        <Link href="/search" aria-current="page" className="mt-3 block rounded-xl bg-violet-500/15 px-3 py-2 text-sm font-semibold text-violet-200">Search</Link>
      </nav>
      <main className="mx-auto w-full max-w-xl px-4 py-5 sm:px-6 md:py-10">
        <Link href="/" className="mb-5 inline-block text-sm text-violet-200 md:hidden">← Home</Link>
        <h1 className="mb-5 text-2xl font-bold">Search</h1>
        <Suspense fallback={<p role="status" className="text-sm text-slate-300">Loading search…</p>}>
          <SearchUsers />
        </Suspense>
      </main>
    </div>
  )
}
