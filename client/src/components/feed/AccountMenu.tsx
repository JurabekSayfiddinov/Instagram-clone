"use client"

import { useId } from "react"
import Link from "next/link"
import { Languages, Menu, Moon, SquarePlus, Sun } from "lucide-react"
import LogoutButton from "@/components/LogoutButton"
import { usePreferences } from "@/context/PreferencesProvider"
import { languages, type Locale } from "@/lib/interface-messages"

export default function AccountMenu({ mobile = false }: { mobile?: boolean }) {
  const id = useId()
  const { preferences, saving, error, save, t } = usePreferences()

  return (
    <>
      <button type="button" popoverTarget={id} aria-label={t("more")} className={`grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg hover:bg-interaction ${mobile ? "" : "hidden md:grid"}`}>
        <Menu size={24} /><span data-rail-label>{t("more")}</span>
      </button>
      <div id={id} popover="auto" className="fixed inset-auto top-15 right-3 m-0 w-64 max-w-[calc(100vw-24px)] space-y-2 rounded-2xl border border-stroke bg-panel p-2 text-foreground shadow-xl md:top-auto md:right-auto md:bottom-6 md:left-[224px]">
        <Link href="/posts/new" className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm hover:bg-interaction"><SquarePlus size={19} />{t("newPost")}</Link>
        <fieldset disabled={saving} className="space-y-2 border-y border-stroke px-2 py-3">
          <legend className="sr-only">{t("theme")}</legend>
          <p aria-hidden="true" className="px-1 text-sm font-semibold">{t("theme")}</p>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface p-1">
            <button type="button" aria-pressed={preferences.theme === "light"} onClick={() => void save({ theme: "light" })} className="flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-1 text-sm hover:bg-interaction aria-pressed:bg-panel aria-pressed:font-semibold">
              <Sun size={17} />{t("light")}
            </button>
            <button type="button" aria-pressed={preferences.theme === "dark"} onClick={() => void save({ theme: "dark" })} className="flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-1 text-sm hover:bg-interaction aria-pressed:bg-panel aria-pressed:font-semibold">
              <Moon size={17} />{t("dark")}
            </button>
          </div>
          <label className="flex items-center gap-2 rounded-lg px-1 text-sm">
            <Languages size={19} /><span className="flex-1">{t("language")}</span>
            <select value={preferences.locale} onChange={(event) => void save({ locale: event.target.value as Locale })} className="min-h-9 rounded-lg bg-surface px-2 text-foreground">
              {Object.entries(languages).map(([locale, name]) => <option key={locale} value={locale} lang={locale}>{name}</option>)}
            </select>
          </label>
        </fieldset>
        {error && <p role="alert" className="px-3 text-sm text-rose-500">{t("saveError")}</p>}
        <LogoutButton variant="menu" />
      </div>
    </>
  )
}
