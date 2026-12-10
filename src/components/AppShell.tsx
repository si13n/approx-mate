import type { ReactNode } from "react"

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full min-w-0 max-w-[1296px] flex-1 flex-col gap-4 px-4 pt-4 pb-7 min-[360px]:px-6 desktop:pt-5 desktop:pb-6">
      {children}
    </main>
  )
}
