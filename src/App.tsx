import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User as FirebaseUser } from 'firebase/auth';
import { auth } from './lib/firebase';
import {
  fetchApprovedBooks,
  fetchBookById,
  fetchStoreSettings,
  fetchUserPurchases,
  fetchUserProfile,
} from './lib/api';
import {
  ADMIN_EMAIL,
  DEFAULT_COUNTRY_SETTINGS,
  DEFAULT_EXCHANGE_RATE,
  STARTER_OFFICIAL_BOOKS,
} from './lib/constants';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { AuthOnboardingModal } from './components/AuthOnboardingModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomePage } from './pages/HomePage';
import { BookPage } from './pages/BookPage';
import { LibraryPage } from './pages/LibraryPage';
import { CreatorDashboard } from './pages/CreatorDashboard';
import { WalletPreviewPage } from './pages/WalletPreviewPage';
import { AccountPage } from './pages/AccountPage';
import { ControlRoomPage } from './pages/ControlRoomPage';
import { NotFoundPage } from './pages/NotFoundPage';
import type {
  BookRecord,
  Country,
  CountrySetting,
  Currency,
  ExchangeRateSetting,
  PurchaseRecord,
  UserProfile,
} from './lib/types';

function readRoutePath(): string {
  return window.location.pathname || '/';
}

