import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { isAdminLoginBypassed } from "../../auth/adminBypass";
import type { ReactNode } from "react";

interface SidebarProps {
  isOpen: boolean;
  onNavigate: () => void;
}

interface MenuItem {
  to: string;
  label: string;
  icon: ReactNode;
}

interface MenuGroup {
  title: string;
  items: MenuItem[];
}

const menuGroups: MenuGroup[] = [
  {
    title: "OVERVIEW",
    items: [
      {
        to: "/admin/dashboard",
        label: "Dashboard",
        icon: (
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="3" y="3" width="7" height="9" rx="1" />
            <rect x="14" y="3" width="7" height="5" rx="1" />
            <rect x="14" y="12" width="7" height="9" rx="1" />
            <rect x="3" y="16" width="7" height="5" rx="1" />
          </svg>
        ),
      },
    ],
  },
  {
    title: "PRODUCTS",
    items: [
      {
        to: "/admin/sofas",
        label: "Sofa Management",
        icon: (
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v3" />
            <path d="M2 11v5a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-5a2 2 0 0 0-4 0v2H6v-2a2 2 0 0 0-4 0Z" />
            <path d="M4 18v2" />
            <path d="M20 18v2" />
          </svg>
        ),
      },
      {
        to: "/admin/mattresses",
        label: "Mattress Management",
        icon: (
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M2 4v16" />
            <path d="M2 8h18a2 2 0 0 1 2 2v10" />
            <path d="M2 17h20" />
            <path d="M6 8v9" />
          </svg>
        ),
      },
      {
        to: "/admin/pricing",
        label: "Pricing Management",
        icon: (
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            \{" "}
            <path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z" />
            <path d="M7 7h.01" />
          </svg>
        ),
      },
    ],
  },

  {
    title: "MASTER DATA",
    items: [
      {
        to: "/admin/colors",
        label: "Color Master",
        icon: (
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
            <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
            <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
            <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
            <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
          </svg>
        ),
      },
      {
        to: "/admin/variants",
        label: "Variant Master",
        icon: (
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polygon points="12 2 2 7 12 12 22 7 12 2" />
            <polyline points="2 17 12 22 22 17" />
            <polyline points="2 12 12 17 22 12" />
          </svg>
        ),
      },
      {
        to: "/admin/qualities",
        label: "Quality Master",
        icon: (
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M6 3h12l4 6-10 13L2 9Z" />
            <path d="M11 3 8 9l4 13 4-13-3-6" />
            <path d="M2 9h20" />
          </svg>
        ),
      },

      {
        to: "/admin/sizes",
        label: "Size Master",
        icon: (
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="15 3 21 3 21 9" />
            <polyline points="9 21 3 21 3 15" />
            <line x1="21" y1="3" x2="14" y2="10" />
            <line x1="3" y1="21" x2="10" y2="14" />
          </svg>
        ),
      },
      {
        to: "/admin/users",
        label: "User Master",
        icon: (
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
        ),
      },
      {
        to: "/admin/roles",
        label: "Role Master",
        icon: (
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            <polyline points="9 12 11 14 15 10" />
          </svg>
        ),
      },
    ],
  },

  {
    title: "OPERATIONS",
    items: [
      {
        to: "/admin/orders",
        label: "Orders",
        icon: (
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 3a9 9 0 1 1-8.5 6" />
            <polyline points="12 1 9 3.2 12 5.5" />

            <polygon points="12 7.5 16.5 10 16.5 15 12 17.5 7.5 15 7.5 10 12 7.5" />
            <polyline points="7.5 10 12 12.5 16.5 10" />
            <line x1="12" y1="12.5" x2="12" y2="17.5" />
          </svg>
        ),
      },
      // { to: "/admin/production", label: "Production", icon: "⚙" },
      {
        to: "/admin/enquiries",
        label: "Enquiries",
        icon: (
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />

            <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
            <path d="M12 17h.01" />
          </svg>
        ),
      },
      {
        to: "/admin/customers",
        label: "Customers",
        icon: (
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="7.5" r="3.5" />
            <path d="M6.5 21v-2a5.5 5.5 0 0 1 11 0v2" />

            <circle cx="5" cy="9.5" r="2.5" />
            <path d="M2 20v-1.5a3.5 3.5 0 0 1 3.5-3.5" />

            <circle cx="19" cy="9.5" r="2.5" />
            <path d="M22 20v-1.5a3.5 3.5 0 0 0-3.5-3.5" />
          </svg>
        ),
      },
      { to: "/admin/reviews", label: "Reviews", icon: "☆" },
    ],
  },
  {
    title: "HUMAN RESOURCES",
    items: [
      { to: "/admin/add-employee", label: "Add Employee", icon: "＋" },
      {
        to: "/admin/employee-salary",
        label: "Employee Salary",
        icon: (
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M7.5 14a6.5 6.5 0 1 1 9 0" />

            <path d="M9.8 7h4.4" />
            <path d="M9.8 9.4h4.4" />
            <path d="M10.2 7c1.9 0 2.1 2.4.2 2.4h-.6l3.4 3.4" />

            <path d="M3.5 17.5h5.5l3 1.5h6.5a1.5 1.5 0 0 1 0 3H9.5L3.5 20" />
          </svg>
        ),
      },

      {
        to: "/admin/employee-salary-details",
        label: "Employee Salary Details",
        icon: (
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="9" cy="7" r="4" />
            <path d="M2 21v-2a4 4 0 0 1 4-4h4" />

            <line x1="14" y1="21" x2="14" y2="17" />
            <line x1="18" y1="21" x2="18" y2="13" />
            <line x1="22" y1="21" x2="22" y2="9" />
          </svg>
        ),
      },

      {
        to: "/admin/attendance",
        label: "Attendance",
        icon: (
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <polyline points="16 11 18 13 22 9" />
          </svg>
        ),
      },
    ],
  },
];

