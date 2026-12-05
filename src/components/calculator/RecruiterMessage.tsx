import type { Translation } from "../../i18n/translations"
import { Button } from "../ui/Button"

interface RecruiterMessageProps {
  message: string
  copied: boolean
  onCopy: () => void
  t: Translation
}

export function RecruiterMessage({
  message,
  copied,
  onCopy,
  t,
}: RecruiterMessageProps) {
  return (
    <section
      className="flex flex-col gap-2 rounded-[16px] bg-[#f2f1f4] p-4 tablet:flex-row tablet:items-start tablet:justify-between"
      aria-labelledby="recruiter-title"
    >
      <div className="min-w-0">
        <h3
          id="recruiter-title"
          className="mb-1 font-display text-sm font-medium text-text-primary"
        >
          {t.recruiterTitle}
        </h3>
        <p className="text-xs leading-[17px] text-text-secondary">{message}</p>
      </div>
      <Button variant="ghost" onClick={onCopy} className="w-fit min-w-11 shrink-0" aria-live="polite">
        <span className="underline decoration-dashed underline-offset-4">
          {copied ? t.copied : t.copyMessage}
        </span>
      </Button>
    </section>
  )
}
