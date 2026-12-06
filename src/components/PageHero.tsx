import type { ReactNode } from "react"

export function PageHero({
  id, title, shortTitle, intro, icon, tone = "blue", children,
}: {
  id?: string
  title: string
  shortTitle?: string
  intro?: string
  icon: string
  tone?: "blue" | "purple"
  children?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 tablet:flex-nowrap">
      <div className="flex min-w-0 items-start gap-3 desktop:gap-4">
        <span className={`grid size-11 shrink-0 place-items-center rounded-xl desktop:size-14 desktop:rounded-2xl ${tone === "blue" ? "bg-contract-uop" : "bg-contract-b2b"}`}>
          <img src={icon} width="24" height="24" alt="" />
        </span>
        <div className="min-w-0">
          <h1 id={id} className="font-hero text-[32px] font-semibold leading-[1.12] tracking-[-0.035em] text-text-primary desktop:text-[48px]">
            {shortTitle ? <><span className="desktop:hidden">{shortTitle}</span><span className="hidden desktop:inline">{title}</span></> : title}
          </h1>
          {intro && <p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-text-secondary desktop:text-base">{intro}</p>}
        </div>
      </div>
      {children}
    </div>
  )
}
