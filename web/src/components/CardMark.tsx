/** Slim go-forward mark for a card that opens another page. Hidden from assistive tech; the link name is the card title. */
export function CardMark() {
  return (
    <span className="card-mark" aria-hidden="true">
      <svg className="card-mark-side" viewBox="0 0 24 24" width="18" height="18" focusable="false">
        <path
          d="M9 5.25 16.25 12 9 18.75"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <svg className="card-mark-corner" viewBox="0 0 24 24" width="18" height="18" focusable="false">
        <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M10.2 8.1 14.4 12l-4.2 3.9"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
