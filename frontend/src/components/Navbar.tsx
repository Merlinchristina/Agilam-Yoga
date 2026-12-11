import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, X, CalendarCheck } from 'lucide-react';
import { AcademyLogo } from './AcademyLogo';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About' },
  { to: '/programs', label: 'Programs' },
  { to: '/founder', label: 'Founder' },
  { to: '/achievements', label: 'Achievements' },
  { to: '/gallery', label: 'Gallery' },
  { to: '/contact', label: 'Contact' },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-50 bg-[#075B32] text-[#FFF8E5] transition-shadow duration-300 ${
        scrolled ? 'shadow-lg shadow-[#075B32]/25' : 'border-b border-[#FFD34E]/25'
      }`}
    >
      <div className="flex w-full items-center justify-between px-4 py-2 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="group flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD34E] rounded-md"
          aria-label="Agilam Yoga Centre Home"
        >
          <AcademyLogo variant="header" />
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `rounded-full px-3.5 py-2 text-sm font-medium transition-colors duration-200 ${
                  isActive
                    ? 'bg-[#00843D] text-[#FFD34E] font-semibold'
                    : 'text-[#FFF8E5]/90 hover:bg-[#00843D]/60 hover:text-[#FFFFFF]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Desktop Primary CTA */}
        <div className="hidden items-center gap-3 lg:flex">
          <Link
            to="/book"
            className="inline-flex items-center gap-2 rounded-full bg-[#FFD34E] px-5 py-2.5 text-sm font-semibold tracking-wide text-[#075B32] shadow-sm transition-all duration-200 hover:bg-[#FFF8E5] hover:shadow-md"
          >
            <CalendarCheck className="h-4 w-4 text-[#00843D]" />
            <span>BOOK A CLASS</span>
          </Link>
        </div>

        {/* Mobile Hamburger */}
        <div className="flex items-center gap-2 lg:hidden">
          <Link
            to="/book"
            className="hidden rounded-full bg-[#FFD34E] px-3.5 py-2 text-xs font-semibold tracking-wide text-[#075B32] sm:inline-flex"
          >
            BOOK A CLASS
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-[#FFD34E]/35 bg-[#00843D]/70 text-[#FFF8E5] transition-colors hover:bg-[#00843D]"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
            className="overflow-hidden border-t border-[#FFD34E]/25 bg-[#075B32] lg:hidden"
            aria-label="Mobile Navigation"
          >
            <div className="space-y-1 px-4 py-4">
              {NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `flex min-h-11 items-center rounded-xl px-4 text-base font-medium transition-colors ${
                      isActive
                        ? 'bg-[#00843D] text-[#FFD34E] font-semibold'
                        : 'text-[#FFF8E5]/90 hover:bg-[#00843D]/60'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <div className="pt-3">
                <Link
                  to="/book"
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#FFD34E] px-5 py-3 text-sm font-semibold tracking-wider text-[#075B32]"
                >
                  <CalendarCheck className="h-4 w-4 text-[#00843D]" />
                  <span>BOOK A CLASS</span>
                </Link>
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
