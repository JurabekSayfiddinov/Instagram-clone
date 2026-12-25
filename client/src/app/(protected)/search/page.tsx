import { Suspense } from "react"
import { ArrowLeft } from "lucide-react"
import Feed from "@/components/feed/Feed"
import SearchUsers from "./SearchUsers"
import styles from "./search.module.css"

export default function SearchPage() {
  return (
    <div className={styles.shell}>
      <div className={styles.feedPreview}>
        <Feed searchPreview />
      </div>
      <main className={styles.panel}>
        <h1 className={styles.heading}>Search</h1>
        <Suspense fallback={<p role="status" className={styles.status}>Loading…</p>}>
          <SearchUsers backIcon={<ArrowLeft size={24} aria-hidden="true" />} />
        </Suspense>
      </main>
    </div>
  )
}
