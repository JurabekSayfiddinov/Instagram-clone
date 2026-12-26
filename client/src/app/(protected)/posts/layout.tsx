import type { ReactNode } from "react";

export default function PostsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-[#0c1014] text-white">
      <main className="p-4 sm:py-8">{children}</main>
    </div>
  );
}
