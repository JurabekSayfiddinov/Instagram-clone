"use client"

import Link from "next/link"
import { Radio } from "lucide-react"
import Avatar from "@/components/posts/Avatar"
import { usePreferences } from "@/context/PreferencesProvider"
import { useLiveBroadcasts } from "./useLiveBroadcasts"

export default function LiveFeedStrip({ userId }: { userId: string }) {
  const { t } = usePreferences()
  const { items } = useLiveBroadcasts(userId)
  if (!items?.length) return null

  return (
    <section aria-label={t("onAir")} className="mx-auto mb-4 max-w-[608px] px-4">
      <ul className="flex gap-2 overflow-x-auto py-1">
        {items.map(({ id, host }) => (
          <li key={id}>
            <Link href={`/live?watch=${encodeURIComponent(id)}`} className="flex min-w-max items-center gap-2.5 rounded-full border border-stroke bg-panel px-2 py-1.5 pr-4 hover:bg-surface">
              <span className="rounded-full border-2 border-rose-500 p-0.5"><Avatar author={host} /></span>
              <span>
                <span className="block text-sm font-semibold">{host.username}</span>
                <span className="flex items-center gap-1 text-xs text-rose-500"><Radio size={13} />{t("onAir")}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
