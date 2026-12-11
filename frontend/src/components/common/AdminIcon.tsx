import type { ReactNode, SVGProps } from 'react';

type AdminIconName = 'search' | 'edit' | 'delete' | 'plus';

const paths: Record<AdminIconName, ReactNode> = {
  search: <><circle cx="10.8" cy="10.8" r="6.4" /><path d="m16 16 4.2 4.2" /></>,
  edit: <><path d="m14.5 5.5 4 4" /><path d="m4 20 4.2-.8L19.4 8a2.8 2.8 0 0 0-4-4L4.8 15l-.8 5Z" /></>,
  delete: <><path d="M4 7h16M10 11v6m4-6v6M5.5 7l1 13h11l1-13M9 7V4h6v3" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
};

interface AdminIconProps extends SVGProps<SVGSVGElement> {
  name: AdminIconName;
}

const AdminIcon = ({ name, ...props }: AdminIconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props}>
    {paths[name]}
  </svg>
);

export default AdminIcon;
