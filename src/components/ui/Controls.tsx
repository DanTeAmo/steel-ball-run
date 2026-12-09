import { useId, type ReactNode } from 'react'

/**
 * Keeps lowercase Greek letters lowercase inside uppercase labels: ω, φ and θ are different
 * symbols from Ω, Φ and Θ, so `text-transform: uppercase` must not touch them.
 */
export function Greek({ children: text }: { children: string }): ReactNode {
  const parts = text.split(/([α-ω])/u)
  if (parts.length === 1) return text
  // One wrapper, so a flex parent (buttons) sees a single item and the name stays "Golden (φ)".
  return (
    <span>
      {parts.map((p, i) =>
        i % 2 ? (
          <span key={i} className="normal-case">
            {p}
          </span>
        ) : (
          p
        ),
      )}
    </span>
  )
}

interface SliderProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (v: number) => void
  format?: (v: number) => string
  disabled?: boolean
}

export function Slider({ label, value, min, max, step, onChange, format, disabled }: SliderProps) {
  const id = useId()
  const shown = format ? format(value) : String(value)
  return (
    <div className={disabled ? 'opacity-40' : undefined}>
      <label htmlFor={id} className="flex items-baseline justify-between gap-3">
        <span className="label">
          <Greek>{label}</Greek>
        </span>
        <output htmlFor={id} className="catalog tabular-nums">
          {shown}
        </output>
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-valuetext={shown}
        className="mt-1 w-full pointer-coarse:h-11"
      />
    </div>
  )
}

export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 py-1 text-[0.95rem] pointer-coarse:min-h-11">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 accent-blood"
      />
      {label}
    </label>
  )
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <fieldset>
      <legend className="label">
        <Greek>{label}</Greek>
      </legend>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            className="btn !min-h-9 !px-3 !py-1 !text-sm pointer-coarse:!min-h-11 pointer-coarse:min-w-11 justify-center"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
          >
            <Greek>{o.label}</Greek>
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export function ControlGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 border-[3px] border-lime/70 p-4">
      <h3 className="poster -mt-7 inline-block bg-ink px-2 text-xl text-lime">{title}</h3>
      {children}
    </section>
  )
}

/** A read-out row used in the instrument panels. */
export function Reading({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1">
      <dt className="label">
        <Greek>{label}</Greek>
      </dt>
      <dd className="catalog text-right tabular-nums">{value}</dd>
    </div>
  )
}
