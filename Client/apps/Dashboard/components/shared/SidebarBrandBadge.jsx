const B_LETTER_PATH =
  'M 0 0 L 110 0 L 152 26 L 152 86 L 130 110 L 158 136 L 158 206 L 116 240 L 0 240 Z M 38 36 L 98 36 L 114 48 L 114 74 L 98 86 L 38 86 Z M 38 126 L 104 126 L 120 142 L 120 190 L 104 204 L 38 204 Z';

export default function SidebarBrandBadge() {
  return (
    <span className="db-sideBadge" aria-hidden="true">
      <svg viewBox="0 0 32 32" className="db-sideBadgeSvg">
        <rect width="32" height="32" rx="7" fill="#001D39" />
        <path
          fill="#7BBDE8"
          fillRule="evenodd"
          transform="translate(9.42 6) scale(0.08334)"
          d={B_LETTER_PATH}
        />
      </svg>
    </span>
  );
}
