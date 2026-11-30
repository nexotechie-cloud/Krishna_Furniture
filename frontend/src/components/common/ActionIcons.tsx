import type { ReactNode } from "react";

interface ActionIconsProps {
  /** Record name, used for title/aria-label (e.g. "View Forest Moss") */
  label: string;
  onView?: () => void;
  onEdit?: () => void;
  /** Trash button only renders when this is provided */
  onDelete?: () => void;
  /** Extra controls (e.g. a status toggle) rendered between Edit and Delete */
  children?: ReactNode;
  /** Wrapper class. Defaults to the existing Color Master class. */
  className?: string;
  /** Class for each icon button. Defaults to the existing Color Master class. */
  buttonClassName?: string;
}

const iconProps = {
  width: 16,
  height: 16,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

const EyeIcon = () => (
  <svg {...iconProps}>
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const EditIcon = () => (
  <svg {...iconProps}>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
  </svg>
);

const TrashIcon = () => (
  <svg {...iconProps}>
    <path d="M3 6h18" />
    <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    <path d="M10 11v6" />
    <path d="M14 11v6" />
  </svg>
);

const ActionIcons = ({
  label,
  onView,
  onEdit,
  onDelete,
  children,
  className = "cm-actions",
  buttonClassName = "cm-icon-button",
}: ActionIconsProps) => (
  <div className={className}>
    {onView && (
      <button
        type="button"
        className={buttonClassName}
        title={`View ${label}`}
        aria-label={`View ${label}`}
        onClick={onView}
      >
        <EyeIcon />
      </button>
    )}
    {onEdit && (
      <button
        type="button"
        className={buttonClassName}
        title={`Edit ${label}`}
        aria-label={`Edit ${label}`}
        onClick={onEdit}
      >
        <EditIcon />
      </button>
    )}
    {children}
    {onDelete && (
      <button
        type="button"
        className={`${buttonClassName} is-danger`}
        title={`Delete ${label}`}
        aria-label={`Delete ${label}`}
        onClick={onDelete}
      >
        <TrashIcon />
      </button>
    )}
  </div>
);

export default ActionIcons;