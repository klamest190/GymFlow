import { AnimatePresence, m } from 'framer-motion'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type HTMLAttributes, type Ref } from 'react'
import { useT } from '../../i18n'

interface ScrollRowProps extends HTMLAttributes<HTMLDivElement> {
  /** The scrolling element itself, e.g. to scroll a chosen chip into view. */
  ref?: Ref<HTMLDivElement>
  /** Classes of the outer box; set `--row-inset` here to the surrounding card's padding. */
  className?: string
}

/** Below this many pixels of hidden content a side counts as fully shown (subpixel widths). */
const EDGE = 2
/** The fade at a side with hidden content: it shows that the row goes on. */
const FADE = '2.5rem'

/**
 * A `scroll-row` of chips that also works without a touch screen. Its scrollbar is hidden, so a
 * side with hidden chips fades out, and with a mouse arrows appear there that page the row; the
 * mouse wheel scrolls the row sideways too, until it reaches its end and the page takes over.
 */
export function ScrollRow({ ref, className = '', children, style, ...rowProps }: ScrollRowProps) {
  const t = useT()
  const rowRef = useRef<HTMLDivElement | null>(null)
  const [hidden, setHidden] = useState({ back: false, forward: false })

  const setRow = useCallback(
    (node: HTMLDivElement | null) => {
      rowRef.current = node
      if (typeof ref === 'function') return ref(node)
      if (ref) ref.current = node
    },
    [ref],
  )

  useEffect(() => {
    const row = rowRef.current
    if (!row) return
    const measure = () => {
      const back = row.scrollLeft > EDGE
      const forward = row.scrollWidth - row.clientWidth - row.scrollLeft > EDGE
      setHidden((shown) => (shown.back === back && shown.forward === forward ? shown : { back, forward }))
    }
    // The row's own size and every chip's: labels change with the language and the web font.
    const resize = new ResizeObserver(measure)
    const observeChips = () => {
      resize.disconnect()
      resize.observe(row)
      for (const chip of row.children) resize.observe(chip)
    }
    const mutation = new MutationObserver(() => {
      observeChips()
      measure()
    })
    observeChips()
    mutation.observe(row, { childList: true })
    measure()

    // A vertical wheel scrolls the row while it can still move that way; a trackpad's sideways
    // swipe (deltaX) and pinch zoom (ctrlKey) stay with the browser.
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return
      const max = row.scrollWidth - row.clientWidth
      if (max <= EDGE) return
      const towards = event.deltaY > 0 ? max - row.scrollLeft : row.scrollLeft
      if (towards <= EDGE) return
      event.preventDefault()
      // Lines (Firefox) count as about 40 px; the row moves at once, not smoothly, under the wheel.
      const step = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * 40 : event.deltaY
      row.scrollBy({ left: step, behavior: 'instant' })
    }

    row.addEventListener('scroll', measure, { passive: true })
    row.addEventListener('wheel', wheel, { passive: false })
    return () => {
      resize.disconnect()
      mutation.disconnect()
      row.removeEventListener('scroll', measure)
      row.removeEventListener('wheel', wheel)
    }
  }, [])

  const page = (direction: 1 | -1) => {
    const row = rowRef.current
    if (row) row.scrollBy({ left: direction * row.clientWidth * 0.75, behavior: 'smooth' })
  }

  const mask = `linear-gradient(to right, transparent, #000 ${hidden.back ? FADE : '0px'}, #000 calc(100% - ${
    hidden.forward ? FADE : '0px'
  }), transparent)`

  return (
    <div className={`relative ${className}`}>
      <div
        ref={setRow}
        {...rowProps}
        className="no-scrollbar scroll-row scroll-smooth"
        style={{ ...style, maskImage: mask, WebkitMaskImage: mask }}
      >
        {children}
      </div>
      <AnimatePresence initial={false}>
        {hidden.back && <Arrow key="back" side="back" label={t.common.scrollBack} onClick={() => page(-1)} />}
        {hidden.forward && <Arrow key="forward" side="forward" label={t.common.scrollForward} onClick={() => page(1)} />}
      </AnimatePresence>
    </div>
  )
}

interface ArrowProps {
  side: 'back' | 'forward'
  label: string
  onClick: () => void
}

/** Only for a mouse: touch swipes the row, and the keyboard reaches every chip with Tab. */
function Arrow({ side, label, onClick }: ArrowProps) {
  const Icon = side === 'back' ? ChevronLeft : ChevronRight
  return (
    <m.button
      type="button"
      tabIndex={-1}
      aria-label={label}
      onClick={onClick}
      initial={{ opacity: 0, scale: 0.7 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.7 }}
      transition={{ duration: 0.15 }}
      whileTap={{ scale: 0.88 }}
      // At the card's edge, over the faded chips.
      style={side === 'back' ? { left: 'calc(var(--row-inset, 0px) * -1 + 0.25rem)' } : { right: 'calc(var(--row-inset, 0px) * -1 + 0.25rem)' }}
      className="absolute top-1/2 z-10 -mt-3.5 hidden size-7 place-items-center rounded-full bg-surface-solid text-fg shadow-md ring-1 ring-fg/10 transition-colors hover:bg-fg hover:text-bg pointer-fine:grid"
    >
      <Icon className="size-4" strokeWidth={2.5} />
    </m.button>
  )
}
