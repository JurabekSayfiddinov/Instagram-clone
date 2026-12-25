import { Suspense } from "react"
import Link from "next/link"
import { ArrowLeft, Home, Search } from "lucide-react"
import SearchUsers from "./SearchUsers"
import styles from "./search.module.css"

export default function SearchPage() {
  return (
    <div className={styles.shell}>
      <nav className={styles.rail} aria-label="Main navigation">
        <Link href="/" aria-label="Instagram">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="2.5" y="2.5" width="19" height="19" rx="5" stroke="currentColor" strokeWidth="2" />
            <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2" />
            <circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" />
          </svg>
        </Link>
        <Link href="/" aria-label="Home"><Home size={24} /></Link>
        <Link href="/search" aria-current="page" aria-label="Search"><Search size={24} /></Link>
      </nav>
      <main className={styles.panel}>
        <h1 className={styles.heading}>Search</h1>
        <Suspense fallback={<p role="status" className={styles.status}>Loading…</p>}>
          <SearchUsers backIcon={<ArrowLeft size={24} aria-hidden="true" />} />
        </Suspense>
      </main>
    </div>
  )
}
