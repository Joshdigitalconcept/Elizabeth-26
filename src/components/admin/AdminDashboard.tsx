import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { signOut, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  LogOut,
  RefreshCw,
  Share2,
  Trash2,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { isLegacyBundledAsset } from '../../lib/editorialImages';
import {
  isSafeHttpsDriveUrl,
  sanitizePlainText,
  VALIDATION_LIMITS,
  type GalleryItemData,
  type SiteConfigData,
} from '../../shared/validation';
import { SafeImage } from '../SafeImage';
import { WishShareModal } from './WishShareModal';

type AdminTab = 'wishes' | 'gifts' | 'gallery' | 'settings';
type WishFilter = 'all' | 'unviewed' | 'named' | 'anonymous';
type SortOrder = 'newest' | 'oldest';

const VIEWED_WISHES_STORAGE_KEY = 'elizabeth_viewed_wishes_v1';

function readLocalViewedIds(): Set<string> {
  try {
    const raw = window.localStorage.getItem(VIEWED_WISHES_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((x) => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function writeLocalViewedIds(ids: Set<string>): void {
  try {
    window.localStorage.setItem(VIEWED_WISHES_STORAGE_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

interface WishRecord {
  id: string;
  name: string;
  message: string;
  isAnonymous: boolean;
  viewed: boolean;
  createdAtMs: number;
}

interface GiftRecord {
  id: string;
  name: string;
  amount: string;
  message: string;
  isAnonymous: boolean;
  createdAtMs: number;
}

interface AdminDashboardProps {
  user: User;
  siteConfig: SiteConfigData;
  onSiteConfigUpdated: (config: SiteConfigData) => void;
  onGalleryUpdated: (items: GalleryItemData[]) => void;
  onBackToSite: () => void;
}

function formatTimestamp(ms: number): string {
  if (!ms) return 'Just now';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return 'Recent';
  }
}

function timestampToMs(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'object' && 'toMillis' in (value as Timestamp)) {
    return (value as Timestamp).toMillis();
  }
  return 0;
}

export function AdminDashboard({
  user,
  siteConfig,
  onSiteConfigUpdated,
  onGalleryUpdated,
  onBackToSite,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('wishes');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [wishes, setWishes] = useState<WishRecord[]>([]);
  const [gifts, setGifts] = useState<GiftRecord[]>([]);
  const [gallery, setGallery] = useState<GalleryItemData[]>([]);

  const [wishFilter, setWishFilter] = useState<WishFilter>('all');
  const [wishSort, setWishSort] = useState<SortOrder>('newest');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedWishForShare, setSelectedWishForShare] = useState<WishRecord | null>(null);

  // Gallery upload state
  const [imgbbConfigured, setImgbbConfigured] = useState<boolean | null>(null);
  const [uploadAltText, setUploadAltText] = useState('');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [directImageUrl, setDirectImageUrl] = useState('');
  const [directAltText, setDirectAltText] = useState('');
  const [addingByUrl, setAddingByUrl] = useState(false);

  // Settings form state
  const [settingsDraft, setSettingsDraft] = useState<SiteConfigData>(siteConfig);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsNotice, setSettingsNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  useEffect(() => {
    setSettingsDraft(siteConfig);
  }, [siteConfig]);

  const fetchAllData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setLoadError(null);

    try {
      const wishesPromise = getDocs(
        query(collection(db, 'birthday_wishes'), orderBy('createdAt', 'desc'), limit(200))
      ).catch((err) => handleFirestoreError(err, OperationType.LIST, 'birthday_wishes'));

      const giftsPromise = getDocs(
        query(collection(db, 'gift_confirmations'), orderBy('createdAt', 'desc'), limit(200))
      ).catch((err) => handleFirestoreError(err, OperationType.LIST, 'gift_confirmations'));

      const galleryPromise = getDocs(
        query(collection(db, 'gallery_images'), orderBy('position', 'asc'), limit(100))
      ).catch((err) => handleFirestoreError(err, OperationType.LIST, 'gallery_images'));

      const [wishesSnap, giftsSnap, gallerySnap] = await Promise.all([
        wishesPromise,
        giftsPromise,
        galleryPromise,
      ]);

      const localViewed = readLocalViewedIds();
      const nextWishes: WishRecord[] = wishesSnap.docs.map((d) => {
        const data = d.data();
        const remoteViewed = typeof data.viewed === 'boolean' ? data.viewed : undefined;
        return {
          id: d.id,
          name: typeof data.name === 'string' ? data.name : 'Anonymous',
          message: typeof data.message === 'string' ? data.message : '',
          isAnonymous: Boolean(data.isAnonymous),
          viewed: remoteViewed !== undefined ? remoteViewed : localViewed.has(d.id),
          createdAtMs: timestampToMs(data.createdAt),
        };
      });

      const nextGifts: GiftRecord[] = giftsSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: typeof data.name === 'string' ? data.name : 'Anonymous',
          amount: typeof data.amount === 'string' ? data.amount : '',
          message: typeof data.message === 'string' ? data.message : '',
          isAnonymous: Boolean(data.isAnonymous),
          createdAtMs: timestampToMs(data.createdAt),
        };
      });

      const nextGallery: GalleryItemData[] = gallerySnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : '',
          originalUrl: typeof data.originalUrl === 'string' ? data.originalUrl : '',
          altText: typeof data.altText === 'string' ? data.altText : 'Birthday photograph',
          position: typeof data.position === 'number' ? data.position : 0,
        };
      });

      const filteredGallery = nextGallery.filter(
        (item) => Boolean(item.imageUrl) && !isLegacyBundledAsset(item.imageUrl)
      );
      setWishes(nextWishes);
      setGifts(nextGifts);
      setGallery(filteredGallery);
      onGalleryUpdated(filteredGallery);
    } catch {
      setLoadError(
        'Could not load dashboard records. Verify that your administrator account has Firestore permissions.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [onGalleryUpdated]);

  useEffect(() => {
    void fetchAllData();
    fetch('/api/config-status')
      .then((res) => res.json())
      .then((json: { imgbbConfigured?: boolean }) => {
        setImgbbConfigured(Boolean(json.imgbbConfigured));
      })
      .catch(() => setImgbbConfigured(false));
  }, [fetchAllData]);

  const metrics = useMemo(() => {
    const anonymousWishes = wishes.filter((w) => w.isAnonymous).length;
    const namedWishes = wishes.length - anonymousWishes;
    const unviewedWishes = wishes.filter((w) => !w.viewed).length;
    return {
      totalWishes: wishes.length,
      totalGifts: gifts.length,
      namedWishes,
      anonymousWishes,
      unviewedWishes,
    };
  }, [wishes, gifts]);

  const filteredWishes = useMemo(() => {
    const subset = wishes.filter((w) => {
      if (wishFilter === 'unviewed') return !w.viewed;
      if (wishFilter === 'anonymous') return w.isAnonymous;
      if (wishFilter === 'named') return !w.isAnonymous;
      return true;
    });
    return [...subset].sort((a, b) =>
      wishSort === 'newest' ? b.createdAtMs - a.createdAtMs : a.createdAtMs - b.createdAtMs
    );
  }, [wishes, wishFilter, wishSort]);

  const setWishViewed = useCallback(async (wishId: string, viewed: boolean) => {
    // Optimistically update UI & local cache immediately.
    setWishes((prev) =>
      prev.map((item) => (item.id === wishId ? { ...item, viewed } : item))
    );
    const localViewed = readLocalViewedIds();
    if (viewed) localViewed.add(wishId);
    else localViewed.delete(wishId);
    writeLocalViewedIds(localViewed);

    try {
      await updateDoc(doc(db, 'birthday_wishes', wishId), { viewed });
    } catch {
      // Local cache preserves viewed state even if rules haven't deployed yet or network drops.
    }
  }, []);

  const handleOpenWish = useCallback(
    (wish: WishRecord) => {
      setSelectedWishForShare(wish);
      if (!wish.viewed) {
        void setWishViewed(wish.id, true);
      }
    },
    [setWishViewed]
  );

  const handleDeleteWish = async (wishId: string) => {
    setDeletingId(wishId);
    try {
      await deleteDoc(doc(db, 'birthday_wishes', wishId)).catch((err) =>
        handleFirestoreError(err, OperationType.DELETE, `birthday_wishes/${wishId}`)
      );
      setWishes((prev) => prev.filter((item) => item.id !== wishId));
      const localViewed = readLocalViewedIds();
      if (localViewed.delete(wishId)) writeLocalViewedIds(localViewed);
      setConfirmDeleteId(null);
    } catch {
      setLoadError('Failed to delete birthday wish.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteGift = async (giftId: string) => {
    setDeletingId(giftId);
    try {
      await deleteDoc(doc(db, 'gift_confirmations', giftId)).catch((err) =>
        handleFirestoreError(err, OperationType.DELETE, `gift_confirmations/${giftId}`)
      );
      setGifts((prev) => prev.filter((item) => item.id !== giftId));
      setConfirmDeleteId(null);
    } catch {
      setLoadError('Failed to delete gift confirmation.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setUploadNotice(null);
    if (!file) {
      setUploadFile(null);
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      setUploadNotice({ type: 'err', text: 'Please select a JPEG, PNG, WebP, or GIF image.' });
      setUploadFile(null);
      return;
    }
    if (file.size > 5.5 * 1024 * 1024) {
      setUploadNotice({ type: 'err', text: 'Please keep uploads under 5.5 MB.' });
      setUploadFile(null);
      return;
    }
    setUploadFile(file);
  };

  const handleUploadPhoto = async (e: FormEvent) => {
    e.preventDefault();
    if (!uploadFile || uploading) return;

    const cleanAlt = sanitizePlainText(uploadAltText, VALIDATION_LIMITS.ALT_TEXT_MAX);
    if (!cleanAlt) {
      setUploadNotice({ type: 'err', text: 'Please enter a short caption or description.' });
      return;
    }

    setUploading(true);
    setUploadNotice(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Could not read file'));
        reader.readAsDataURL(uploadFile);
      });

      const idToken = await user.getIdToken();
      const resp = await fetch('/api/upload-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          imageBase64: dataUrl,
          filename: uploadFile.name,
        }),
      });

      const json = (await resp.json().catch(() => ({}))) as {
        imageUrl?: string;
        originalUrl?: string;
        error?: string;
      };

      if (!resp.ok || !json.imageUrl || !json.originalUrl) {
        setUploadNotice({
          type: 'err',
          text: json.error || 'Upload failed. Please verify ImgBB configuration.',
        });
        return;
      }

      const nextPosition =
        gallery.length > 0 ? Math.max(...gallery.map((g) => g.position)) + 1 : 1;

      const docRef = await addDoc(collection(db, 'gallery_images'), {
        imageUrl: json.imageUrl,
        originalUrl: json.originalUrl,
        altText: cleanAlt,
        position: nextPosition,
        createdAt: serverTimestamp(),
      }).catch((err) => handleFirestoreError(err, OperationType.CREATE, 'gallery_images'));

      const nextItem: GalleryItemData = {
        id: docRef.id,
        imageUrl: json.imageUrl,
        originalUrl: json.originalUrl,
        altText: cleanAlt,
        position: nextPosition,
      };
      const updated = [...gallery, nextItem].sort((a, b) => a.position - b.position);
      setGallery(updated);
      onGalleryUpdated(updated);
      setUploadAltText('');
      setUploadFile(null);
      setUploadNotice({ type: 'ok', text: 'Photograph uploaded and added to the carousel.' });
    } catch {
      setUploadNotice({
        type: 'err',
        text: 'Unable to upload photograph right now. Please try again.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleAddPhotoByUrl = async (e: FormEvent) => {
    e.preventDefault();
    if (addingByUrl) return;
    setUploadNotice(null);

    const cleanUrl = sanitizePlainText(directImageUrl, VALIDATION_LIMITS.URL_MAX);
    const cleanAlt = sanitizePlainText(directAltText, VALIDATION_LIMITS.ALT_TEXT_MAX);

    if (!cleanUrl || !isSafeHttpsDriveUrl(cleanUrl)) {
      setUploadNotice({
        type: 'err',
        text: 'Please paste a valid https:// direct image URL (for example from i.ibb.co).',
      });
      return;
    }
    if (!cleanAlt) {
      setUploadNotice({ type: 'err', text: 'Please enter a short caption for this photograph.' });
      return;
    }

    setAddingByUrl(true);
    try {
      const nextPosition =
        gallery.length > 0 ? Math.max(...gallery.map((g) => g.position)) + 1 : 1;

      const docRef = await addDoc(collection(db, 'gallery_images'), {
        imageUrl: cleanUrl,
        originalUrl: cleanUrl,
        altText: cleanAlt,
        position: nextPosition,
        createdAt: serverTimestamp(),
      }).catch((err) => handleFirestoreError(err, OperationType.CREATE, 'gallery_images'));

      const nextItem: GalleryItemData = {
        id: docRef.id,
        imageUrl: cleanUrl,
        originalUrl: cleanUrl,
        altText: cleanAlt,
        position: nextPosition,
      };
      const updated = [...gallery, nextItem].sort((a, b) => a.position - b.position);
      setGallery(updated);
      onGalleryUpdated(updated);
      setDirectImageUrl('');
      setDirectAltText('');
      setUploadNotice({ type: 'ok', text: 'Photograph added to the carousel.' });
    } catch {
      setUploadNotice({ type: 'err', text: 'Could not save this photograph URL.' });
    } finally {
      setAddingByUrl(false);
    }
  };

  const handleMoveGalleryItem = async (index: number, direction: 'up' | 'down') => {
    const swapIndex = direction === 'up' ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= gallery.length) return;

    const current = gallery[index];
    const target = gallery[swapIndex];
    try {
      await Promise.all([
        updateDoc(doc(db, 'gallery_images', current.id), { position: target.position }).catch(
          (err) => handleFirestoreError(err, OperationType.UPDATE, `gallery_images/${current.id}`)
        ),
        updateDoc(doc(db, 'gallery_images', target.id), { position: current.position }).catch(
          (err) => handleFirestoreError(err, OperationType.UPDATE, `gallery_images/${target.id}`)
        ),
      ]);

      const next = [...gallery];
      next[index] = { ...target, position: current.position };
      next[swapIndex] = { ...current, position: target.position };
      next.sort((a, b) => a.position - b.position);
      setGallery(next);
      onGalleryUpdated(next);
    } catch {
      setUploadNotice({ type: 'err', text: 'Could not reorder gallery images.' });
    }
  };

  const handleDeleteGalleryItem = async (imageId: string) => {
    setDeletingId(imageId);
    try {
      await deleteDoc(doc(db, 'gallery_images', imageId)).catch((err) =>
        handleFirestoreError(err, OperationType.DELETE, `gallery_images/${imageId}`)
      );
      const next = gallery.filter((g) => g.id !== imageId);
      setGallery(next);
      onGalleryUpdated(next);
      setConfirmDeleteId(null);
    } catch {
      setUploadNotice({ type: 'err', text: 'Failed to remove gallery image.' });
    } finally {
      setDeletingId(null);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (savingSettings) return;
    setSettingsNotice(null);

    const payload: SiteConfigData = {
      title: sanitizePlainText(settingsDraft.title, VALIDATION_LIMITS.TITLE_MAX),
      welcomeMessage: sanitizePlainText(
        settingsDraft.welcomeMessage,
        VALIDATION_LIMITS.WELCOME_MAX
      ),
      driveGalleryUrl: sanitizePlainText(settingsDraft.driveGalleryUrl, VALIDATION_LIMITS.URL_MAX),
      bankName: sanitizePlainText(settingsDraft.bankName, VALIDATION_LIMITS.BANK_NAME_MAX),
      accountName: sanitizePlainText(
        settingsDraft.accountName,
        VALIDATION_LIMITS.ACCOUNT_NAME_MAX
      ),
      accountNumber: sanitizePlainText(
        settingsDraft.accountNumber,
        VALIDATION_LIMITS.ACCOUNT_NUMBER_MAX
      ),
      appreciationNote: sanitizePlainText(
        settingsDraft.appreciationNote,
        VALIDATION_LIMITS.APPRECIATION_MAX
      ),
      heroImage1Url: sanitizePlainText(settingsDraft.heroImage1Url || '', VALIDATION_LIMITS.URL_MAX),
      heroImage2Url: sanitizePlainText(settingsDraft.heroImage2Url || '', VALIDATION_LIMITS.URL_MAX),
    };

    if (!payload.title || !payload.welcomeMessage) {
      setSettingsNotice({ type: 'err', text: 'Title and welcome message are required.' });
      return;
    }
    if (payload.driveGalleryUrl && !isSafeHttpsDriveUrl(payload.driveGalleryUrl)) {
      setSettingsNotice({
        type: 'err',
        text: 'Please enter a valid https:// Google Drive folder URL.',
      });
      return;
    }
    if (
      !payload.bankName ||
      !payload.accountName ||
      payload.accountNumber.length < VALIDATION_LIMITS.ACCOUNT_NUMBER_MIN
    ) {
      setSettingsNotice({
        type: 'err',
        text: 'Please provide valid bank name, account name, and account number.',
      });
      return;
    }

    setSavingSettings(true);
    try {
      await setDoc(doc(db, 'site_config', 'main'), {
        ...payload,
        updatedAt: serverTimestamp(),
      }).catch((err) => handleFirestoreError(err, OperationType.WRITE, 'site_config/main'));
      onSiteConfigUpdated(payload);
      setSettingsNotice({ type: 'ok', text: 'Website details saved and updated live.' });
    } catch {
      setSettingsNotice({ type: 'err', text: 'Failed to save website settings.' });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSetHeroPortrait = async (slot: 1 | 2, url: string) => {
    setUploadNotice(null);
    const updatedConfig: SiteConfigData = {
      ...siteConfig,
      heroImage1Url: slot === 1 ? url : siteConfig.heroImage1Url || '',
      heroImage2Url: slot === 2 ? url : siteConfig.heroImage2Url || '',
    };
    try {
      await setDoc(doc(db, 'site_config', 'main'), {
        ...updatedConfig,
        updatedAt: serverTimestamp(),
      }).catch((err) => handleFirestoreError(err, OperationType.WRITE, 'site_config/main'));
      onSiteConfigUpdated(updatedConfig);
      setSettingsDraft(updatedConfig);
      setUploadNotice({
        type: 'ok',
        text: `Updated featured Hero Portrait ${slot} on the homepage.`,
      });
    } catch {
      setUploadNotice({
        type: 'err',
        text: `Could not update Hero Portrait ${slot}.`,
      });
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  return (
    <div className="min-h-screen bg-[#FDF9F5] text-[#2A1E24]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#FDF9F5]/95 backdrop-blur-sm border-b border-[#E6DCE6]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <span className="font-editorial text-xl sm:text-2xl font-medium tracking-tight truncate">
              {siteConfig.title}
            </span>
            <span className="hidden sm:inline text-xs text-[#6E5B65] whitespace-nowrap">
              · Dashboard
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onBackToSite}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#6E5B65] hover:text-[#2A1E24] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Public Site</span>
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-[#E6DCE6] text-[#2A1E24] hover:border-[#2A1E24] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-5 sm:px-8 py-10 sm:py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#E6DCE6]">
          <div>
            <p className="text-xs tracking-[0.16em] uppercase text-[#6E5B65]">
              Private Keepsake Administration
            </p>
            <h1 className="mt-2 font-editorial text-3xl sm:text-4xl font-medium text-[#2A1E24]">
              Elizabeth&apos;s Birthday Dashboard
            </h1>
            <p className="mt-1 text-xs text-[#6E5B65]">Signed in as {user.email}</p>
          </div>

          <button
            type="button"
            onClick={() => void fetchAllData(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium border border-[#E6DCE6] bg-[#F6EFF6] text-[#2A1E24] hover:border-[#5B2358] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Overview KPI Strip */}
        <section
          aria-label="Dashboard overview metrics"
          className="grid grid-cols-2 lg:grid-cols-4 border-b border-[#E6DCE6] divide-y lg:divide-y-0 lg:divide-x divide-[#E6DCE6]"
        >
          {[
            { label: 'Total Birthday Wishes', value: metrics.totalWishes },
            { label: 'Total Gift Confirmations', value: metrics.totalGifts },
            { label: 'Named Wishes', value: metrics.namedWishes },
            { label: 'Anonymous Wishes', value: metrics.anonymousWishes },
          ].map((stat) => (
            <div key={stat.label} className="py-6 px-4 first:pl-0 lg:first:pl-0">
              <p className="text-xs text-[#6E5B65]">{stat.label}</p>
              <p className="mt-2 font-editorial text-4xl font-medium text-[#2A1E24] tabular-nums">
                {loading ? '—' : stat.value}
              </p>
            </div>
          ))}
        </section>

        {loadError && (
          <div
            role="alert"
            className="mt-6 border border-[#7C2D12]/30 bg-[#FEF2F2] text-[#7C2D12] px-4 py-3 text-sm"
          >
            {loadError}
          </div>
        )}

        {/* Section Tabs */}
        <div className="mt-8 flex items-center gap-1 p-1 bg-[#F6EFF6] border border-[#E6DCE6] overflow-x-auto w-full sm:w-fit">
          {(
            [
              { id: 'wishes', label: 'Birthday Wishes' },
              { id: 'gifts', label: 'Gift Confirmations' },
              { id: 'gallery', label: 'Gallery Manager' },
              { id: 'settings', label: 'Site Details' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setConfirmDeleteId(null);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#FDF9F5] text-[#2A1E24] border border-[#E6DCE6]'
                  : 'text-[#6E5B65] hover:text-[#2A1E24] border border-transparent'
              }`}
            >
              <span>{tab.label}</span>
              {tab.id === 'wishes' && metrics.unviewedWishes > 0 && (
                <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-semibold tabular-nums bg-[#5B2358] text-[#FDF9F5]">
                  {metrics.unviewedWishes}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Tab 1: Birthday Wishes */}
        {activeTab === 'wishes' && (
          <section className="mt-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E6DCE6]">
              <div className="flex items-center gap-1 p-1 bg-[#F6EFF6] border border-[#E6DCE6] w-fit overflow-x-auto max-w-full">
                {(
                  [
                    { id: 'all', label: 'All' },
                    {
                      id: 'unviewed',
                      label:
                        metrics.unviewedWishes > 0
                          ? `Unviewed (${metrics.unviewedWishes})`
                          : 'Unviewed',
                    },
                    { id: 'named', label: 'Named' },
                    { id: 'anonymous', label: 'Anonymous' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setWishFilter(f.id)}
                    className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      wishFilter === f.id
                        ? 'bg-[#5B2358] text-[#FDF9F5]'
                        : 'text-[#6E5B65] hover:text-[#2A1E24]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3">
                <label htmlFor="wish-sort" className="text-xs text-[#6E5B65]">
                  Sort by
                </label>
                <select
                  id="wish-sort"
                  value={wishSort}
                  onChange={(e) => setWishSort(e.target.value as SortOrder)}
                  className="bg-[#FDF9F5] border border-[#E6DCE6] px-3 py-2 text-xs text-[#2A1E24] focus:outline-none focus:border-[#5B2358]"
                >
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="py-12 text-center text-sm text-[#6E5B65]">Loading wishes...</div>
            ) : filteredWishes.length === 0 ? (
              <div className="py-14 text-center border-b border-[#E6DCE6]">
                <p className="font-editorial text-2xl text-[#2A1E24]">No birthday wishes yet</p>
                <p className="mt-2 text-sm text-[#6E5B65]">
                  {wishFilter === 'all'
                    ? 'When friends and family leave notes, they will appear here privately.'
                    : 'No wishes match the selected filter.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3 mt-4">
                <p className="text-xs text-[#6E5B65]">
                  Tap any birthday wish to open it as a shareable image card and mark it as viewed.
                </p>
                <ul className="space-y-3">
                  {filteredWishes.map((wish) => {
                    const isNew = !wish.viewed;
                    return (
                      <li
                        key={wish.id}
                        className={`group p-4 sm:p-5 flex flex-col sm:flex-row gap-4 justify-between transition-all cursor-pointer border ${
                          isNew
                            ? 'bg-[#FFFFFF] border-[#C89B3C]/65 border-l-4 border-l-[#5B2358] shadow-[0_8px_24px_rgba(91,35,88,0.08)] hover:border-[#C89B3C]'
                            : 'bg-[#F6EFF6]/50 border-[#E6DCE6] hover:bg-[#F6EFF6]/80'
                        }`}
                        onClick={() => handleOpenWish(wish)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleOpenWish(wish);
                          }
                        }}
                        aria-label={`Open shareable image card for ${isNew ? 'unviewed ' : ''}wish from ${
                          wish.isAnonymous ? 'Anonymous' : wish.name
                        }`}
                      >
                        <div className="min-w-0 max-w-2xl">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E5B65]">
                            {isNew ? (
                              <span className="inline-flex items-center gap-1.5 text-[10px] tracking-[0.14em] uppercase font-semibold text-[#5B2358]">
                                <span
                                  className="w-2 h-2 rounded-full bg-[#C89B3C]"
                                  aria-hidden="true"
                                />
                                New
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] tracking-[0.12em] uppercase text-[#6E5B65]">
                                <Check className="w-3 h-3 text-[#C89B3C]" aria-hidden="true" />
                                Viewed
                              </span>
                            )}
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                isNew ? 'font-semibold text-[#2A1E24]' : 'font-medium text-[#4E3D47]'
                              }
                            >
                              {wish.isAnonymous ? 'Anonymous' : wish.name}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {formatTimestamp(wish.createdAtMs)}
                            </span>
                          </div>
                          <p
                            className={`mt-2 text-[15px] leading-relaxed whitespace-pre-wrap break-words ${
                              isNew ? 'text-[#2A1E24] font-medium' : 'text-[#6E5B65]'
                            }`}
                          >
                            {wish.message}
                          </p>
                        </div>

                        <div
                          className="flex flex-wrap items-start gap-2 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => void setWishViewed(wish.id, !wish.viewed)}
                            aria-label={
                              wish.viewed ? 'Mark wish as unviewed' : 'Mark wish as viewed'
                            }
                            title={wish.viewed ? 'Mark as unviewed' : 'Mark as viewed'}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#6E5B65] hover:text-[#5B2358] border border-transparent hover:border-[#E6DCE6] bg-transparent hover:bg-[#FDF9F5] transition-colors cursor-pointer"
                          >
                            {wish.viewed ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Unread</span>
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5 text-[#5B2358]" aria-hidden="true" />
                                <span>Mark read</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenWish(wish)}
                            aria-label="Open wish as shareable image card"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#C89B3C]/65 bg-[#FFFFFF] text-[#5B2358] hover:bg-[#5B2358] hover:text-[#FDF9F5] transition-colors cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Share</span>
                          </button>

                          {confirmDeleteId === wish.id ? (
                            <>
                              <button
                                type="button"
                                disabled={deletingId === wish.id}
                                onClick={() => void handleDeleteWish(wish.id)}
                                className="px-3 py-1.5 text-xs font-medium bg-[#7C2D12] text-white hover:bg-[#5F220D] cursor-pointer disabled:opacity-60"
                              >
                                {deletingId === wish.id ? 'Deleting...' : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-3 py-1.5 text-xs font-medium border border-[#E6DCE6] text-[#2A1E24] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(wish.id)}
                              aria-label="Delete birthday wish"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#6E5B65] hover:text-[#7C2D12] border border-transparent hover:border-[#E6DCE6] transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* Tab 2: Gift Confirmations */}
        {activeTab === 'gifts' && (
          <section className="mt-8">
            <div className="pb-5 border-b border-[#E6DCE6]">
              <p className="text-xs text-[#6E5B65]">
                All gift confirmations are self-reported keepsake notes submitted by visitors.
              </p>
            </div>

            {loading ? (
              <div className="py-12 text-center text-sm text-[#6E5B65]">
                Loading gift confirmations...
              </div>
            ) : gifts.length === 0 ? (
              <div className="py-14 text-center border-b border-[#E6DCE6]">
                <p className="font-editorial text-2xl text-[#2A1E24]">No gift confirmations yet</p>
                <p className="mt-2 text-sm text-[#6E5B65]">
                  Gift notes submitted through the Gift Confirmation form will appear here.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#E6DCE6]">
                {gifts.map((gift) => (
                  <li key={gift.id} className="py-6 flex flex-col sm:flex-row gap-4 justify-between">
                    <div className="min-w-0 max-w-2xl">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E5B65]">
                        <span className="font-medium text-[#2A1E24]">
                          {gift.isAnonymous ? 'Anonymous' : gift.name}
                        </span>
                        {gift.amount && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-tabular text-[#5B2358] font-medium">
                              {gift.amount}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatTimestamp(gift.createdAtMs)}</span>
                      </div>
                      {gift.message ? (
                        <p className="mt-2.5 text-[15px] text-[#3A2B33] leading-relaxed whitespace-pre-wrap break-words">
                          {gift.message}
                        </p>
                      ) : (
                        <p className="mt-2 text-xs italic text-[#6E5B65]">No message attached.</p>
                      )}
                    </div>

                    <div className="flex items-start gap-2 shrink-0">
                      {confirmDeleteId === gift.id ? (
                        <>
                          <button
                            type="button"
                            disabled={deletingId === gift.id}
                            onClick={() => void handleDeleteGift(gift.id)}
                            className="px-3 py-1.5 text-xs font-medium bg-[#7C2D12] text-white hover:bg-[#5F220D] cursor-pointer disabled:opacity-60"
                          >
                            {deletingId === gift.id ? 'Deleting...' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-3 py-1.5 text-xs font-medium border border-[#E6DCE6] text-[#2A1E24] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(gift.id)}
                          aria-label="Delete gift confirmation"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#6E5B65] hover:text-[#7C2D12] border border-transparent hover:border-[#E6DCE6] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {/* Tab 3: Gallery Manager */}
        {activeTab === 'gallery' && (
          <section className="mt-8 space-y-10">
            <div className="border border-[#E6DCE6] bg-[#F6EFF6] p-6 sm:p-8">
              <h2 className="font-editorial text-2xl font-medium text-[#2A1E24]">
                Upload Photograph via ImgBB
              </h2>
              <p className="mt-1.5 text-xs text-[#6E5B65] leading-relaxed max-w-xl">
                Uploads are sent securely through the server so your ImgBB API key and deletion
                URLs stay private and are never exposed to visitors.
              </p>

              {imgbbConfigured === false && (
                <div className="mt-4 border border-[#C89B3C]/40 bg-[#FDF9F5] px-4 py-3 text-xs text-[#4E3D47]">
                  To upload new photographs directly, add{' '}
                  <span className="font-mono">IMGBB_API_KEY</span> in Settings → Secrets, or paste
                  a direct ImgBB HTTPS link below.
                </div>
              )}

              <form onSubmit={handleUploadPhoto} className="mt-6 grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
                <div className="sm:col-span-5">
                  <label
                    htmlFor="gallery-caption"
                    className="block text-xs tracking-[0.12em] uppercase text-[#6E5B65] mb-2"
                  >
                    Photograph caption *
                  </label>
                  <input
                    id="gallery-caption"
                    type="text"
                    required
                    value={uploadAltText}
                    onChange={(e) => setUploadAltText(e.target.value)}
                    maxLength={VALIDATION_LIMITS.ALT_TEXT_MAX}
                    placeholder="e.g. Evening toast with family"
                    className="w-full bg-[#FDF9F5] border border-[#E6DCE6] px-4 py-2.5 text-sm text-[#2A1E24] focus:outline-none focus:border-[#5B2358]"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label
                    htmlFor="gallery-file"
                    className="block text-xs tracking-[0.12em] uppercase text-[#6E5B65] mb-2"
                  >
                    Image file (max 5.5 MB)
                  </label>
                  <input
                    id="gallery-file"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleFileChange}
                    className="w-full text-xs text-[#6E5B65] file:mr-3 file:py-2 file:px-3 file:border file:border-[#E6DCE6] file:bg-[#FDF9F5] file:text-xs file:font-medium file:text-[#2A1E24] hover:file:border-[#5B2358]"
                  />
                </div>

                <div className="sm:col-span-3">
                  <button
                    type="submit"
                    disabled={uploading || !uploadFile}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#5B2358] text-[#FDF9F5] hover:bg-[#471A45] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {uploading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        <span>Uploading...</span>
                      </>
                    ) : (
                      <>
                        <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Upload Photo</span>
                      </>
                    )}
                  </button>
                </div>
              </form>

              {uploadNotice && (
                <div
                  role="status"
                  className={`mt-4 px-4 py-3 text-xs border ${
                    uploadNotice.type === 'ok'
                      ? 'border-[#5B2358]/30 bg-[#FDF9F5] text-[#5B2358]'
                      : 'border-[#7C2D12]/30 bg-[#FEF2F2] text-[#7C2D12]'
                  }`}
                >
                  {uploadNotice.text}
                </div>
              )}

              <div className="mt-8 pt-7 border-t border-[#E6DCE6]">
                <h3 className="font-editorial text-xl font-medium text-[#2A1E24]">
                  Or Add an Existing ImgBB Link
                </h3>
                <p className="mt-1 text-xs text-[#6E5B65]">
                  Paste a direct HTTPS image link from ImgBB (e.g.{' '}
                  <span className="font-mono">https://i.ibb.co/...</span>) to add it right away.
                </p>

                <form
                  onSubmit={handleAddPhotoByUrl}
                  className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-4 items-end"
                >
                  <div className="sm:col-span-5">
                    <label
                      htmlFor="gallery-direct-url"
                      className="block text-xs tracking-[0.12em] uppercase text-[#6E5B65] mb-2"
                    >
                      Direct ImgBB URL *
                    </label>
                    <input
                      id="gallery-direct-url"
                      type="url"
                      required
                      value={directImageUrl}
                      onChange={(e) => setDirectImageUrl(e.target.value)}
                      maxLength={VALIDATION_LIMITS.URL_MAX}
                      placeholder="https://i.ibb.co/..."
                      className="w-full bg-[#FDF9F5] border border-[#E6DCE6] px-4 py-2.5 text-sm text-[#2A1E24] focus:outline-none focus:border-[#5B2358]"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label
                      htmlFor="gallery-direct-caption"
                      className="block text-xs tracking-[0.12em] uppercase text-[#6E5B65] mb-2"
                    >
                      Caption *
                    </label>
                    <input
                      id="gallery-direct-caption"
                      type="text"
                      required
                      value={directAltText}
                      onChange={(e) => setDirectAltText(e.target.value)}
                      maxLength={VALIDATION_LIMITS.ALT_TEXT_MAX}
                      placeholder="e.g. Birthday dinner portrait"
                      className="w-full bg-[#FDF9F5] border border-[#E6DCE6] px-4 py-2.5 text-sm text-[#2A1E24] focus:outline-none focus:border-[#5B2358]"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <button
                      type="submit"
                      disabled={addingByUrl || !directImageUrl.trim()}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-medium border border-[#2A1E24] bg-[#FDF9F5] text-[#2A1E24] hover:bg-[#2A1E24] hover:text-[#FDF9F5] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {addingByUrl ? 'Adding...' : 'Add Link'}
                    </button>
                  </div>
                </form>
              </div>
            </div>

            <div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E6DCE6]">
                <h3 className="font-editorial text-2xl font-medium text-[#2A1E24]">
                  Carousel Photographs ({gallery.length})
                </h3>
              </div>

              {gallery.length === 0 ? (
                <p className="py-10 text-sm text-[#6E5B65]">
                  No photographs uploaded yet. Upload a photo or paste a direct ImgBB link above to
                  populate the hero portraits and gallery carousel.
                </p>
              ) : (
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {gallery.map((item, idx) => (
                    <article
                      key={item.id}
                      className="border border-[#E6DCE6] bg-[#FDF9F5] p-3 flex flex-col justify-between"
                    >
                      <div className="bg-[#F6EFF6] overflow-hidden aspect-[4/3]">
                        <SafeImage
                          src={item.imageUrl}
                          alt={item.altText}
                          className="w-full h-full object-cover"
                          containerClassName="w-full h-full"
                        />
                      </div>

                      <div className="mt-2.5 pt-2.5 border-t border-[#E6DCE6] flex flex-col gap-2.5">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[#2A1E24] truncate">
                              {item.altText}
                            </p>
                            <p className="text-xs text-[#6E5B65] tabular-nums">
                              Position {idx + 1}
                            </p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => void handleMoveGalleryItem(idx, 'up')}
                              aria-label="Move earlier"
                              className="p-1.5 text-[#6E5B65] hover:text-[#5B2358] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === gallery.length - 1}
                              onClick={() => void handleMoveGalleryItem(idx, 'down')}
                              aria-label="Move later"
                              className="p-1.5 text-[#6E5B65] hover:text-[#5B2358] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>

                            {confirmDeleteId === item.id ? (
                              <button
                                type="button"
                                disabled={deletingId === item.id}
                                onClick={() => void handleDeleteGalleryItem(item.id)}
                                className="px-2 py-1 text-xs bg-[#7C2D12] text-white cursor-pointer"
                              >
                                Remove
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(item.id)}
                                aria-label="Remove photograph"
                                className="p-1.5 text-[#6E5B65] hover:text-[#7C2D12] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-2 border-t border-[#E6DCE6]/70">
                          <button
                            type="button"
                            onClick={() => void handleSetHeroPortrait(1, item.originalUrl || item.imageUrl)}
                            className={`flex-1 py-1.5 text-[11px] font-medium border transition-colors cursor-pointer ${
                              siteConfig.heroImage1Url === (item.originalUrl || item.imageUrl)
                                ? 'bg-[#5B2358] text-[#FDF9F5] border-[#5B2358]'
                                : 'bg-[#FDF9F5] text-[#5B2358] border-[#C89B3C]/60 hover:bg-[#F6EFF6]'
                            }`}
                          >
                            {siteConfig.heroImage1Url === (item.originalUrl || item.imageUrl)
                              ? 'Hero 1 Active'
                              : 'Set as Hero 1'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleSetHeroPortrait(2, item.originalUrl || item.imageUrl)}
                            className={`flex-1 py-1.5 text-[11px] font-medium border transition-colors cursor-pointer ${
                              siteConfig.heroImage2Url === (item.originalUrl || item.imageUrl)
                                ? 'bg-[#5B2358] text-[#FDF9F5] border-[#5B2358]'
                                : 'bg-[#FDF9F5] text-[#5B2358] border-[#C89B3C]/60 hover:bg-[#F6EFF6]'
                            }`}
                          >
                            {siteConfig.heroImage2Url === (item.originalUrl || item.imageUrl)
                              ? 'Hero 2 Active'
                              : 'Set as Hero 2'}
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Tab 4: Site Settings */}
        {activeTab === 'settings' && (
          <section className="mt-8 max-w-2xl">
            <form
              onSubmit={handleSaveSettings}
              className="border border-[#E6DCE6] bg-[#F6EFF6] p-6 sm:p-8 space-y-6"
            >
              <div>
                <h2 className="font-editorial text-2xl font-medium text-[#2A1E24]">
                  Site Details &amp; Bank Information
                </h2>
                <p className="mt-1 text-xs text-[#6E5B65]">
                  Update the Google Drive link, welcome message, and gift bank details displayed on
                  the public website.
                </p>
              </div>

              <div>
                <label
                  htmlFor="cfg-title"
                  className="block text-xs tracking-[0.12em] uppercase text-[#6E5B65] mb-2"
                >
                  Birthday Title
                </label>
                <input
                  id="cfg-title"
                  type="text"
                  required
                  value={settingsDraft.title}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, title: e.target.value })}
                  maxLength={VALIDATION_LIMITS.TITLE_MAX}
                  className="w-full bg-[#FDF9F5] border border-[#E6DCE6] px-4 py-2.5 text-sm text-[#2A1E24] focus:outline-none focus:border-[#5B2358]"
                />
              </div>

              <div>
                <label
                  htmlFor="cfg-welcome"
                  className="block text-xs tracking-[0.12em] uppercase text-[#6E5B65] mb-2"
                >
                  Hero Welcome Message
                </label>
                <textarea
                  id="cfg-welcome"
                  required
                  rows={3}
                  value={settingsDraft.welcomeMessage}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, welcomeMessage: e.target.value })
                  }
                  maxLength={VALIDATION_LIMITS.WELCOME_MAX}
                  className="w-full bg-[#FDF9F5] border border-[#E6DCE6] px-4 py-2.5 text-sm text-[#2A1E24] focus:outline-none focus:border-[#5B2358]"
                />
              </div>

              <div>
                <label
                  htmlFor="cfg-drive"
                  className="block text-xs tracking-[0.12em] uppercase text-[#6E5B65] mb-2"
                >
                  Google Drive Gallery URL
                </label>
                <input
                  id="cfg-drive"
                  type="url"
                  value={settingsDraft.driveGalleryUrl}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, driveGalleryUrl: e.target.value })
                  }
                  maxLength={VALIDATION_LIMITS.URL_MAX}
                  placeholder="https://drive.google.com/drive/folders/..."
                  className="w-full bg-[#FFFFFF] border border-[#E6DCE6] px-4 py-2.5 text-sm text-[#2A1E24] focus:outline-none focus:border-[#5B2358]"
                />
              </div>

              <div className="pt-4 border-t border-[#E6DCE6] grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="cfg-hero1"
                    className="block text-xs tracking-[0.12em] uppercase text-[#6E5B65] mb-2"
                  >
                    Featured Hero Portrait 1 URL
                  </label>
                  <input
                    id="cfg-hero1"
                    type="url"
                    value={settingsDraft.heroImage1Url || ''}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, heroImage1Url: e.target.value })
                    }
                    maxLength={VALIDATION_LIMITS.URL_MAX}
                    placeholder="https://i.ibb.co/... (optional)"
                    className="w-full bg-[#FFFFFF] border border-[#E6DCE6] px-4 py-2.5 text-sm text-[#2A1E24] focus:outline-none focus:border-[#5B2358]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cfg-hero2"
                    className="block text-xs tracking-[0.12em] uppercase text-[#6E5B65] mb-2"
                  >
                    Featured Hero Portrait 2 URL
                  </label>
                  <input
                    id="cfg-hero2"
                    type="url"
                    value={settingsDraft.heroImage2Url || ''}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, heroImage2Url: e.target.value })
                    }
                    maxLength={VALIDATION_LIMITS.URL_MAX}
                    placeholder="https://i.ibb.co/... (optional)"
                    className="w-full bg-[#FFFFFF] border border-[#E6DCE6] px-4 py-2.5 text-sm text-[#2A1E24] focus:outline-none focus:border-[#5B2358]"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-[#E6DCE6] grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="cfg-bank"
                    className="block text-xs tracking-[0.12em] uppercase text-[#6E5B65] mb-2"
                  >
                    Bank Name
                  </label>
                  <input
                    id="cfg-bank"
                    type="text"
                    required
                    value={settingsDraft.bankName}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, bankName: e.target.value })
                    }
                    maxLength={VALIDATION_LIMITS.BANK_NAME_MAX}
                    className="w-full bg-[#FDF9F5] border border-[#E6DCE6] px-4 py-2.5 text-sm text-[#2A1E24] focus:outline-none focus:border-[#5B2358]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cfg-acct-num"
                    className="block text-xs tracking-[0.12em] uppercase text-[#6E5B65] mb-2"
                  >
                    Account Number
                  </label>
                  <input
                    id="cfg-acct-num"
                    type="text"
                    required
                    value={settingsDraft.accountNumber}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, accountNumber: e.target.value })
                    }
                    maxLength={VALIDATION_LIMITS.ACCOUNT_NUMBER_MAX}
                    className="w-full bg-[#FDF9F5] border border-[#E6DCE6] px-4 py-2.5 text-sm font-mono-tabular text-[#2A1E24] focus:outline-none focus:border-[#5B2358]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="cfg-acct-name"
                  className="block text-xs tracking-[0.12em] uppercase text-[#6E5B65] mb-2"
                >
                  Account Name
                </label>
                <input
                  id="cfg-acct-name"
                  type="text"
                  required
                  value={settingsDraft.accountName}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, accountName: e.target.value })
                  }
                  maxLength={VALIDATION_LIMITS.ACCOUNT_NAME_MAX}
                  className="w-full bg-[#FDF9F5] border border-[#E6DCE6] px-4 py-2.5 text-sm text-[#2A1E24] focus:outline-none focus:border-[#5B2358]"
                />
              </div>

              <div>
                <label
                  htmlFor="cfg-note"
                  className="block text-xs tracking-[0.12em] uppercase text-[#6E5B65] mb-2"
                >
                  Gift Appreciation Note
                </label>
                <textarea
                  id="cfg-note"
                  rows={3}
                  value={settingsDraft.appreciationNote}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, appreciationNote: e.target.value })
                  }
                  maxLength={VALIDATION_LIMITS.APPRECIATION_MAX}
                  className="w-full bg-[#FDF9F5] border border-[#E6DCE6] px-4 py-2.5 text-sm text-[#2A1E24] focus:outline-none focus:border-[#5B2358]"
                />
              </div>

              {settingsNotice && (
                <div
                  role="status"
                  className={`px-4 py-3 text-xs border flex items-center gap-2 ${
                    settingsNotice.type === 'ok'
                      ? 'border-[#5B2358]/30 bg-[#FDF9F5] text-[#5B2358]'
                      : 'border-[#7C2D12]/30 bg-[#FEF2F2] text-[#7C2D12]'
                  }`}
                >
                  {settingsNotice.type === 'ok' && <Check className="w-3.5 h-3.5 shrink-0" />}
                  <span>{settingsNotice.text}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center justify-center gap-2 px-7 py-3 text-sm font-medium bg-[#5B2358] text-[#FDF9F5] hover:bg-[#471A45] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {savingSettings ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>Save Changes</span>
                )}
              </button>
            </form>
          </section>
        )}
      </main>

      {selectedWishForShare && (
        <WishShareModal
          wish={selectedWishForShare}
          siteTitle={siteConfig.title}
          onClose={() => setSelectedWishForShare(null)}
        />
      )}
    </div>
  );
}
