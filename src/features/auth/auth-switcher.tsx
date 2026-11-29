"use client";

import { useRef, useState, type ReactNode } from "react";

export function AuthSwitcher({
  initialRegistration,
  signIn,
  registration,
}: {
  initialRegistration: boolean;
  signIn: ReactNode;
  registration: ReactNode;
}) {
  const [registering, setRegistering] = useState(initialRegistration);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  return (
    <>
      <div className="auth-switch" role="group" aria-label="Trade account">
        <button
          type="button"
          aria-pressed={!registering}
          onClick={() => setRegistering(false)}
        >
          Existing account
        </button>
        <button
          type="button"
          aria-pressed={registering}
          onClick={() => setRegistering(true)}
        >
          Create a trade account
        </button>
      </div>
      <div
        className="auth-panels"
        onTouchStart={(event) => {
          const point = event.touches[0];
          touchStart.current =
            event.touches.length === 1 &&
            !(
              event.target instanceof Element &&
              event.target.closest("input, textarea, button, a")
            )
              ? { x: point.clientX, y: point.clientY }
              : null;
        }}
        onTouchCancel={() => {
          touchStart.current = null;
        }}
        onTouchEnd={(event) => {
          const start = touchStart.current;
          touchStart.current = null;
          if (!start) return;
          const point = event.changedTouches[0];
          const dx = point.clientX - start.x;
          const dy = point.clientY - start.y;
          if (Math.abs(dx) > 65 && Math.abs(dx) > 2 * Math.abs(dy)) {
            setRegistering(dx < 0);
          }
        }}
      >
        <div className="auth-panel auth-panel-signin" hidden={registering}>
          {signIn}
        </div>
        <div className="auth-panel auth-panel-register" hidden={!registering}>
          {registration}
        </div>
      </div>
    </>
  );
}
