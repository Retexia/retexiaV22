import { useId } from "react";

export type Mood = "hi" | "think" | "draw" | "check" | "happy" | "oops";

/** Lami: a glossy chat bubble with eyes, in Retexia blue. Pure drawing, so it is sharp at every size. */
export function Face({ mood = "hi", size = 48 }: { mood?: Mood; size?: number }) {
  const id = `f${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg className="l-face" data-mood={mood} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0.15" y1="0" x2="0.85" y2="1"><stop offset="0" stopColor="#3d8bff" /><stop offset="0.5" stopColor="#0f5ce6" /><stop offset="1" stopColor="#4a3be0" /></linearGradient>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.55" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
      </defs>
      <g className="body">
        <path d="M34 6h32c17 0 28 11 28 28v26c0 17-11 28-28 28H40L14 98c-3 1-5-1-5-4l2-16C8 73 6 67 6 60V34C6 17 17 6 34 6Z" fill={`url(#${id})`} />
        <path d="M34 10h32c12 0 21 7 23.5 17C80 22 66 20 50 20s-30 2-39.5 7C13 17 22 10 34 10Z" fill={`url(#${id}g)`} />
        {mood === "happy" ? (
          <g fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round">
            <path d="M25 46c3-9 13-9 16 0" />
            <path d="M59 46c3-9 13-9 16 0" />
          </g>
        ) : (
          <g className="look">
            <g className="eyes">
              <ellipse cx="34" cy="43" rx="8" ry={mood === "oops" ? 7 : 11} fill="#fff" />
              <ellipse cx="66" cy="43" rx="8" ry={mood === "oops" ? 7 : 11} fill="#fff" />
            </g>
          </g>
        )}
        {mood === "oops" ? (
          <path d="M40 70c6-6 14-6 20 0" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
        ) : mood === "happy" ? (
          <path d="M36 60h28c0 9-6 15-14 15s-14-6-14-15Z" fill="#fff" />
        ) : mood === "hi" ? (
          <path d="M38 64c6 7 18 7 24 0" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
        ) : (
          <path d="M44 68h12" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
        )}
      </g>
    </svg>
  );
}

/** Lami talking: the face and a white bubble with the page's title. */
export function Say({ title, children, mood = "hi", size = 52 }: { title: string; children?: React.ReactNode; mood?: Mood; size?: number }) {
  return (
    <div className="l-talk">
      <Face mood={mood} size={size} />
      <div className="l-bubble">
        <h1>{title}</h1>
        {typeof children === "string" ? <p>{children}</p> : children}
      </div>
    </div>
  );
}
