import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { isAdminLoginBypassed } from '../../auth/adminBypass';

interface SidebarProps {
  isOpen: boolean;
  onNavigate: () => void;
}

interface MenuItem {
  to: string;
  label: string;
  icon: string;
}

interface MenuGroup {
  title: string;
  items: MenuItem[];
}

const menuGroups: MenuGroup[] = [
  {
    title: 'OVERVIEW',
    items: [
      { to: '/admin/dashboard', label: 'Dashboard', icon: '▦' },
    ],
  },
  {
    title: 'PRODUCTS',
    items: [
      { to: '/admin/sofas', label: 'Sofa Management', icon: '▣' },
      { to: '/admin/mattresses', label: 'Mattress Management', icon: '▤' },
      { to: '/admin/pricing', label: 'Pricing Management', icon: '↗' },
    ],
  },
  {
    title: 'MASTER DATA',
    items: [
      { to: '/admin/colors', label: 'Color Master', icon: '◉' },
      { to: '/admin/variants', label: 'Variant Master', icon: '◇' },
      { to: '/admin/qualities', label: 'Quality Master', icon: '✧' },
      { to: '/admin/sizes', label: 'Size Master', icon: '□' },
      { to: '/admin/users', label: 'User Master', icon: '♙' },
      { to: '/admin/roles', label: 'Role Master', icon: '♧' },
    ],
  },
  {
    title: 'OPERATIONS',
    items: [
      { to: '/admin/orders', label: 'Orders', icon: '▢' },
      { to: '/admin/production', label: 'Production', icon: '⚙' },
      { to: '/admin/enquiries', label: 'Enquiries', icon: '☏' },
      { to: '/admin/customers', label: 'Customers', icon: '♙' },
      { to: '/admin/reviews', label: 'Reviews', icon: '☆' },
    ],
  },
  {
    title: 'HUMAN RESOURCES',
    items: [
      { to: '/admin/add-employee', label: 'Add Employee', icon: '＋' },
      { to: '/admin/employee-salary', label: 'Employee Salary', icon: '⊞' },
      { to: '/admin/employee-salary-details', label: 'Employee Salary Details', icon: '▤' },
    ],
  },
];

const permissionFor = (path: string) => path.endsWith('/dashboard') ? 'dashboard.view' : `pages.${path.split('/').pop()}`;

const Sidebar = ({ isOpen, onNavigate }: SidebarProps) => {
  const navigate = useNavigate();
  const { auth } = useAuth();
  const visibleGroups = menuGroups.map(group => ({
    ...group,
    items: group.items.filter(item => isAdminLoginBypassed || auth?.permissions.includes(permissionFor(item.to))),
  })).filter(group => group.items.length > 0);

  const handleScreenClick = (toPath: string) => {
    navigate(toPath);
  };

  return (
    <aside id="admin-navigation" className={`admin-sidebar${isOpen ? ' is-open' : ''}`} aria-label="Admin navigation">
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
                  `sidebar-link ${isActive ? 'active' : ''}`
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
          <div className="user-avatar">{auth?.user.name.slice(0, 1).toUpperCase() || 'A'}</div>

          <div className="user-details">
            <div className="user-name">{auth?.user.name || auth?.user.email || 'Admin'}</div>
            <div className="user-role">{auth?.roles.join(', ') || 'Employee'}</div>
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
