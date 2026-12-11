import { AnimatePresence, m } from 'framer-motion'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { addDays, dayOfMonth, formatFullDate, formatMonth, formatWeekday, todayKey, weekDays } from '../../lib/dates'
import { settle, snap } from '../../lib/motion'
import { REGION_TINTS, type BodyRegion } from '../../data/muscleGroups'
import { useT } from '../../i18n'
import type { DateKey } from '../../types/models'

interface WeekStripProps {
  selected: DateKey
  onSelect: (date: DateKey) => void
  /** Dates in the visible week that have a workout, with the body region trained most that day. */
  trainedRegions: ReadonlyMap<DateKey, BodyRegion>
}

const SWIPE_THRESHOLD = 60

/** Seven-day picker. Swipe horizontally (or use the chevrons) to move between weeks. */
export function WeekStrip({ selected, onSelect, trainedRegions }: WeekStripProps) {
  const [direction, setDirection] = useState<1 | -1>(1)
  const t = useT()
  const today = todayKey()
  const days = weekDays(selected)
  const isCurrentWeek = days.includes(today)

  const shiftWeek = (delta: 1 | -1) => {
    if (delta === 1 && isCurrentWeek) return
    setDirection(delta)
    const target = addDays(selected, delta * 7)
    onSelect(target > today ? today : target)
  }

  return (
    <section className="border-y border-line py-3" aria-label={t.tracker.pickWeek}>
      <div className="mb-1 flex items-center justify-between px-1.5">
        <span className="text-[15px] font-semibold capitalize tracking-tight">{formatMonth(selected)}</span>
        <div className="flex gap-1">
          <ChevronButton label={t.tracker.previousWeek} onClick={() => shiftWeek(-1)}>
            <ChevronLeft className="size-4.5" strokeWidth={2.5} />
          </ChevronButton>
          <ChevronButton label={t.tracker.nextWeek} onClick={() => shiftWeek(1)} disabled={isCurrentWeek}>
            <ChevronRight className="size-4.5" strokeWidth={2.5} />
          </ChevronButton>
        </div>
      </div>

      <m.div
        className="relative touch-pan-y overflow-hidden"
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.18}
        dragDirectionLock
        onDragEnd={(_, info) => {
          if (info.offset.x < -SWIPE_THRESHOLD) shiftWeek(1)
          else if (info.offset.x > SWIPE_THRESHOLD) shiftWeek(-1)
        }}
      >
        <AnimatePresence mode="popLayout" initial={false} custom={direction}>
          <m.div
            key={days[0]}
            custom={direction}
            variants={{
              enter: (dir: number) => ({ x: dir * 60, opacity: 0 }),
              center: { x: 0, opacity: 1 },
              exit: (dir: number) => ({ x: dir * -60, opacity: 0 }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={settle}
            className="grid grid-cols-7 gap-1"
          >
            {days.map((day) => {
              const isSelected = day === selected
              const isToday = day === today
              const isFuture = day > today
              const region = trainedRegions.get(day)
              const hasWorkout = region !== undefined
              return (
                <button
                  key={day}
                  type="button"
                  disabled={isFuture}
                  onClick={() => onSelect(day)}
                  className={`relative flex flex-col items-center gap-1 rounded-xl pb-2.5 pt-2 transition-[opacity,color] focus-visible:outline-offset-[-3px] disabled:opacity-30 ${
                    isSelected ? 'text-bg' : 'hover:bg-sunken'
                  }`}
                  aria-pressed={isSelected}
                  aria-label={t.tracker.dayLabel(formatFullDate(day), isToday, hasWorkout)}
                >
                  {isSelected && (
                    <m.span layoutId="week-selected" className="absolute inset-0 rounded-xl bg-fg" transition={snap} />
                  )}
                  <span
                    className={`relative text-[12px] ${isSelected ? 'font-medium text-bg/70' : isToday ? 'font-semibold text-fg' : 'font-medium text-muted'}`}
                  >
                    {isToday ? t.common.today : formatWeekday(day)}
                  </span>
                  <span className="numeral relative text-[25px] leading-none">{dayOfMonth(day)}</span>
                  {/* Training days: a bar in the plate color of the region trained most that day
                      (2026-12-11; plate yellow for every day before), so a week shows its split —
                      push Monday, legs Wednesday — before a day is opened. */}
                  <span className={`relative h-1 w-6 rounded-full ${region ? REGION_TINTS[region] : 'bg-transparent'}`} />
                </button>
              )
            })}
          </m.div>
        </AnimatePresence>
      </m.div>
    </section>
  )
}

function ChevronButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="grid size-9 place-items-center rounded-xl text-muted transition hover:bg-sunken hover:text-fg active:scale-90 disabled:opacity-30 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  )
}
