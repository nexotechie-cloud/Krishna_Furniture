interface ProductTypeBadgeProps {
  type: "SOFA" | "MATTRESS";
}

const iconProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

const SofaIcon = () => (
  <svg {...iconProps}>
    <path d="M5 11V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v3" />
    <path d="M3 13a2 2 0 0 1 4 0v1h10v-1a2 2 0 0 1 4 0v5H3z" />
    <path d="M6 18v2M18 18v2" />
  </svg>
);

const MattressIcon = () => (
  <svg {...iconProps}>
    <path d="M3 6v13M3 14h18" />
    <path d="M21 19v-6a3 3 0 0 0-3-3h-7v4" />
    <circle cx="7" cy="11" r="1.5" />
  </svg>
);

const ProductTypeBadge = ({ type }: ProductTypeBadgeProps) => (
  <span className={`cm-type-pill is-${type.toLowerCase()}`}>
    {type === "SOFA" ? <SofaIcon /> : <MattressIcon />}
    {type === "SOFA" ? "Sofa" : "Mattress"}
  </span>
);

export default ProductTypeBadge;