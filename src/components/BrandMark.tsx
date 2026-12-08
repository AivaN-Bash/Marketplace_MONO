export default function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg
      className="brand-emblem"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="32" cy="32" r="30.5" fill="#263140" stroke="#EFE6D3" strokeOpacity="0.28" strokeWidth="1.5" />
      <circle cx="32" cy="32" r="26.2" stroke="#EFE6D3" strokeOpacity="0.34" strokeWidth="1.2" />
      <path
        d="M17.5 44.5V20.5H23.2L32 34.4L40.8 20.5H46.5V44.5H41.4V28.4L33.6 40.5H30.4L22.6 28.4V44.5H17.5Z"
        fill="#FBF8F2"
      />
      <circle cx="32" cy="12.5" r="2.6" fill="#D9A196" />
    </svg>
  )
}
