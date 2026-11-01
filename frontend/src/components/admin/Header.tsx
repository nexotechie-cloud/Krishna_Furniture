import { Link } from 'react-router-dom';

const Header = () => {
  return <header className="admin-header">
    <div className="header-title">Krishna Furnitures</div>
    <div className="header-right">
      <span className="header-environment">Admin console</span>
      <Link className="admin-signout" to="/">Back to store</Link>
    </div>
  </header>;
};

export default Header;
