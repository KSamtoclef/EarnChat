import { Home, ListTodo, MessageCircle, Settings, UserRound, Users, WalletCards } from 'lucide-react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAppConfig } from '../context/AppConfigContext';
import { useAuth } from '../context/AuthContext';
import { money } from '../lib/format';

const links = [
  ['/dashboard', Home, 'Home'],
  ['/guide', MessageCircle, 'Guide'],
  ['/activities', ListTodo, 'Activities'],
  ['/referrals', Users, 'Referrals'],
  ['/withdraw', WalletCards, 'Withdraw']
] as const;

export function Shell() {
  const { profile, isAdmin } = useAuth();
  const { config } = useAppConfig();
  const location = useLocation();
  const isAdminPage = location.pathname.startsWith('/admin');
  return <div className="app-shell">
    <header className="app-header">
      <NavLink to={profile ? '/dashboard' : '/'} className="brand-mark" aria-label={`${config.brandName} home`}>
        <span className="brand-dot" />{config.brandName}
      </NavLink>
      <div className="header-actions">
        {profile && <div className="header-balance"><span>Balance</span><strong>{money(profile.balance, config.currencySymbol)}</strong></div>}
        {isAdmin && !isAdminPage && <NavLink className="icon-button" to="/admin" aria-label="Open admin"><Settings size={18} /></NavLink>}
        {profile && <NavLink className="icon-button" to="/profile" aria-label="Profile"><UserRound size={18} /></NavLink>}
      </div>
    </header>
    <main className={isAdminPage ? 'main-area admin-main' : 'main-area'}><Outlet /></main>
    {profile && !isAdminPage && <nav className="bottom-nav" aria-label="Primary">
      {links.map(([to, Icon, label]) => <NavLink key={to} to={to} className={({ isActive }) => `bottom-link${isActive ? ' active' : ''}`}>
        <Icon size={19} strokeWidth={2} /><span>{label}</span>
      </NavLink>)}
    </nav>}
  </div>;
}
