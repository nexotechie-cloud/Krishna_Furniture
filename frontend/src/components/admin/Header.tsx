interface HeaderProps {
  onMenuClick: () => void;
}

const Header = ({ onMenuClick }: HeaderProps) => (
  <header className="admin-header">
    <div className="header-leading">
      <button type="button" className="header-menu-button" onClick={onMenuClick} aria-label="Open navigation menu" aria-controls="admin-navigation">
        <span /><span /><span />
      </button>
      <div className="header-title">Krishna Furnitures</div>
    </div>

    <div className="header-right">
      <span className="header-environment">
        Demo environment
      </span>

      <div className="header-avatar">
        AD
      </div>
    </div>
  </header>
);

export default Header;
