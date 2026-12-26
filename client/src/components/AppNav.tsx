"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Camera, Heart, House, ImagePlay, Menu, Radio, Search, Settings, SquarePlay } from "lucide-react";
import { useAuth } from "@/context/AuthProvider";
import { api } from "@/lib/api";
import Avatar from "@/components/posts/Avatar";
import LogoutButton from "@/components/LogoutButton";
import CreatePostModal from "@/components/posts/CreatePostModal";

/** Paper-plane "Direct" icon. */
export function DirectIcon({ size = 26, filled = false }: { size?: number; filled?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={filled ? 0 : 2} strokeLinejoin="round" aria-hidden>
      {filled ? (
        <path d="M22.5 3.2a1 1 0 0 0-1.1-1.1L2.4 7.6a1 1 0 0 0-.1 1.9l7.4 3.1 3.1 7.4a1 1 0 0 0 1.9-.1L22.5 3.2Zm-9 9.6-2.2-1.2 6.4-6.4-4.2 7.6Z" />
      ) : (
        <><path d="M22 3 9.2 10.3" /><path d="M22 3 15 21l-3.8-8.6L2 9.3 22 3Z" /></>
      )}
    </svg>
  );
}

function PanelIcon({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <path d="M8 16v-3M12 16V8M16 16v-5" />
    </svg>
  );
}

const SEEN_KEY = (userId: string) => `notifications-seen:${userId}`;
const SEEN_EVENT = "notifications-seen";

/** Call when the user opens the notifications page. */
export function markNotificationsSeen(userId: string) {
  try { localStorage.setItem(SEEN_KEY(userId), new Date().toISOString()); } catch {}
  window.dispatchEvent(new Event(SEEN_EVENT));
}

/** Number of likes / comments / follows since the user last opened notifications. */
export function useNewNotifications(userId: string | undefined) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    const load = () => {
      let since = "1970-01-01T00:00:00.000Z";
      try { since = localStorage.getItem(SEEN_KEY(userId)) ?? since; } catch {}
      api.get<{ data: { count: number } }>("/notifications/count", { params: { since } })
        .then(({ data }) => { if (alive) setCount(data.data.count); })
        .catch(() => {});
    };
    const first = setTimeout(load, 0);
    const id = setInterval(load, 30000);
    window.addEventListener(SEEN_EVENT, load);
    return () => { alive = false; clearTimeout(first); clearInterval(id); window.removeEventListener(SEEN_EVENT, load); };
  }, [userId]);
  return count;
}

/** Heart with a red dot, for the mobile feed header. */
export function NotificationsLink({ size = 26 }: { size?: number }) {
  const { user } = useAuth();
  const count = useNewNotifications(user?.id);
  return (
    <Link href="/notifications" aria-label="Уведомления" className="relative grid size-10 place-items-center">
      <Heart size={size} />
      {count > 0 && <span className="absolute top-1.5 right-1.5 size-2.5 rounded-full bg-[#ff3040] ring-2 ring-[#0c1014]" />}
    </Link>
  );
}

/** Pages where Instagram collapses the sidebar to icons only. */
const COMPACT = ["/direct", "/search"];

