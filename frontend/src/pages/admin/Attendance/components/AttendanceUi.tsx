import type { ReactNode } from "react";
import type { BadgeTone } from "../attendanceHelpers";

// Small presentational pieces that mirror the HRMS design (Button, Card, Badge, Field, Select, EmptyState, Pagination).

export type IconName = "search" | "clock" | "close" | "check";

const iconPaths: Record<IconName, ReactNode> = {
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4l3 2" />
    </>
  ),
  close: <path d="m6 6 12 12M18 6l-6 6" />,
  check: <path d="m5 12 4 4L19 6" />,
};

export const Icon = ({
  name,
  size = 18,
}: {
  name: IconName;
  size?: number;
}) => (
  <svg
    aria-hidden="true"
    className="icon"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {iconPaths[name]}
  </svg>
);

export const Button = ({
  children,
  onClick,
  variant = "primary",
  icon,
  type = "button",
  disabled = false,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "ghost";
  icon?: IconName;
  type?: "button" | "submit";
  disabled?: boolean;
}) => (
  <button
    className={`btn btn-${variant}`}
    type={type}
    onClick={onClick}
    disabled={disabled}
  >
    {icon && <Icon name={icon} />}
    {children}
  </button>
);

export const Card = ({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) => <div className={`card ${className}`}>{children}</div>;

export const Badge = ({
  children,
  tone = "green",
}: {
  children: ReactNode;
  tone?: BadgeTone;
}) => <span className={`badge badge-${tone}`}>{children}</span>;

export const Field = ({
  label,
  value,
  onChange,
  type = "text",
  min,
  max,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  min?: string;
  max?: string;
}) => (
  <label className="field">
    <span>{label}</span>
    <input
      value={value}
      type={type}
      min={min}
      max={max}
      onChange={(event) => onChange(event.target.value)}
    />
  </label>
);

export const Select = ({
  label,
  value,
  onChange,
  options,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  disabled?: boolean;
}) => (
  <label className="field">
    <span>{label}</span>
    <select
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  </label>
);

export const EmptyState = ({
  title,
  copy,
}: {
  title: string;
  copy: string;
}) => (
  <div className="hrms-empty">
    <Icon name="search" size={24} />
    <strong>{title}</strong>
    <span>{copy}</span>
  </div>
);

export const Pagination = ({
  page,
  pages,
  total,
  onPage,
  disabled = false,
}: {
  page: number;
  pages: number;
  total: number;
  onPage: (page: number) => void;
  disabled?: boolean;
}) => (
  <div className="pagination">
    <span>
      Page {page} of {pages} · {total} records
    </span>
    <div>
      <Button
        variant="secondary"
        disabled={disabled || page <= 1}
        onClick={() => onPage(page - 1)}
      >
        Previous
      </Button>
      <Button
        variant="secondary"
        disabled={disabled || page >= pages}
        onClick={() => onPage(page + 1)}
      >
        Next
      </Button>
    </div>
  </div>
);
