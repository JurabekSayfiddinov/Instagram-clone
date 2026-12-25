import { Suspense } from "react"
import ReelsFeed from "@/components/reels/ReelsFeed"

export const instant = false

export default function ReelsPage() {
  return <Suspense fallback={<p role="status">Загрузка Reels…</p>}><ReelsFeed /></Suspense>
}