export function isCompactPath(pathname: string) {
  return COMPACT.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Desktop sidebar (md+) and mobile floating tab bar, shared by every signed-in page. */
export default function AppNav() {
  const { user } = useAuth();
  const pathname = usePathname();
  const [toast, setToast] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const router = useRouter();
  const [unread, setUnread] = useState(0);
  const userId = user?.id;
  const newNotifications = useNewNotifications(userId);

  // Unread Direct conversations: refresh every 5s and on every page change
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    const load = () =>
      api.get<{ data: { count: number } }>("/chat/unread-count")
        .then(({ data }) => { if (alive) setUnread(data.data.count); })
        .catch(() => {});
    const first = setTimeout(load, 0);
    const id = setInterval(load, 5000);
    return () => { alive = false; clearTimeout(first); clearInterval(id); };
  }, [userId, pathname]);

  useEffect(() => {
    const base = document.title.replace(/^\(\d+\) /, "");
    document.title = unread ? `(${unread}) ${base}` : base;
  }, [unread, pathname]);
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!moreOpen) return;
    const close = (e: MouseEvent) => { if (!moreRef.current?.contains(e.target as Node)) setMoreOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [moreOpen]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 1600);
    return () => clearTimeout(id);
  }, [toast]);

  if (!user) return null;

  const compact = isCompactPath(pathname);
  const profileHref = `/${encodeURIComponent(user.username)}`;
  const is = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));
  const soon = (label: string) => () => setToast(`${label} — скоро`);
  const hideTabBar = /^\/direct\/.+/.test(pathname);

  const label = labelClass(compact);
  const row = rowClass(compact);

  return (
    <>
      {/* Desktop / tablet sidebar */}
      <nav
        aria-label="Основная навигация"
        className={`fixed inset-y-0 left-0 z-30 hidden w-[73px] flex-col gap-1 overflow-y-auto border-r border-[#262626] bg-[#0c1014] px-3 pt-8 pb-5 text-[#f5f5f5] [scrollbar-width:none] md:flex ${compact ? "" : "xl:w-[245px]"}`}
      >
        <Link href="/" aria-label="Moments" className={`${row} mb-5`}>
          <Camera size={28} strokeWidth={1.9} />
          <span className={`${label} font-semibold`}>Moments</span>
        </Link>

        <NavItem compact={compact} href="/" text="Главная" active={is("/")}><House size={26} className={is("/") ? "fill-current" : ""} /></NavItem>
        <NavItem compact={compact} onClick={soon("Reels")} text="Reels"><SquarePlay size={26} /></NavItem>
        <NavItem compact={compact} href="/direct" text="Сообщения" active={is("/direct")}><Badge count={unread}><DirectIcon filled={is("/direct")} /></Badge></NavItem>
        <NavItem compact={compact} href="/search" text="Поисковый запрос" active={is("/search")}><Search size={26} strokeWidth={is("/search") ? 2.6 : 2} /></NavItem>
        <NavItem compact={compact} href="/notifications" text="Уведомления" active={is("/notifications")}>
          <span className="relative inline-grid place-items-center">
            <Heart size={26} className={is("/notifications") ? "fill-current" : ""} />
            {newNotifications > 0 && !is("/notifications") && <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-[#ff3040] ring-2 ring-[#0c1014]" />}
          </span>
        </NavItem>
        <NavItem compact={compact} onClick={soon("Панель")} text="Панель"><PanelIcon /></NavItem>
        <NavItem compact={compact} href={profileHref} text="Профиль" active={pathname === profileHref}>
          <span className={`size-[26px] shrink-0 overflow-hidden rounded-full [&>*]:size-[26px] [&>*]:text-[11px] ${pathname === profileHref ? "ring-2 ring-white" : ""}`}><Avatar author={user} /></span>
        </NavItem>

        <p className={`${compact ? "hidden" : "hidden xl:block"} px-3 pt-5 pb-2 text-[15px] text-[#a8a8a8]`}>Создать новое</p>
        <span className={`mx-3 my-3 h-px bg-[#262626] ${compact ? "" : "xl:hidden"}`} />
        <NavItem compact={compact} onClick={() => setCreateOpen(true)} text="Публикация" active={createOpen}><ImagePlay size={26} /></NavItem>
        <NavItem compact={compact} onClick={soon("Live")} text="Live"><Radio size={26} /></NavItem>

        <div ref={moreRef} className="relative mt-auto">
          {moreOpen && (
            <div className="absolute bottom-full left-0 mb-2 w-[266px] rounded-2xl bg-[#262626] p-2 shadow-2xl">
              <Link href="/settings/profile" onClick={() => setMoreOpen(false)} className="flex h-12 items-center gap-3 rounded-lg px-4 hover:bg-[#363636]">
                <Settings size={20} /> Настройки
              </Link>
              <div className="mx-2 my-1 h-px bg-[#363636]" />
              <div className="px-2 py-1"><LogoutButton /></div>
            </div>
          )}
          <NavItem compact={compact} onClick={() => setMoreOpen((o) => !o)} text="Ещё" active={moreOpen}><Menu size={26} /></NavItem>
        </div>
      </nav>

      {/* Mobile floating tab bar */}
      {!hideTabBar && (
        <nav aria-label="Навигация" className="fixed inset-x-4 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex h-[64px] items-center justify-around rounded-full border border-[#25292e] bg-[#15191e]/95 px-2 text-[#f5f5f5] shadow-2xl backdrop-blur md:hidden">
          <TabLink href="/" label="Главная" active={is("/")}><House size={27} className={is("/") ? "fill-current" : ""} /></TabLink>
          <TabLink href="/posts/new" label="Публикация" active={is("/posts/new")}><ImagePlay size={27} /></TabLink>
          <TabLink href="/direct" label="Сообщения" active={is("/direct")}><Badge count={unread}><DirectIcon size={28} filled={is("/direct")} /></Badge></TabLink>
          <TabLink href="/search" label="Поиск" active={is("/search")}><Search size={27} /></TabLink>
          <TabLink href={profileHref} label="Профиль" active={pathname === profileHref}>
            <span className={`size-8 overflow-hidden rounded-full [&>*]:size-8 [&>*]:text-xs ${pathname === profileHref ? "ring-2 ring-white" : ""}`}><Avatar author={user} /></span>
          </TabLink>
        </nav>
      )}

      {createOpen && (
        <CreatePostModal
          onClose={() => setCreateOpen(false)}
          onCreated={(post) => { setCreateOpen(false); router.push(`/posts/${post.id}`); }}
        />
      )}

      {toast && (
        <div role="status" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center md:bottom-8">
          <span className="rounded-full bg-[#f5f5f5] px-4 py-2 text-sm font-semibold text-black shadow-lg">{toast}</span>
        </div>
      )}
    </>
  );
}

const labelClass = (compact: boolean) => `${compact ? "hidden" : "hidden xl:inline"} truncate text-[16px]`;
const rowClass = (compact: boolean) =>
  `flex h-12 w-full items-center gap-4 rounded-xl px-3 text-left transition-colors hover:bg-[#1a1e23] ${compact ? "justify-center xl:w-12 xl:justify-center" : "justify-center xl:justify-start"}`;

type ItemProps = { href?: string; onClick?: () => void; text: string; active?: boolean; compact: boolean; children: ReactNode };

function NavItem({ href, onClick, text, active, compact, children }: ItemProps) {
  const cls = `${rowClass(compact)} ${active ? "bg-[#25292e] font-bold" : ""}`;
  const body = <>{children}<span className={labelClass(compact)}>{text}</span></>;
  return href ? (
    <Link href={href} aria-label={text} aria-current={active ? "page" : undefined} title={text} className={cls}>{body}</Link>
  ) : (
    <button type="button" onClick={onClick} aria-label={text} title={text} className={cls}>{body}</button>
  );
}

/** Red counter on top of an icon, like Instagram. */
function Badge({ count, children }: { count: number; children: ReactNode }) {
  return (
    <span className="relative inline-grid place-items-center">
      {children}
      {count > 0 && (
        <span className="absolute -top-2 -right-2.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#ff3040] px-1 text-[11px] leading-none font-bold text-white ring-2 ring-[#0c1014]">
          {count > 9 ? "9+" : count}
        </span>
      )}
    </span>
  );
}

function TabLink({ href, label, active, children }: { href: string; label: string; active: boolean; children: ReactNode }) {
  return (
    <Link href={href} aria-label={label} aria-current={active ? "page" : undefined} className={`grid h-[52px] place-items-center rounded-full transition-colors ${active ? "w-[92px] bg-[#2b3036]" : "w-12"}`}>
      {children}
    </Link>
  );
}
