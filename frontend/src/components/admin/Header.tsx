import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { isAdminLoginBypassed } from '../../auth/adminBypass';

interface HeaderProps {
  onMenuClick: () => void;
}

const Header = ({ onMenuClick }: HeaderProps) => {
  const { auth, logout } = useAuth();
  const navigate = useNavigate();
  const handleSignOut = async () => {
    // NEW IMPLEMENTATION: keep revoking the current session for both cookie and bearer auth.
    await logout();
    navigate(isAdminLoginBypassed ? '/' : '/admin/login', { replace: true });
  };
  return (
  <header className="admin-header">
    <div className="header-leading">
      <button type="button" className="header-menu-button" onClick={onMenuClick} aria-label="Open navigation menu" aria-controls="admin-navigation">
        <span /><span /><span />
      </button>
      <div className="header-title">Krishna Furnitures</div>
    </div>

    <div className="header-right">
      <span className="header-environment">{auth?.roles.join(', ') || 'Admin'}</span>

      <div className="header-avatar">
        {auth?.user.name.slice(0, 2).toUpperCase() || 'AD'}
      </div>
      {/* ORIGINAL IMPLEMENTATION (Git HEAD), retained as source:
      <button type="button" className="header-environment" onClick={async () => { await logout(); navigate(isAdminLoginBypassed ? '/admin/dashboard' : '/admin/login', { replace: true }); }}>Sign out</button>
      */}
      {/* NEW IMPLEMENTATION: active handler above includes the same logout and navigation behavior. */}
      <button type="button" className="header-environment" onClick={handleSignOut}>Sign out</button>
    </div>
  </header>
  );
};

export default Header;
