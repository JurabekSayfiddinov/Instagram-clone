import { Suspense } from "react"
import CameraComposer from "@/components/create/CameraComposer"

export const instant = false

export default function CreatePage() {
  return <Suspense fallback={<p role="status" className="bg-black p-5 text-white">Загрузка камеры…</p>}><CameraComposer /></Suspense>
}
