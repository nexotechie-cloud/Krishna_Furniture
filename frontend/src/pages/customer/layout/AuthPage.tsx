import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

type AuthPageProps = { children: ReactNode };

const AuthPage = ({ children }: AuthPageProps) => (
  <div className="customer-auth">
    <aside className="customer-auth__visual">
      <Link className="customer-auth__visual-brand" to="/" aria-label="Krishna Furnitures home">
        <span className="customer-auth__visual-mark">K</span><span><strong>KRISHNA</strong><small>FURNITURES</small></span>
      </Link>
      <p className="customer-auth__quote">“A home should feel collected, comfortable, and entirely yours.”</p>
    </aside>
    <section className="customer-auth__panel">
      <Link className="customer-auth__back" to="/">← <span>Back to home</span></Link>
      <div className="customer-auth__content">{children}</div>
    </section>
  </div>
);

export default AuthPage;