const permissionFor = (path: string) =>
  path.endsWith("/dashboard")
    ? "dashboard.view"
    : `pages.${path.split("/").pop()}`;

const Sidebar = ({ isOpen, onNavigate }: SidebarProps) => {
  const navigate = useNavigate();
  const { auth } = useAuth();
  const visibleGroups = menuGroups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          isAdminLoginBypassed ||
          auth?.permissions.includes(permissionFor(item.to)),
      ),
    }))
    .filter((group) => group.items.length > 0);

  const handleScreenClick = (toPath: string) => {
    navigate(toPath);
  };

  return (
    <aside
      id="admin-navigation"
      className={`admin-sidebar${isOpen ? " is-open" : ""}`}
      aria-label="Admin navigation"
    >
      {/* Brand */}
      <div className="sidebar-brand">
        <div className="brand-logo">K</div>

        <div className="brand-text">
          <div className="brand-name">KRISHNA</div>
          <div className="brand-subtitle">ADMIN CONSOLE</div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="sidebar-navigation">
        {visibleGroups.map((group) => (
          <div className="sidebar-group" key={group.title}>
            <div className="sidebar-group-title">{group.title}</div>

            {group.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end
                className={({ isActive }) =>
                  `sidebar-link ${isActive ? "active" : ""}`
                }
                onClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  handleScreenClick(item.to);
                  onNavigate();
                }}
              >
                <span className="sidebar-icon">{item.icon}</span>
                <span className="sidebar-label">{item.label}</span>
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {/* Bottom section */}
      <div className="sidebar-bottom">
        <div className="sidebar-user">
          <div className="user-avatar">
            {auth?.user.name.slice(0, 1).toUpperCase() || "A"}
          </div>

          <div className="user-details">
            <div className="user-name">
              {auth?.user.name || auth?.user.email || "Admin"}
            </div>
            <div className="user-role">
              {auth?.roles.join(", ") || "Employee"}
            </div>
          </div>

          <button
            type="button"
            className="user-menu-button"
            aria-label="User options"
          >
            ⋯
          </button>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
