import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
} from 'firebase/firestore';
import { Loader2, ShieldAlert } from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import { isLegacyBundledAsset } from './lib/editorialImages';
import {
  ALLOWED_ADMIN_EMAILS,
  DEFAULT_SITE_CONFIG,
  type GalleryItemData,
  type SiteConfigData,
} from './shared/validation';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { PhotoGallery } from './components/PhotoGallery';
import { BirthdayCakeWidget } from './components/BirthdayCakeWidget';
import { WishBoxSection } from './components/WishBoxSection';
import { GiftSection } from './components/GiftSection';
import { GiftConfirmationSection } from './components/GiftConfirmationSection';
import { Footer } from './components/Footer';
import { ConfettiCanvas, type ConfettiHandle } from './components/ConfettiCanvas';
import { BirthdayMusicPlayer } from './components/BirthdayMusicPlayer';
import { RevealOnScroll } from './components/RevealOnScroll';
import { ScrollProgressBar } from './components/ScrollProgressBar';
import { AdminLogin } from './components/admin/AdminLogin';
import { AdminDashboard } from './components/admin/AdminDashboard';

function isAdminPath(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.pathname === '/admin' || window.location.pathname.startsWith('/admin/');
}

function BirthdayApp() {
  const [routeIsAdmin, setRouteIsAdmin] = useState<boolean>(isAdminPath);
  const [siteConfig, setSiteConfig] = useState<SiteConfigData>(DEFAULT_SITE_CONFIG);
  const [galleryItems, setGalleryItems] = useState<GalleryItemData[]>([]);
  const [galleryLoading, setGalleryLoading] = useState<boolean>(true);
  const [isMusicMuted, setIsMusicMuted] = useState<boolean>(false);

  const confettiRef = useRef<ConfettiHandle | null>(null);

  const [authReady, setAuthReady] = useState<boolean>(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState<boolean>(false);
  const [checkingAdmin, setCheckingAdmin] = useState<boolean>(false);

  const fireConfetti = useCallback((intensity: 'gentle' | 'celebration' = 'celebration') => {
    confettiRef.current?.fire(intensity);
  }, []);

  useEffect(() => {
    if (routeIsAdmin) return;
    const timer = window.setTimeout(() => {
      confettiRef.current?.fire('gentle');
    }, 650);
    return () => window.clearTimeout(timer);
  }, [routeIsAdmin]);

  useEffect(() => {
    const onPopState = () => {
      setRouteIsAdmin(isAdminPath());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateTo = useCallback((path: '/' | '/admin') => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    document.body.style.overflow = '';
    document.documentElement.style.overflow = '';
    setRouteIsAdmin(path === '/admin');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    document.body.style.overflow = '';
    document.documentElement.style.overflow = '';
  }, [routeIsAdmin]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setIsAuthorizedAdmin(false);
      setCheckingAdmin(false);
      return;
    }

    let cancelled = false;
    const verifyRole = async () => {
      setCheckingAdmin(true);
      try {
        const emailMatches =
          user.emailVerified &&
          Boolean(user.email) &&
          ALLOWED_ADMIN_EMAILS.includes(
            user.email!.toLowerCase() as (typeof ALLOWED_ADMIN_EMAILS)[number]
          );
        if (emailMatches) {
          if (!cancelled) setIsAuthorizedAdmin(true);
          return;
        }
        const adminDoc = await getDoc(doc(db, 'admins', user.uid)).catch(() => null);
        if (!cancelled) {
          setIsAuthorizedAdmin(Boolean(adminDoc && adminDoc.exists()));
        }
      } finally {
        if (!cancelled) setCheckingAdmin(false);
      }
    };

    void verifyRole();
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  useEffect(() => {
    let cancelled = false;
    const loadPublicData = async () => {
      try {
        const configSnap = await getDoc(doc(db, 'site_config', 'main')).catch((err) => {
          handleFirestoreError(err, OperationType.GET, 'site_config/main');
        });
        if (!cancelled && configSnap && configSnap.exists()) {
          const d = configSnap.data();
          setSiteConfig({
            title: typeof d.title === 'string' && d.title ? d.title : DEFAULT_SITE_CONFIG.title,
            welcomeMessage:
              typeof d.welcomeMessage === 'string' && d.welcomeMessage
                ? d.welcomeMessage
                : DEFAULT_SITE_CONFIG.welcomeMessage,
            driveGalleryUrl:
              typeof d.driveGalleryUrl === 'string'
                ? d.driveGalleryUrl
                : DEFAULT_SITE_CONFIG.driveGalleryUrl,
            bankName:
              typeof d.bankName === 'string' && d.bankName
                ? d.bankName
                : DEFAULT_SITE_CONFIG.bankName,
            accountName:
              typeof d.accountName === 'string' && d.accountName
                ? d.accountName
                : DEFAULT_SITE_CONFIG.accountName,
            accountNumber:
              typeof d.accountNumber === 'string' && d.accountNumber
                ? d.accountNumber
                : DEFAULT_SITE_CONFIG.accountNumber,
            appreciationNote:
              typeof d.appreciationNote === 'string'
                ? d.appreciationNote
                : DEFAULT_SITE_CONFIG.appreciationNote,
            heroImage1Url:
              typeof d.heroImage1Url === 'string' && !isLegacyBundledAsset(d.heroImage1Url)
                ? d.heroImage1Url
                : '',
            heroImage2Url:
              typeof d.heroImage2Url === 'string' && !isLegacyBundledAsset(d.heroImage2Url)
                ? d.heroImage2Url
                : '',
          });
        }
      } catch {
        // Keep safe default config without any bundled placeholder photos.
      }

      try {
        const gallerySnap = await getDocs(
          query(collection(db, 'gallery_images'), orderBy('position', 'asc'), limit(50))
        ).catch((err) => {
          handleFirestoreError(err, OperationType.LIST, 'gallery_images');
        });
        if (!cancelled && gallerySnap && !gallerySnap.empty) {
          const loaded: GalleryItemData[] = gallerySnap.docs.map((snap) => {
            const d = snap.data();
            return {
              id: snap.id,
              imageUrl: typeof d.imageUrl === 'string' ? d.imageUrl : '',
              originalUrl: typeof d.originalUrl === 'string' ? d.originalUrl : '',
              altText: typeof d.altText === 'string' ? d.altText : 'Birthday photograph',
              position: typeof d.position === 'number' ? d.position : 0,
            };
          });
          setGalleryItems(
            loaded.filter(
              (item) => Boolean(item.imageUrl) && !isLegacyBundledAsset(item.imageUrl)
            )
          );
        }
      } catch {
        // Leave gallery empty so blurred loading placeholders show instead of random images.
      } finally {
        if (!cancelled) setGalleryLoading(false);
      }
    };

    void loadPublicData();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.title = routeIsAdmin
      ? `Admin Dashboard — ${siteConfig.title}`
      : `${siteConfig.title} — Elizabeth's Birthday Keepsake`;
  }, [routeIsAdmin, siteConfig.title]);

  if (routeIsAdmin) {
    if (!authReady || checkingAdmin) {
      return (
        <div className="min-h-screen bg-[#FDF9F5] text-[#2A1E24] flex items-center justify-center">
          <div className="flex items-center gap-3 text-sm text-[#6E5B65]">
            <Loader2 className="w-4 h-4 animate-spin text-[#5B2358]" aria-hidden="true" />
            <span>Verifying access...</span>
          </div>
        </div>
      );
    }

    if (!user) {
      return <AdminLogin onBackToSite={() => navigateTo('/')} />;
    }

    if (!isAuthorizedAdmin) {
      return (
        <div className="min-h-screen bg-[#FDF9F5] text-[#2A1E24] flex items-center justify-center px-5">
          <div className="max-w-md w-full border border-[#C89B3C]/60 bg-[#FFFFFF] p-8 text-center">
            <ShieldAlert className="w-7 h-7 text-[#5B2358] mx-auto mb-4" aria-hidden="true" />
            <h1 className="font-editorial text-3xl font-semibold text-[#5B2358]">
              Access Restricted
            </h1>
            <p className="mt-3 text-sm text-[#6E5B65] leading-relaxed">
              The account <span className="font-medium text-[#2A1E24]">{user.email}</span> is not
              authorized to view Elizabeth&apos;s private submissions.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => void signOut(auth)}
                className="w-full sm:w-auto px-5 py-2.5 text-xs font-medium bg-[#5B2358] text-[#FDF9F5] cursor-pointer"
              >
                Sign Out
              </button>
              <button
                type="button"
                onClick={() => navigateTo('/')}
                className="w-full sm:w-auto px-5 py-2.5 text-xs font-medium border border-[#C89B3C] text-[#5B2358] cursor-pointer"
              >
                Return to Website
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <AdminDashboard
        user={user}
        siteConfig={siteConfig}
        onSiteConfigUpdated={setSiteConfig}
        onGalleryUpdated={setGalleryItems}
        onBackToSite={() => navigateTo('/')}
      />
    );
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-[#FDF9F5] text-[#2A1E24] flex flex-col">
      <ConfettiCanvas ref={confettiRef} />
      <Navbar
        title={siteConfig.title}
        isMuted={isMusicMuted}
        onToggleMute={() => setIsMusicMuted((prev) => !prev)}
      />
      <ScrollProgressBar />

      <main className="flex-1 pt-14 sm:pt-16">
        <HeroSection
          title={siteConfig.title}
          welcomeMessage={siteConfig.welcomeMessage}
          driveGalleryUrl={siteConfig.driveGalleryUrl}
          onCelebrate={() => fireConfetti('celebration')}
        />

        <RevealOnScroll parallaxStrength={22}>
          <PhotoGallery
            items={galleryItems}
            driveGalleryUrl={siteConfig.driveGalleryUrl}
            loading={galleryLoading}
          />
        </RevealOnScroll>

        <div id="cake" className="scroll-mt-16">
          <RevealOnScroll parallaxStrength={28}>
            <BirthdayCakeWidget onWishMade={() => fireConfetti('celebration')} />
          </RevealOnScroll>
        </div>

        <RevealOnScroll parallaxStrength={24}>
          <WishBoxSection onSuccess={() => fireConfetti('celebration')} />
        </RevealOnScroll>

        <RevealOnScroll parallaxStrength={24}>
          <GiftSection config={siteConfig} onCopied={() => fireConfetti('gentle')} />
        </RevealOnScroll>

        <RevealOnScroll parallaxStrength={20}>
          <GiftConfirmationSection onSuccess={() => fireConfetti('celebration')} />
        </RevealOnScroll>
      </main>

      <Footer
        title={siteConfig.title}
        driveGalleryUrl={siteConfig.driveGalleryUrl}
      />

      <BirthdayMusicPlayer active={!routeIsAdmin} muted={isMusicMuted} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BirthdayApp />
    </ErrorBoundary>
  );
}
