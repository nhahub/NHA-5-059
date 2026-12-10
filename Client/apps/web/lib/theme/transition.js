export function runThemeTransition(applyTheme, event) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (typeof document.startViewTransition !== 'function' || reduce) {
    applyTheme();
    return;
  }

  let x = window.innerWidth / 2;
  let y = window.innerHeight / 2;
  if (event && Number.isFinite(event.clientX) && Number.isFinite(event.clientY)) {
    x = event.clientX;
    y = event.clientY;
  }

  try {
    const transition = document.startViewTransition(applyTheme);
    const reach = Math.max(
      Math.hypot(x, y),
      Math.hypot(window.innerWidth - x, y),
      Math.hypot(x, window.innerHeight - y),
      Math.hypot(window.innerWidth - x, window.innerHeight - y),
    );
    transition.ready
      .then(() =>
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${reach}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 700,
            easing: 'cubic-bezier(.22, .61, .36, 1)',
            pseudoElement: '::view-transition-new(root)',
          },
        ),
      )
      .catch(() => {});
  } catch {
    applyTheme();
  }
}
