import { useCallback, useEffect, useState } from 'react';
import { AdminDashboard } from './pages/AdminDashboard.tsx';
import { AdminLoginPage } from './pages/AdminLoginPage.tsx';
import { CustomerProductPage } from './pages/CustomerProductPage.tsx';
import { CustomerSellPage } from './pages/CustomerSellPage.tsx';
import { StorefrontPage } from './pages/StorefrontPage.tsx';
import { ThankYouPage } from './pages/ThankYouPage.tsx';

function normalizePathname(raw: string): string {
  const cleaned = raw.replace(/\/+$/, '');
  return cleaned || '/';
}

function scrollToHashIfPresent(hash: string) {
  const id = hash.replace(/^#/, '').trim();
  if (!id) return false;
  const target = document.getElementById(id);
  if (target) {
    target.scrollIntoView({ behavior: 'smooth' });
    return true;
  }
  return false;
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() =>
    normalizePathname(window.location.pathname || '/'),
  );

  const navigate = useCallback((nextPath: string) => {
    const url = new URL(nextPath, window.location.origin);
    const normalized = normalizePathname(url.pathname);
    window.history.pushState({}, '', `${normalized}${url.search}${url.hash}`);
    setPathname(normalized);

    if (url.hash) {
      window.setTimeout(() => {
        if (!scrollToHashIfPresent(url.hash)) {
          window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        }
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setPathname(normalizePathname(window.location.pathname || '/'));
      if (window.location.hash) {
        window.setTimeout(() => scrollToHashIfPresent(window.location.hash), 60);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (pathname === '/' && window.location.hash) {
      const timer = window.setTimeout(
        () => scrollToHashIfPresent(window.location.hash),
        120,
      );
      return () => window.clearTimeout(timer);
    }
  }, [pathname]);

  if (pathname === '/thank-you') {
    return <ThankYouPage onNavigate={navigate} />;
  }

  if (pathname === '/admin/login') {
    return <AdminLoginPage onNavigate={navigate} />;
  }

  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return <AdminDashboard onNavigate={navigate} />;
  }

  if (pathname.startsWith('/p/')) {
    const slug = decodeURIComponent(pathname.slice('/p/'.length)).replace(/\/+$/, '');
    if (slug) {
      return <CustomerProductPage slug={slug} onNavigate={navigate} />;
    }
  }

  if (pathname.startsWith('/sell/')) {
    const slug = decodeURIComponent(pathname.slice('/sell/'.length)).replace(/\/+$/, '');
    if (slug) {
      return <CustomerSellPage slug={slug} onNavigate={navigate} />;
    }
  }

  return <StorefrontPage onNavigate={navigate} />;
}
