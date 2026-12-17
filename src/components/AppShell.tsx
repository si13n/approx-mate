import type { ReactNode } from "react"

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <main className="app-frame flex min-w-0 flex-1 flex-col gap-4 pt-4 pb-7 desktop:pt-5 desktop:pb-6">
      {children}
    </main>
  )
}
