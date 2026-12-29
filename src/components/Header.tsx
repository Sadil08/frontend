'use client';

import { useState } from 'react';
import { Dropdown, MenuProps, Avatar, Drawer } from 'antd';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useRouter, usePathname } from 'next/navigation';
import { UserOutlined, LogoutOutlined, DashboardOutlined, ShoppingCartOutlined, TrophyOutlined, BarChartOutlined, MenuOutlined } from '@ant-design/icons';
import { Badge } from 'antd';
import { useBrand } from '@/config/brand';
import CreditChip from '@/components/credits/CreditChip';
import BetaBadge from '@/components/BetaBadge';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';
import { navLinks } from './headerLinks';

const Header: React.FC = () => {
  const { user, logout } = useAuth();
  const brand = useBrand();
  const { cartCount } = useCart();
  const router = useRouter();
  const pathname = usePathname();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    router.push('/');
    setMobileMenuOpen(false);
  };

  const menuItems: MenuProps['items'] = [
    {
      key: 'dashboard',
      label: <Link href="/dashboard">Dashboard</Link>,
      icon: <DashboardOutlined />,
    },
    // WALLET_DISABLED: My Wallet menu item hidden
    // {
    //   key: 'wallet',
    //   label: <Link href="/wallet">My Wallet</Link>,
    //   icon: <BarChartOutlined />,
    // },
    {
      key: 'logout',
      label: 'Logout',
      icon: <LogoutOutlined />,
      onClick: handleLogout,
      danger: true,
    },
  ];

  const links = navLinks(user?.role);
  // A student has too many links to fit beside the badge, credits and name below 1536px: use the menu button there.
  const long = links.length > 6;
  const navAt = !user ? 'hidden md:flex' : long ? 'hidden 2xl:flex' : 'hidden xl:flex';
  const menuAt = !user ? 'md:hidden' : long ? '2xl:hidden' : 'xl:hidden';
  const linkClass = (path: string) =>
    `v2-focus inline-flex min-h-[44px] items-center rounded-t-md no-underline ${pathname === path ? 'font-semibold text-accent' : 'text-ink-soft hover:text-ink'}`;

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-surface-raised">
      <div className="max-w-[96rem] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <div className="flex-shrink-0 flex items-center">
            <Link href="/" className="v2-focus inline-flex min-h-[44px] items-center font-serif text-2xl font-bold tracking-tight text-ink no-underline">
              {brand.name}
            </Link>
          </div>

          {/* Desktop Navigation */}
          <nav aria-label="Main" className={`${navAt} min-w-0 items-center gap-5 whitespace-nowrap`}>
            {links.map((l) => (
              <Link key={l.href} href={l.href} className={linkClass(l.href)}>{l.label}</Link>
            ))}
          </nav>

          {/* Right Side Actions */}
          <div className="flex shrink-0 items-center space-x-4">
            {user ? (
              <>
                <BetaBadge />
<CreditChip />
                {(user.role === 'STUDENT' || user.role === 'SCHOOL_STUDENT') && (
                  <Link href="/cart" aria-label={`Cart, ${cartCount} item${cartCount === 1 ? '' : 's'}`} className="v2-focus relative grid h-11 w-11 place-items-center rounded-t-md text-ink-soft hover:text-ink">
                    <Badge count={cartCount} size="small" offset={[0, 0]}>
                      <ShoppingCartOutlined style={{ fontSize: '20px', color: 'rgb(var(--c-ink))' }} />
                    </Badge>
                  </Link>
                )}
                <Dropdown menu={{ items: menuItems }} placement="bottomRight" arrow>
                  <button type="button" aria-label="Account menu" className="v2-focus flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-2 rounded-t-md px-2 hover:bg-surface-sunken">
                    <Avatar size="small" icon={<UserOutlined />} className="bg-accent-soft text-accent-strong" />
                    <span className="hidden text-sm font-medium text-ink sm:block">{user.name || user.email}</span>
                  </button>
                </Dropdown>
              </>
            ) : (
              <div className="hidden items-center gap-3 md:flex">
                <ButtonLink href="/login" variant="quiet">Log in</ButtonLink>
                <ButtonLink href="/register">Sign up</ButtonLink>
              </div>
            )}

            {/* Mobile Menu Button */}
            <div className={menuAt}>
              <button type="button" aria-label="Open the menu" onClick={() => setMobileMenuOpen(true)} className="v2-focus grid h-11 w-11 place-items-center rounded-t-md text-ink hover:bg-surface-sunken">
                <MenuOutlined style={{ fontSize: '20px' }} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      <Drawer
        title="Menu"
        placement="right"
        onClose={() => setMobileMenuOpen(false)}
        open={mobileMenuOpen}
        width={280}
      >
        <div className="flex flex-col gap-1">
          {links.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setMobileMenuOpen(false)} className={linkClass(l.href)}>{l.label}</Link>
          ))}
          {!user && (
            <div className="mt-4 flex flex-col gap-3">
              <ButtonLink href="/login" variant="secondary" onClick={() => setMobileMenuOpen(false)}>Log in</ButtonLink>
              <ButtonLink href="/register" onClick={() => setMobileMenuOpen(false)}>Sign up</ButtonLink>
            </div>
          )}
        </div>
      </Drawer>
    </header>
  );
};

export default Header;