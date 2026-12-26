import Link from "next/link";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import Feed from "@/components/feed/Feed";

export const instant = false;

export default function PostsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-dvh bg-background text-foreground">
      <div inert className="fixed inset-0 hidden overflow-hidden md:block"><Feed view="background" /></div>
      <Link href="/" aria-hidden="true" tabIndex={-1} className="fixed inset-0 z-10 hidden bg-black/70 md:block" />
      <Link href="/" aria-label="Закрыть публикацию" className="fixed top-3 right-4 z-30 hidden size-11 place-items-center rounded-full hover:bg-white/10 md:grid"><X size={26} /></Link>
      <main className="relative z-20 mx-auto md:pointer-events-none md:grid md:min-h-dvh md:place-items-center md:px-14 md:py-12 md:[&>*]:pointer-events-auto">{children}</main>
    </div>
  );
}
