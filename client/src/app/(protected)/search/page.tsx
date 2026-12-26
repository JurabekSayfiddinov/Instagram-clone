import { Suspense } from "react"
import SearchUsers from "./SearchUsers"

export default function SearchPage() {
  return <Suspense fallback={<p role="status" className="p-6">Загрузка поиска…</p>}><SearchUsers /></Suspense>
}
