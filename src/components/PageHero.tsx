import type { ReactNode } from "react"

export function PageHero({ id, title, shortTitle, icon, tone = "blue" }: {
  id?: string
  title: string
  shortTitle?: string
  icon: string
  tone?: "blue" | "purple"
}) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <span className={`grid size-11 shrink-0 place-items-center rounded-xl desktop:size-14 desktop:rounded-2xl ${tone === "blue" ? "bg-contract-uop" : "bg-contract-b2b"}`}>
        <img src={icon} width="24" height="24" alt="" />
      </span>
      <h1 id={id} className="min-w-0 wrap-break-word pt-1 font-hero text-[32px] font-semibold leading-[1.12] tracking-[-0.035em] text-text-primary desktop:pt-px desktop:text-[48px]">
        {shortTitle ? <><span className="desktop:hidden">{shortTitle}</span><span className="hidden desktop:inline">{title}</span></> : title}
      </h1>
    </div>
  )
}

export function PageIntro({ children }: { children: ReactNode }) {
  return <p className="max-w-[65ch] text-sm leading-relaxed text-text-secondary desktop:text-base">{children}</p>
}