export default function App() {
  const [routePath, setRoutePath] = useState<string>(() => readRoutePath());

  // Auth state
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdminClaim, setIsAdminClaim] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  // Store settings & catalog
  const [countrySettings, setCountrySettings] = useState<Record<Country, CountrySetting>>({
    GH: { ...DEFAULT_COUNTRY_SETTINGS.GH },
    NG: { ...DEFAULT_COUNTRY_SETTINGS.NG },
  });
  const [exchangeRate, setExchangeRate] = useState<ExchangeRateSetting>({
    ...DEFAULT_EXCHANGE_RATE,
  });
  const [previewCurrency, setPreviewCurrency] = useState<Currency>('GHS');

  const [books, setBooks] = useState<BookRecord[]>([]);
  const [isPreviewCatalog, setIsPreviewCatalog] = useState(false);
  const [booksLoading, setBooksLoading] = useState(true);
  const [booksError, setBooksError] = useState('');

  // Active book detail & user purchases
  const [selectedBook, setSelectedBook] = useState<BookRecord | null>(null);
  const [bookLoading, setBookLoading] = useState(false);
  const [purchases, setPurchases] = useState<PurchaseRecord[]>([]);
  const [purchasesLoading, setPurchasesLoading] = useState(false);

  const navigate = useCallback((nextPath: string) => {
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setRoutePath(nextPath);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onPop = () => setRoutePath(readRoutePath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Auth readiness & profile listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setIsAdminClaim(false);
        setNeedsOnboarding(false);
        setPurchases([]);
        setAuthReady(true);
        return;
      }

      try {
        const tokenResult = await user.getIdTokenResult();
        setIsAdminClaim(tokenResult.claims.admin === true);
      } catch {
        setIsAdminClaim(false);
      }

      try {
        const existingProfile = await fetchUserProfile(user.uid);
        if (existingProfile) {
          setProfile(existingProfile);
          setNeedsOnboarding(false);
          setAuthModalOpen(false);
        } else {
          setProfile(null);
          setNeedsOnboarding(true);
        }
      } catch {
        setProfile(null);
        setNeedsOnboarding(true);
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  const loadSettings = useCallback(async () => {
    const data = await fetchStoreSettings();
    setCountrySettings(data.countrySettings);
    setExchangeRate(data.exchangeRate);
  }, []);

  const loadBooks = useCallback(async () => {
    setBooksLoading(true);
    setBooksError('');
    try {
      const liveBooks = await fetchApprovedBooks();
      if (liveBooks.length > 0) {
        setBooks(liveBooks);
        setIsPreviewCatalog(false);
      } else {
        // Show the official starter books cleanly when the live catalog has no approved books yet.
        setBooks(STARTER_OFFICIAL_BOOKS);
        setIsPreviewCatalog(true);
      }
    } catch {
      setBooks(STARTER_OFFICIAL_BOOKS);
      setIsPreviewCatalog(true);
    } finally {
      setBooksLoading(false);
    }
  }, []);

  const loadPurchases = useCallback(async () => {
    if (!authReady || !profile) return;
    setPurchasesLoading(true);
    try {
      const list = await fetchUserPurchases(profile.uid);
      setPurchases(list);
    } catch {
      setPurchases([]);
    } finally {
      setPurchasesLoading(false);
    }
  }, [authReady, profile]);

  useEffect(() => {
    void loadSettings();
    void loadBooks();
  }, [loadSettings, loadBooks]);

  useEffect(() => {
    void loadPurchases();
  }, [loadPurchases]);

  // Load book detail when route is /book/:id
  const activeBookId = useMemo(() => {
    const match = routePath.match(/^\/book\/([^/?#]+)$/);
    return match ? decodeURIComponent(match[1]) : null;
  }, [routePath]);

  useEffect(() => {
    if (!activeBookId) {
      setSelectedBook(null);
      return;
    }
    let active = true;
    const localMatch = books.find((b) => b.id === activeBookId) || null;
    if (localMatch) {
      setSelectedBook(localMatch);
      setBookLoading(false);
      return;
    }
    setBookLoading(true);
    void fetchBookById(activeBookId)
      .then((found) => {
        if (!active) return;
        setSelectedBook(
          found || STARTER_OFFICIAL_BOOKS.find((b) => b.id === activeBookId) || null
        );
      })
      .catch(() => {
        if (!active) return;
        setSelectedBook(STARTER_OFFICIAL_BOOKS.find((b) => b.id === activeBookId) || null);
      })
      .finally(() => {
        if (active) setBookLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeBookId, books]);

  const viewerCurrency: Currency = profile ? profile.currency : previewCurrency;
  const activeCountrySetting: CountrySetting = profile
    ? countrySettings[profile.country]
    : viewerCurrency === 'GHS'
      ? countrySettings.GH
      : countrySettings.NG;

  const isAdmin = Boolean(
    firebaseUser &&
      (isAdminClaim ||
        (firebaseUser.emailVerified &&
          firebaseUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()))
  );

  const handleSignOut = async () => {
    await signOut(auth);
    navigate('/');
  };

  const renderPage = () => {
    if (routePath === '/') {
      return (
        <HomePage
          books={books}
          loading={booksLoading}
          error={booksError}
          viewerCurrency={viewerCurrency}
          exchangeRate={exchangeRate}
          isPreviewCatalog={isPreviewCatalog}
          signedIn={Boolean(profile)}
          onSelectBook={(id) => navigate(`/book/${id}`)}
          onSwitchPreviewCurrency={setPreviewCurrency}
          onRetry={loadBooks}
        />
      );
    }

    if (activeBookId) {
      const purchased = purchases.find((p) => p.bookId === activeBookId) || null;
      return (
        <BookPage
          book={selectedBook}
          loading={bookLoading}
          viewerCurrency={viewerCurrency}
          exchangeRate={exchangeRate}
          profile={profile}
          alreadyPurchased={purchased}
          onBack={() => navigate('/')}
          onRequireAuth={() => setAuthModalOpen(true)}
          onPurchaseComplete={() => {
            void loadPurchases();
            void loadBooks();
          }}
        />
      );
    }

    if (routePath === '/library') {
      return (
        <LibraryPage
          profile={profile}
          purchases={purchases}
          loading={purchasesLoading}
          onOpenAuth={() => setAuthModalOpen(true)}
          onBrowse={() => navigate('/')}
          onSelectBook={(id) => navigate(`/book/${id}`)}
        />
      );
    }

    if (routePath === '/creator') {
      return (
        <CreatorDashboard
          profile={profile}
          countrySetting={activeCountrySetting}
          onOpenAuth={() => setAuthModalOpen(true)}
          onSelectBook={(id) => navigate(`/book/${id}`)}
          onBooksChanged={loadBooks}
        />
      );
    }

    if (routePath === '/wallet') {
      return (
        <WalletPreviewPage
          profile={profile}
          viewerCurrency={viewerCurrency}
          countrySetting={activeCountrySetting}
          onOpenAuth={() => setAuthModalOpen(true)}
        />
      );
    }

    if (routePath === '/account') {
      return (
        <AccountPage
          profile={profile}
          onOpenAuth={() => setAuthModalOpen(true)}
          onSignOut={handleSignOut}
          onProfileUpdated={setProfile}
        />
      );
    }

    // Secret hidden admin route — non-admins strictly receive NotFoundPage.
    if (routePath === '/control-room') {
      return (
        <ControlRoomPage
          isAdmin={isAdmin}
          profile={profile}
          countrySettings={countrySettings}
          exchangeRate={exchangeRate}
          onGoHome={() => navigate('/')}
          onSettingsUpdated={loadSettings}
          onBooksChanged={loadBooks}
        />
      );
    }

    return <NotFoundPage onGoHome={() => navigate('/')} />;
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#F7FAF9] pb-16 text-[#0B2F29] md:pb-6">
        <Header
          profile={profile}
          authSignedIn={Boolean(firebaseUser)}
          onNavigate={navigate}
          onOpenAuth={() => setAuthModalOpen(true)}
          onSignOut={handleSignOut}
        />

        <main>{renderPage()}</main>

        <BottomNav currentPath={routePath} onNavigate={navigate} />

        <AuthOnboardingModal
          open={authModalOpen}
          firebaseUser={firebaseUser}
          needsOnboarding={needsOnboarding}
          onClose={() => setAuthModalOpen(false)}
          onProfileCreated={(created) => {
            setProfile(created);
            setNeedsOnboarding(false);
            setAuthModalOpen(false);
          }}
        />
      </div>
    </ErrorBoundary>
  );
}
