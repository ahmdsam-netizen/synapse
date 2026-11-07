import { useState, useMemo, useCallback } from 'react';
import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { dropsApi } from '../../api/drops';
import { cn, getInitials } from '../../lib/utils';

const normalizeSparks = (data: any): any[] => {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data?.data)) return data.data.data;
  if (Array.isArray(data?.data)) return data.data;
  return [];
};

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (error) {
      console.error('Logout failed', error);
    }
  };

  const { data: sparksData } = useQuery({
    queryKey: ['drop-sparks', 'received'],
    queryFn: async () => {
      const res = await dropsApi.getReceivedSparks();
      return normalizeSparks(res.data);
    },
    enabled: !!user,
    staleTime: 30000,
    refetchInterval: 15000,
  });

  const pendingSparksCount = useMemo(() => {
    if (!sparksData) return 0;
    return sparksData.filter((s: any) => s.status === 'pending' && s.type !== 'spark_agreed').length;
  }, [sparksData]);

  const navLinks = [
    { name: 'Home', path: '/' },
    { name: 'Boards', path: '/boards' },
    { name: 'Drop', path: '/drop' },
    { name: 'Peers', path: '/peers' },
    { name: 'Requests', path: '/requests' },
  ];

  return (
    <header className="sticky top-0 z-50 w-full border-b border-gray-200 bg-white shadow-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Logo */}
        <div className="flex items-center">
          <Link to="/" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-600 text-white">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
              </svg>
            </div>
            <span className="text-xl font-bold tracking-tight text-gray-900">Date&amp;Innovate</span>
          </Link>
        </div>

        {/* Desktop Navigation */}
        {user && (
          <nav className="hidden md:flex md:items-center md:gap-8">
            {navLinks.map((link) => {
              const isDropLink = link.path === '/drop';
              const isDropActive = isDropLink && (location.pathname === '/drop' || location.pathname === '/drops' || location.pathname === '/explore');
              return (
                <NavLink
                  key={link.path}
                  to={link.path}
                  className={({ isActive }) =>
                    cn(
                      'relative text-sm font-medium transition-colors hover:text-primary-600',
                      isActive || isDropActive ? 'border-b-2 border-primary-600 text-primary-600' : 'text-gray-600'
                    )
                  }
                >
                  <span className="inline-flex items-center gap-1.5">
                    <span>{link.name}</span>
                    {link.name === 'Requests' && pendingSparksCount > 0 && (
                      <span className="flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-primary-600 text-[10px] font-bold text-white">
                        {pendingSparksCount}
                      </span>
                    )}
                  </span>
                </NavLink>
              );
            })}
          </nav>
        )}

        {/* User Menu & Mobile Toggle */}
        <div className="flex items-center gap-4">
          <div className="hidden md:block">
            {user ? (
              <Menu as="div" className="relative">
                <MenuButton className="flex items-center gap-2 rounded-lg p-0.5 outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2">
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt={user.name} className="h-9 w-9 rounded-full object-cover" />
                  ) : (
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-100 text-sm font-medium text-primary-700">
                      {getInitials(user.name || 'User')}
                    </div>
                  )}
                </MenuButton>

                <MenuItems
                  transition
                  className="absolute right-0 mt-2 w-48 origin-top-right rounded-xl border border-gray-100 bg-white py-1 shadow-lg transition duration-100 ease-out data-[closed]:scale-95 data-[closed]:opacity-0"
                >
                  <div className="border-b border-gray-100 px-4 py-2">
                    <p className="truncate text-sm font-medium text-gray-900">{user.name}</p>
                    <p className="truncate text-xs text-gray-500">{user.email}</p>
                  </div>
                  <div className="p-1">
                    <MenuItem>
                      <Link
                        to="/profile/me"
                        className="block rounded-lg px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 data-[focus]:bg-gray-50"
                      >
                        Your Profile
                      </Link>
                    </MenuItem>
                    <MenuItem>
                      <button
                        onClick={handleLogout}
                        className="block w-full rounded-lg px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 data-[focus]:bg-red-50"
                      >
                        Sign out
                      </button>
                    </MenuItem>
                  </div>
                </MenuItems>
              </Menu>
            ) : (
              <div className="flex items-center gap-3">
                <Link
                  to="/login"
                  className="text-sm font-medium text-gray-700 hover:text-primary-600 transition-colors"
                >
                  Sign in
                </Link>
                <Link
                  to="/signup"
                  className="rounded-lg bg-primary-600 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-primary-700 transition-colors shadow-xs"
                >
                  Sign up
                </Link>
              </div>
            )}
          </div>

          {/* Mobile menu button */}
          <button
            type="button"
            className="md:hidden rounded-lg p-2 text-gray-600 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              {isMobileMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile Navigation */}
      {isMobileMenuOpen && (
        <div className="md:hidden border-t border-gray-200 bg-white pb-4 pt-2">
          <div className="space-y-1 px-4">
            {user ? (
              <>
                {navLinks.map((link) => {
                  const isDropLink = link.path === '/drop';
                  const isDropActive = isDropLink && (location.pathname === '/drop' || location.pathname === '/drops' || location.pathname === '/explore');
                  return (
                    <NavLink
                      key={link.path}
                      to={link.path}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center justify-between rounded-lg px-3 py-2 text-base font-medium transition-colors',
                          isActive || isDropActive ? 'bg-primary-50 text-primary-700' : 'text-gray-900 hover:bg-gray-50'
                        )
                      }
                    >
                      <span>{link.name}</span>
                      {link.name === 'Requests' && pendingSparksCount > 0 && (
                        <span className="flex h-5 min-w-5 px-1.5 items-center justify-center rounded-full bg-primary-600 text-xs font-bold text-white">
                          {pendingSparksCount}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
                <Link
                  to="/profile/me"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="block rounded-lg px-3 py-2 text-base font-medium text-gray-900 hover:bg-gray-50"
                >
                  Profile
                </Link>
                <button
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    handleLogout();
                  }}
                  className="block w-full rounded-lg px-3 py-2 text-left text-base font-medium text-red-600 hover:bg-red-50"
                >
                  Sign out
                </button>
              </>
            ) : (
              <div className="space-y-2 pt-2">
                <Link
                  to="/login"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="block rounded-lg px-3 py-2 text-base font-medium text-gray-900 hover:bg-gray-50"
                >
                  Sign in
                </Link>
                <Link
                  to="/signup"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="block rounded-lg bg-primary-600 px-3 py-2 text-center text-base font-medium text-white hover:bg-primary-700"
                >
                  Sign up
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
