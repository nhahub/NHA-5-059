export default function BikiaLogo({ tagline }) {
  return (
    <div className="brand">
      <span className="brand-lockup" role="img" aria-label="BIKIA">
        <span className="brand-badge" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M7 19H4.815a1.83 1.83 0 0 1-1.57-.881 1.785 1.785 0 0 1-.004-1.784L7.196 9.5" />
            <path d="M11 19h8.203a1.83 1.83 0 0 0 1.556-.89 1.784 1.784 0 0 0 0-1.775l-1.226-2.12" />
            <path d="m14 16-3 3 3 3" />
            <path d="M8.293 13.596 4.875 7.97l1.836-3.175a1.83 1.83 0 0 1 1.58-.915h2.46" />
            <path d="m4.875 7.97 4.125.53" />
            <path d="m16.804 9.5-3.839-6.62a1.83 1.83 0 0 0-1.58-.915 1.785 1.785 0 0 0-1.576.915L8.5 5.1" />
            <path d="m13.5 9.5 3.304 0 1.196-3" />
          </svg>
        </span>
        <span className="brand-wordmark">BIKIA</span>
      </span>
      {tagline && <span className="brand-tag">{tagline}</span>}
    </div>
  );
}
