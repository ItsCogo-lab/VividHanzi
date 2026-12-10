/** A speaker; `slow` adds a small turtle-free "slow" mark: two short arcs instead of three. */
export function SpeakerIcon({ slow = false }: { slow?: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 9v6h4l5 4V5L8 9H4z" />
      <path d="M16 9.5a3.5 3.5 0 0 1 0 5" />
      {!slow && <path d="M18.5 7a7 7 0 0 1 0 10" />}
    </svg>
  )
}
