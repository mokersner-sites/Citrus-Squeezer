import { useCallback, useEffect, useState } from 'react';
import { OfflineIndicator } from './components/PWAInstallButton.tsx';
import { AdminDashboard } from './pages/AdminDashboard.tsx';
import { AdminLoginPage } from './pages/AdminLoginPage.tsx';
import { CustomerProductPage } from './pages/CustomerProductPage.tsx';
import { CustomerSellPage } from './pages/CustomerSellPage.tsx';
import { StorefrontPage } from './pages/StorefrontPage.tsx';
import { ThankYouPage } from './pages/ThankYouPage.tsx';

export default function App() {
  const [pathname, setPathname] = useState<string>(
    () => window.location.pathname || '/',
  );

  const navigate = useCallback((nextPath: string) => {
    const url = new URL(nextPath, window.location.origin);
    window.history.pushState({}, '', `${url.pathname}${url.search}${url.hash}`);
    setPathname(url.pathname);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  let page = <StorefrontPage onNavigate={navigate} />;

  if (pathname === '/thank-you') {
    page = <ThankYouPage onNavigate={navigate} />;
  } else if (pathname === '/admin/login') {
    page = <AdminLoginPage onNavigate={navigate} />;
  } else if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    page = <AdminDashboard onNavigate={navigate} />;
  } else if (pathname.startsWith('/p/')) {
    const slug = decodeURIComponent(pathname.slice('/p/'.length)).replace(/\/+$/, '');
    if (slug) {
      page = <CustomerProductPage slug={slug} onNavigate={navigate} />;
    }
  } else if (pathname.startsWith('/sell/')) {
    const slug = decodeURIComponent(pathname.slice('/sell/'.length)).replace(/\/+$/, '');
    if (slug) {
      page = <CustomerSellPage slug={slug} onNavigate={navigate} />;
    }
  }

  return (
    <>
      {page}
      <OfflineIndicator />
    </>
  );
}
