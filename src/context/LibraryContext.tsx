import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  buildFirestoreErrorInfo,
  db,
  googleProvider,
  handleFirestoreError,
  mapFirebaseAuthError,
  OperationType,
} from '../firebase';
import {
  createSeedBooks,
  createSeedLoans,
  createSeedNotifications,
  createSeedReservations,
  createSeedTransactions,
  createSeedUsers,
  DEDICATED_ACCOUNTS,
} from '../data/seedLibrary';
import type {
  Book,
  BookCondition,
  BookFormInput,
  LibraryNotification,
  Loan,
  MemberStatus,
  Reservation,
  ThemeMode,
  TransactionLog,
  UserProfile,
  UserRole,
  WorkspaceTab,
} from '../types/library';
import {
  BOOK_CONDITION_LABELS,
  calculateLateFee,
  canAccessWorkspaceTab,
  canDeleteBook,
  DEFAULT_LOAN_DAYS,
  deriveBookStatus,
  formatRupiah,
  generateDueNotifications,
  parseKeywordsInput,
  slugifyBook,
} from '../utils/libraryRules';

const LOCAL_STORAGE_KEY = 'perpustakaan_stoik_local_v2';
const ACTIVE_ACCOUNT_KEY = 'perpustakaan_stoik_active_account_v2';
const LOCAL_PASSWORDS_KEY = 'perpustakaan_stoik_passwords_v2';
const THEME_STORAGE_KEY = 'perpustakaan_stoik_theme';
const READ_AUTO_NOTIFS_KEY = 'perpustakaan_stoik_read_auto_notifs';

interface LocalSnapshotState {
  books: Book[];
  users: UserProfile[];
  loans: Loan[];
  reservations: Reservation[];
  transactions: TransactionLog[];
  notifications: LibraryNotification[];
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

function makeCode(prefix: string): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `${prefix}-${num}`;
}

function timestampToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') {
    return val;
  }
  return new Date().toISOString();
}

function loadLocalSnapshot(): LocalSnapshotState {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalSnapshotState;
      if (Array.isArray(parsed.books) && Array.isArray(parsed.loans)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to deterministic seed
  }
  return {
    books: createSeedBooks(),
    users: createSeedUsers(),
    loans: createSeedLoans(),
    reservations: createSeedReservations(),
    transactions: createSeedTransactions(),
    notifications: createSeedNotifications(),
  };
}

function loadLocalPasswords(): Record<string, string> {
  const defaults: Record<string, string> = {};
  for (const acc of DEDICATED_ACCOUNTS) {
    defaults[acc.email.toLowerCase()] = acc.password;
  }
  try {
    const raw = localStorage.getItem(LOCAL_PASSWORDS_KEY);
    if (raw) {
      return { ...defaults, ...(JSON.parse(raw) as Record<string, string>) };
    }
  } catch {
    // Ignore storage error
  }
  return defaults;
}

function loadActiveAccountUid(): string | null {
  try {
    return localStorage.getItem(ACTIVE_ACCOUNT_KEY);
  } catch {
    return null;
  }
}

function loadReadAutoNotifs(): string[] {
  try {
    const raw = localStorage.getItem(READ_AUTO_NOTIFS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export interface ActionFeedback {
  type: 'success' | 'error' | 'info';
  message: string;
}

export interface AuthDiagnostic {
  message: string;
  canOpenNewTab: boolean;
}

interface LibraryContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  activeTab: WorkspaceTab;
  setActiveTab: (tab: WorkspaceTab) => void;
  authModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  authDiagnostic: AuthDiagnostic | null;
  clearAuthDiagnostic: () => void;
  authUser: User | null;
  authReady: boolean;
  isCloudMode: boolean;
  isAuthenticated: boolean;
  isLoadingData: boolean;
  currentUser: UserProfile | null;
  signInWithGoogle: () => Promise<boolean>;
  signInWithCredentials: (email: string, password: string) => { ok: boolean; error?: string };
  registerMemberAccount: (
    displayName: string,
    email: string,
    password: string
  ) => { ok: boolean; error?: string };
  signOutUser: () => Promise<void>;
  books: Book[];
  users: UserProfile[];
  loans: Loan[];
  reservations: Reservation[];
  transactions: TransactionLog[];
  memberNotifications: LibraryNotification[];
  unreadNotificationCount: number;
  feedback: ActionFeedback | null;
  clearFeedback: () => void;
  borrowBook: (bookId: string, durationDays?: number) => Promise<boolean>;
  reserveBook: (bookId: string) => Promise<boolean>;
  cancelReservation: (reservationId: string) => Promise<boolean>;
  requestReturn: (loanId: string) => Promise<boolean>;
  validateReturn: (loanId: string, condition: BookCondition) => Promise<boolean>;
  markFinePaid: (loanId: string) => Promise<boolean>;
  addBook: (input: BookFormInput) => Promise<boolean>;
  updateBook: (bookId: string, input: BookFormInput) => Promise<boolean>;
  archiveBook: (bookId: string) => Promise<boolean>;
  restoreBook: (bookId: string) => Promise<boolean>;
  deleteBook: (bookId: string) => Promise<boolean>;
  updateMemberAccount: (uid: string, role: UserRole, status: MemberStatus) => Promise<boolean>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  seedCatalogToCloud: () => Promise<void>;
  resetLocalDemo: () => void;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') {
        return saved;
      }
    } catch {
      // Ignore storage failure
    }
    return 'light';
  });

  const [activeTab, setActiveTabState] = useState<WorkspaceTab>('catalog');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authDiagnostic, setAuthDiagnostic] = useState<AuthDiagnostic | null>(null);

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudProfile, setCloudProfile] = useState<UserProfile | null>(null);

  const [localState, setLocalState] = useState<LocalSnapshotState>(() => loadLocalSnapshot());
  const [localPasswords, setLocalPasswords] = useState<Record<string, string>>(() =>
    loadLocalPasswords()
  );
  const [activeLocalUid, setActiveLocalUid] = useState<string | null>(() => loadActiveAccountUid());

  const [cloudBooks, setCloudBooks] = useState<Book[]>([]);
  const [cloudUsers, setCloudUsers] = useState<UserProfile[]>([]);
  const [cloudLoans, setCloudLoans] = useState<Loan[]>([]);
  const [cloudReservations, setCloudReservations] = useState<Reservation[]>([]);
  const [cloudTransactions, setCloudTransactions] = useState<TransactionLog[]>([]);
  const [cloudNotifications, setCloudNotifications] = useState<LibraryNotification[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);

  const [readAutoNotifs, setReadAutoNotifs] = useState<string[]>(() => loadReadAutoNotifs());
  const [feedback, setFeedback] = useState<ActionFeedback | null>(null);

  const isCloudMode = Boolean(authUser && cloudProfile);

  const currentUser = useMemo<UserProfile | null>(() => {
    if (isCloudMode && cloudProfile) {
      return cloudProfile;
    }
    if (!activeLocalUid) {
      return null;
    }
    return localState.users.find((u) => u.uid === activeLocalUid) || null;
  }, [activeLocalUid, cloudProfile, isCloudMode, localState.users]);

  const isAuthenticated = Boolean(currentUser);

  const setActiveTab = useCallback(
    (tab: WorkspaceTab) => {
      if (!canAccessWorkspaceTab(isAuthenticated, currentUser?.role ?? null, tab)) {
        setAuthModalOpen(true);
        setFeedback({
          type: 'info',
          message: 'Silakan masuk dengan akun yang sesuai untuk mengakses halaman ini.',
        });
        return;
      }
      setActiveTabState(tab);
    },
    [currentUser?.role, isAuthenticated]
  );

  // Enforce role access if activeTab becomes restricted after sign-out or account switch
  useEffect(() => {
    if (!canAccessWorkspaceTab(isAuthenticated, currentUser?.role ?? null, activeTab)) {
      setActiveTabState('catalog');
    }
  }, [activeTab, currentUser?.role, isAuthenticated]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage error
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(localState));
    } catch {
      // Ignore storage error
    }
  }, [localState]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_PASSWORDS_KEY, JSON.stringify(localPasswords));
    } catch {
      // Ignore storage error
    }
  }, [localPasswords]);

  useEffect(() => {
    try {
      if (activeLocalUid) {
        localStorage.setItem(ACTIVE_ACCOUNT_KEY, activeLocalUid);
      } else {
        localStorage.removeItem(ACTIVE_ACCOUNT_KEY);
      }
    } catch {
      // Ignore storage error
    }
  }, [activeLocalUid]);

  useEffect(() => {
    try {
      localStorage.setItem(READ_AUTO_NOTIFS_KEY, JSON.stringify(readAutoNotifs));
    } catch {
      // Ignore storage error
    }
  }, [readAutoNotifs]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const showFeedback = useCallback((type: ActionFeedback['type'], message: string) => {
    setFeedback({ type, message });
  }, []);

  const clearFeedback = useCallback(() => {
    setFeedback(null);
  }, []);

  const openAuthModal = useCallback(() => {
    setAuthDiagnostic(null);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const clearAuthDiagnostic = useCallback(() => {
    setAuthDiagnostic(null);
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (!user) {
        setCloudProfile(null);
        setAuthReady(true);
        return;
      }

      try {
        const userRef = doc(db, 'users', user.uid);
        const snap = await getDoc(userRef);
        const isBootAdmin =
          user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
          user.emailVerified;

        if (!snap.exists()) {
          const newProfile = {
            uid: user.uid,
            displayName: (user.displayName || user.email?.split('@')[0] || 'Anggota Stoik').slice(0, 120),
            email: (user.email || '').slice(0, 180),
            role: (isBootAdmin ? 'admin' : 'member') as UserRole,
            status: 'active' as MemberStatus,
            memberCode: makeCode(isBootAdmin ? 'ADM' : 'MBR'),
            activeLoansCount: 0,
            totalUnpaidFine: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, newProfile);
          const nowIso = new Date().toISOString();
          setCloudProfile({
            ...newProfile,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        } else {
          const d = snap.data();
          setCloudProfile({
            uid: d.uid,
            displayName: d.displayName,
            email: d.email,
            role: isBootAdmin ? 'admin' : d.role,
            status: d.status,
            memberCode: d.memberCode,
            activeLoansCount: d.activeLoansCount ?? 0,
            totalUnpaidFine: d.totalUnpaidFine ?? 0,
            createdAt: timestampToIso(d.createdAt),
            updatedAt: timestampToIso(d.updatedAt),
          });
        }
        setAuthModalOpen(false);
        setAuthDiagnostic(null);
      } catch (err) {
        const info = buildFirestoreErrorInfo(err, OperationType.GET, `users/${user.uid}`);
        console.error('Firestore profile sync error:', JSON.stringify(info));
        setAuthDiagnostic({
          message:
            'Akun Google terhubung, tetapi sinkronisasi profil Firestore ditolak atau gagal. Pastikan aturan Firestore telah dideploy dan email Anda terverifikasi.',
          canOpenNewTab: false,
        });
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  // Firestore real-time listeners (strictly after auth is ready & user is authenticated)
  useEffect(() => {
    if (!authReady || !authUser || !cloudProfile) {
      return;
    }

    setIsLoadingData(true);
    const isBootAdmin =
      authUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
      authUser.emailVerified;

    const unsubs: Array<() => void> = [];

    const booksQ = isBootAdmin
      ? query(collection(db, 'books'), orderBy('title', 'asc'))
      : query(collection(db, 'books'), where('status', '!=', 'archived'));

    unsubs.push(
      onSnapshot(
        booksQ,
        (snap) => {
          const list: Book[] = snap.docs.map((docSnap) => {
            const d = docSnap.data();
            const title = String(d.title || 'Tanpa Judul');
            const author = String(d.author || 'Anonim');
            const category = String(d.category || 'Filsafat Stoik');
            return {
              id: d.id,
              slug: d.slug || slugifyBook(title, author),
              title,
              author,
              isbn: String(d.isbn || '-'),
              callNumber: String(d.callNumber || '188 STO'),
              category,
              keywords:
                Array.isArray(d.keywords) && d.keywords.length > 0
                  ? d.keywords.map(String)
                  : [category.toLowerCase()],
              publisher: String(d.publisher || 'Pustaka Stoik'),
              publishYear: Number(d.publishYear || 2024),
              pages: Number(d.pages || 200),
              language: String(d.language || 'Indonesia'),
              edition: String(d.edition || 'Cetakan 1'),
              shelfCode: String(d.shelfCode || 'A-01'),
              synopsis: String(d.synopsis || ''),
              coverUrl: String(d.coverUrl || ''),
              totalCopies: Number(d.totalCopies ?? 0),
              availableCopies: Number(d.availableCopies ?? 0),
              reservedCopies: Number(d.reservedCopies ?? 0),
              status: d.status || 'available',
              createdAt: timestampToIso(d.createdAt),
              updatedAt: timestampToIso(d.updatedAt),
            };
          });
          setCloudBooks(list);
          setIsLoadingData(false);
        },
        (err) => {
          setIsLoadingData(false);
          const info = buildFirestoreErrorInfo(err, OperationType.LIST, 'books');
          console.error('Firestore books listener error:', JSON.stringify(info));
          showFeedback('error', 'Gagal memuat katalog Cloud Firestore.');
        }
      )
    );

    const loansQ = isBootAdmin
      ? query(collection(db, 'loans'), orderBy('createdAt', 'desc'))
      : query(collection(db, 'loans'), where('memberId', '==', authUser.uid));

    unsubs.push(
      onSnapshot(
        loansQ,
        (snap) => {
          const list: Loan[] = snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: d.id,
              loanCode: d.loanCode,
              bookId: d.bookId,
              bookTitle: d.bookTitle,
              bookAuthor: d.bookAuthor,
              bookIsbn: d.bookIsbn,
              memberId: d.memberId,
              memberName: d.memberName,
              memberCode: d.memberCode,
              borrowedAt: d.borrowedAt,
              dueAt: d.dueAt,
              returnedAt: d.returnedAt ?? '',
              returnRequestedAt: d.returnRequestedAt ?? '',
              conditionOnReturn: d.conditionOnReturn ?? 'none',
              status: d.status,
              lateDays: d.lateDays ?? 0,
              fineAmount: d.fineAmount ?? 0,
              finePaid: Boolean(d.finePaid),
              validatedBy: d.validatedBy ?? '',
              createdAt: timestampToIso(d.createdAt),
              updatedAt: timestampToIso(d.updatedAt),
            };
          });
          setCloudLoans(list);
        },
        (err) => {
          const info = buildFirestoreErrorInfo(err, OperationType.LIST, 'loans');
          console.error('Firestore loans listener error:', JSON.stringify(info));
        }
      )
    );

    const reservationsQ = isBootAdmin
      ? query(collection(db, 'reservations'), orderBy('createdAt', 'desc'))
      : query(collection(db, 'reservations'), where('memberId', '==', authUser.uid));

    unsubs.push(
      onSnapshot(
        reservationsQ,
        (snap) => {
          const list: Reservation[] = snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: d.id,
              reservationCode: d.reservationCode,
              bookId: d.bookId,
              bookTitle: d.bookTitle,
              bookAuthor: d.bookAuthor,
              memberId: d.memberId,
              memberName: d.memberName,
              memberCode: d.memberCode,
              status: d.status,
              queuePosition: d.queuePosition ?? 1,
              reservedAt: d.reservedAt,
              expiresAt: d.expiresAt,
              createdAt: timestampToIso(d.createdAt),
              updatedAt: timestampToIso(d.updatedAt),
            };
          });
          setCloudReservations(list);
        },
        (err) => {
          const info = buildFirestoreErrorInfo(err, OperationType.LIST, 'reservations');
          console.error('Firestore reservations listener error:', JSON.stringify(info));
        }
      )
    );

    const txQ = isBootAdmin
      ? query(collection(db, 'transactions'), orderBy('createdAt', 'desc'))
      : query(collection(db, 'transactions'), where('memberId', '==', authUser.uid));

    unsubs.push(
      onSnapshot(
        txQ,
        (snap) => {
          const list: TransactionLog[] = snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: d.id,
              type: d.type,
              bookId: d.bookId,
              bookTitle: d.bookTitle,
              memberId: d.memberId,
              memberName: d.memberName,
              actorId: d.actorId,
              actorName: d.actorName,
              amount: d.amount ?? 0,
              notes: d.notes ?? '',
              createdAt: timestampToIso(d.createdAt),
            };
          });
          setCloudTransactions(list);
        },
        (err) => {
          const info = buildFirestoreErrorInfo(err, OperationType.LIST, 'transactions');
          console.error('Firestore transactions listener error:', JSON.stringify(info));
        }
      )
    );

    const notifQ = isBootAdmin
      ? query(collection(db, 'notifications'), orderBy('createdAt', 'desc'))
      : query(collection(db, 'notifications'), where('memberId', '==', authUser.uid));

    unsubs.push(
      onSnapshot(
        notifQ,
        (snap) => {
          const list: LibraryNotification[] = snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: d.id,
              memberId: d.memberId,
              loanId: d.loanId ?? '',
              bookTitle: d.bookTitle,
              type: d.type,
              title: d.title,
              message: d.message,
              read: Boolean(d.read),
              createdAt: timestampToIso(d.createdAt),
            };
          });
          setCloudNotifications(list);
        },
        (err) => {
          const info = buildFirestoreErrorInfo(err, OperationType.LIST, 'notifications');
          console.error('Firestore notifications listener error:', JSON.stringify(info));
        }
      )
    );

    if (isBootAdmin) {
      unsubs.push(
        onSnapshot(
          collection(db, 'users'),
          (snap) => {
            const list: UserProfile[] = snap.docs.map((docSnap) => {
              const d = docSnap.data();
              return {
                uid: d.uid,
                displayName: d.displayName,
                email: d.email,
                role: d.role,
                status: d.status,
                memberCode: d.memberCode,
                activeLoansCount: d.activeLoansCount ?? 0,
                totalUnpaidFine: d.totalUnpaidFine ?? 0,
                createdAt: timestampToIso(d.createdAt),
                updatedAt: timestampToIso(d.updatedAt),
              };
            });
            setCloudUsers(list);
          },
          (err) => {
            const info = buildFirestoreErrorInfo(err, OperationType.LIST, 'users');
            console.error('Firestore users listener error:', JSON.stringify(info));
          }
        )
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, authUser, cloudProfile, showFeedback]);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthDiagnostic(null);
    try {
      await signInWithPopup(auth, googleProvider);
      setActiveLocalUid(null);
      setAuthModalOpen(false);
      showFeedback('success', 'Berhasil masuk dengan akun Google Anda.');
      return true;
    } catch (error) {
      const mapped = mapFirebaseAuthError(error);
      setAuthDiagnostic(mapped);
      showFeedback('error', mapped.message);
      return false;
    }
  }, [showFeedback]);

  const signInWithCredentials = useCallback(
    (email: string, password: string): { ok: boolean; error?: string } => {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !password) {
        return { ok: false, error: 'Email dan kata sandi wajib diisi.' };
      }

      const expectedPass = localPasswords[cleanEmail];
      const matchedUser = localState.users.find((u) => u.email.toLowerCase() === cleanEmail);

      if (!matchedUser || !expectedPass || expectedPass !== password) {
        return {
          ok: false,
          error: 'Email atau kata sandi tidak cocok. Periksa kembali kredensial akun Anda.',
        };
      }

      setActiveLocalUid(matchedUser.uid);
      setAuthDiagnostic(null);
      setAuthModalOpen(false);

      if (matchedUser.role === 'admin') {
        setActiveTabState('admin');
      } else if (matchedUser.role === 'staff') {
        setActiveTabState('staff');
      } else {
        setActiveTabState('member');
      }

      showFeedback(
        'success',
        `Selamat datang, ${matchedUser.displayName} (Akses ${matchedUser.role.toUpperCase()}).`
      );
      return { ok: true };
    },
    [localPasswords, localState.users, showFeedback]
  );

  const registerMemberAccount = useCallback(
    (displayName: string, email: string, password: string): { ok: boolean; error?: string } => {
      const cleanName = displayName.trim();
      const cleanEmail = email.trim().toLowerCase();

      if (cleanName.length < 2) {
        return { ok: false, error: 'Nama lengkap minimal 2 karakter.' };
      }
      if (!cleanEmail.includes('@') || cleanEmail.length < 5) {
        return { ok: false, error: 'Masukkan alamat email yang valid.' };
      }
      if (password.length < 6) {
        return { ok: false, error: 'Kata sandi minimal 6 karakter.' };
      }

      const exists = localState.users.some((u) => u.email.toLowerCase() === cleanEmail);
      if (exists) {
        return { ok: false, error: 'Email tersebut sudah terdaftar sebagai akun Perpustakaan Stoik.' };
      }

      const nowIso = new Date().toISOString();
      const newProfile: UserProfile = {
        uid: makeId('acc_member'),
        displayName: cleanName.slice(0, 120),
        email: cleanEmail.slice(0, 180),
        role: 'member',
        status: 'active',
        memberCode: makeCode('MBR'),
        activeLoansCount: 0,
        totalUnpaidFine: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setLocalState((prev) => ({
        ...prev,
        users: [...prev.users, newProfile],
      }));
      setLocalPasswords((prev) => ({
        ...prev,
        [cleanEmail]: password,
      }));
      setActiveLocalUid(newProfile.uid);
      setAuthModalOpen(false);
      setActiveTabState('member');
      showFeedback('success', `Akun Member ${newProfile.displayName} (${newProfile.memberCode}) berhasil dibuat.`);
      return { ok: true };
    },
    [localState.users, showFeedback]
  );

  const signOutUser = useCallback(async () => {
    try {
      if (authUser) {
        await signOut(auth);
      }
      setCloudBooks([]);
      setCloudLoans([]);
      setCloudReservations([]);
      setCloudTransactions([]);
      setCloudNotifications([]);
      setCloudUsers([]);
      setActiveLocalUid(null);
      setActiveTabState('catalog');
      showFeedback('info', 'Anda telah keluar. Saat ini Anda berada dalam mode Pengunjung OPAC.');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Gagal keluar.';
      showFeedback('error', msg);
    }
  }, [authUser, showFeedback]);

  // Active data resolution
  const books = isCloudMode ? cloudBooks : localState.books;
  const users = isCloudMode
    ? cloudUsers.length > 0
      ? cloudUsers
      : cloudProfile
        ? [cloudProfile]
        : []
    : localState.users;
  const loans = isCloudMode ? cloudLoans : localState.loans;
  const reservations = isCloudMode ? cloudReservations : localState.reservations;
  const transactions = isCloudMode ? cloudTransactions : localState.transactions;
  const storedNotifications = isCloudMode ? cloudNotifications : localState.notifications;

  const memberNotifications = useMemo(() => {
    if (!currentUser) return [];
    const nowIso = new Date().toISOString();
    const targetMemberId = currentUser.uid;
    const autoAlerts = generateDueNotifications(loans, targetMemberId, nowIso).map((a) => ({
      ...a,
      read: readAutoNotifs.includes(a.id),
    }));
    const persisted = storedNotifications.filter((n) => n.memberId === targetMemberId);
    return [...autoAlerts, ...persisted].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [currentUser, loans, readAutoNotifs, storedNotifications]);

  const unreadNotificationCount = useMemo(
    () => memberNotifications.filter((n) => !n.read).length,
    [memberNotifications]
  );

  const seedCatalogToCloud = useCallback(async () => {
    if (!isCloudMode || !authUser) return;
    try {
      const batch = writeBatch(db);
      const seed = createSeedBooks();
      for (const book of seed) {
        const ref = doc(db, 'books', book.id);
        batch.set(ref, {
          ...book,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      showFeedback('success', 'Katalog awal Perpustakaan Stoik berhasil dimuat ke Cloud Firestore.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'books');
    }
  }, [authUser, isCloudMode, showFeedback]);

  const borrowBook = useCallback(
    async (bookId: string, durationDays = DEFAULT_LOAN_DAYS): Promise<boolean> => {
      if (!currentUser) {
        setAuthModalOpen(true);
        showFeedback('info', 'Silakan masuk ke akun Anda terlebih dahulu untuk meminjam buku.');
        return false;
      }

      const book = books.find((b) => b.id === bookId);
      if (!book) {
        showFeedback('error', 'Buku tidak ditemukan di katalog.');
        return false;
      }
      if (book.availableCopies < 1 || book.status !== 'available') {
        showFeedback('error', 'Stok buku sedang habis. Silakan gunakan fitur Pesan Buku.');
        return false;
      }
      if (currentUser.status === 'suspended') {
        showFeedback('error', 'Akun peminjam sedang ditangguhkan. Hubungi petugas untuk penyelesaian denda.');
        return false;
      }

      const alreadyActive = loans.some(
        (l) => l.bookId === bookId && l.memberId === currentUser.uid && l.status !== 'returned'
      );
      if (alreadyActive) {
        showFeedback('error', 'Anda masih memiliki pinjaman aktif untuk judul ini.');
        return false;
      }

      const now = new Date();
      const due = new Date(now);
      due.setUTCDate(due.getUTCDate() + durationDays);
      const nowIso = now.toISOString();
      const dueIso = due.toISOString();
      const loanId = makeId('loan');
      const loanCode = makeCode('LN');
      const txId = makeId('tx');
      const nextAvail = book.availableCopies - 1;
      const nextBookStatus = deriveBookStatus(nextAvail, book.status);

      const newLoan: Loan = {
        id: loanId,
        loanCode,
        bookId: book.id,
        bookTitle: book.title,
        bookAuthor: book.author,
        bookIsbn: book.isbn,
        memberId: currentUser.uid,
        memberName: currentUser.displayName,
        memberCode: currentUser.memberCode,
        borrowedAt: nowIso,
        dueAt: dueIso,
        returnedAt: '',
        returnRequestedAt: '',
        conditionOnReturn: 'none',
        status: 'active',
        lateDays: 0,
        fineAmount: 0,
        finePaid: false,
        validatedBy: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const newTx: TransactionLog = {
        id: txId,
        type: 'borrow',
        bookId: book.id,
        bookTitle: book.title,
        memberId: currentUser.uid,
        memberName: currentUser.displayName,
        actorId: currentUser.uid,
        actorName: currentUser.displayName,
        amount: 0,
        notes: `Peminjaman online ${durationDays} hari (${loanCode})`,
        createdAt: nowIso,
      };

      if (isCloudMode && authUser) {
        try {
          const batch = writeBatch(db);
          batch.set(doc(db, 'loans', loanId), {
            ...newLoan,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.update(doc(db, 'books', book.id), {
            availableCopies: nextAvail,
            status: nextBookStatus,
            updatedAt: serverTimestamp(),
          });
          batch.update(doc(db, 'users', currentUser.uid), {
            activeLoansCount: currentUser.activeLoansCount + 1,
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'transactions', txId), {
            ...newTx,
            createdAt: serverTimestamp(),
          });
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `loans/${loanId}`);
        }
      } else {
        setLocalState((prev) => ({
          ...prev,
          books: prev.books.map((b) =>
            b.id === book.id
              ? { ...b, availableCopies: nextAvail, status: nextBookStatus, updatedAt: nowIso }
              : b
          ),
          users: prev.users.map((u) =>
            u.uid === currentUser.uid
              ? { ...u, activeLoansCount: u.activeLoansCount + 1, updatedAt: nowIso }
              : u
          ),
          loans: [newLoan, ...prev.loans],
          transactions: [newTx, ...prev.transactions],
        }));
      }

      showFeedback(
        'success',
        `Berhasil meminjam "${book.title}" (${loanCode}). Tenggat kembali ${due.toLocaleDateString('id-ID')}.`
      );
      return true;
    },
    [authUser, books, currentUser, isCloudMode, loans, showFeedback]
  );

  const reserveBook = useCallback(
    async (bookId: string): Promise<boolean> => {
      if (!currentUser) {
        setAuthModalOpen(true);
        showFeedback('info', 'Silakan masuk ke akun Anda terlebih dahulu untuk memesan buku.');
        return false;
      }

      const book = books.find((b) => b.id === bookId);
      if (!book) {
        showFeedback('error', 'Buku tidak ditemukan.');
        return false;
      }
      const existingRes = reservations.some(
        (r) =>
          r.bookId === bookId &&
          r.memberId === currentUser.uid &&
          (r.status === 'waiting' || r.status === 'ready')
      );
      if (existingRes) {
        showFeedback('error', 'Anda sudah memiliki antrean reservasi aktif untuk buku ini.');
        return false;
      }

      const now = new Date();
      const expires = new Date(now);
      expires.setUTCDate(expires.getUTCDate() + 7);
      const nowIso = now.toISOString();
      const expiresIso = expires.toISOString();
      const resId = makeId('res');
      const resCode = makeCode('RS');
      const txId = makeId('tx');
      const queuePos =
        reservations.filter((r) => r.bookId === bookId && (r.status === 'waiting' || r.status === 'ready'))
          .length + 1;

      const newRes: Reservation = {
        id: resId,
        reservationCode: resCode,
        bookId: book.id,
        bookTitle: book.title,
        bookAuthor: book.author,
        memberId: currentUser.uid,
        memberName: currentUser.displayName,
        memberCode: currentUser.memberCode,
        status: 'waiting',
        queuePosition: queuePos,
        reservedAt: nowIso,
        expiresAt: expiresIso,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const newTx: TransactionLog = {
        id: txId,
        type: 'reserve',
        bookId: book.id,
        bookTitle: book.title,
        memberId: currentUser.uid,
        memberName: currentUser.displayName,
        actorId: currentUser.uid,
        actorName: currentUser.displayName,
        amount: 0,
        notes: `Reservasi buku antrean #${queuePos} (${resCode})`,
        createdAt: nowIso,
      };

      if (isCloudMode && authUser) {
        try {
          const batch = writeBatch(db);
          batch.set(doc(db, 'reservations', resId), {
            ...newRes,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.update(doc(db, 'books', book.id), {
            reservedCopies: book.reservedCopies + 1,
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'transactions', txId), {
            ...newTx,
            createdAt: serverTimestamp(),
          });
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `reservations/${resId}`);
        }
      } else {
        setLocalState((prev) => ({
          ...prev,
          books: prev.books.map((b) =>
            b.id === book.id ? { ...b, reservedCopies: b.reservedCopies + 1, updatedAt: nowIso } : b
          ),
          reservations: [newRes, ...prev.reservations],
          transactions: [newTx, ...prev.transactions],
        }));
      }

      showFeedback('success', `Pemesanan "${book.title}" berhasil (${resCode}, antrean #${queuePos}).`);
      return true;
    },
    [authUser, books, currentUser, isCloudMode, reservations, showFeedback]
  );

  const cancelReservation = useCallback(
    async (reservationId: string): Promise<boolean> => {
      if (!currentUser) return false;
      const target = reservations.find((r) => r.id === reservationId);
      if (!target) return false;
      const book = books.find((b) => b.id === target.bookId);
      const nowIso = new Date().toISOString();

      if (isCloudMode && authUser) {
        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'reservations', reservationId), {
            status: 'cancelled',
            updatedAt: serverTimestamp(),
          });
          if (book && book.reservedCopies > 0) {
            batch.update(doc(db, 'books', book.id), {
              reservedCopies: book.reservedCopies - 1,
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `reservations/${reservationId}`);
        }
      } else {
        setLocalState((prev) => ({
          ...prev,
          reservations: prev.reservations.map((r) =>
            r.id === reservationId ? { ...r, status: 'cancelled', updatedAt: nowIso } : r
          ),
          books: prev.books.map((b) =>
            b.id === target.bookId && b.reservedCopies > 0
              ? { ...b, reservedCopies: b.reservedCopies - 1, updatedAt: nowIso }
              : b
          ),
        }));
      }
      showFeedback('info', `Reservasi "${target.bookTitle}" dibatalkan.`);
      return true;
    },
    [authUser, books, currentUser, isCloudMode, reservations, showFeedback]
  );

  const requestReturn = useCallback(
    async (loanId: string): Promise<boolean> => {
      if (!currentUser) return false;
      const loan = loans.find((l) => l.id === loanId);
      if (!loan || loan.status === 'returned') return false;
      const nowIso = new Date().toISOString();

      if (isCloudMode && authUser) {
        try {
          await updateDoc(doc(db, 'loans', loanId), {
            status: 'return_requested',
            returnRequestedAt: nowIso,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `loans/${loanId}`);
        }
      } else {
        setLocalState((prev) => ({
          ...prev,
          loans: prev.loans.map((l) =>
            l.id === loanId
              ? { ...l, status: 'return_requested', returnRequestedAt: nowIso, updatedAt: nowIso }
              : l
          ),
        }));
      }
      showFeedback('success', `Pengajuan pengembalian "${loan.bookTitle}" dikirim ke Meja Staff.`);
      return true;
    },
    [authUser, currentUser, isCloudMode, loans, showFeedback]
  );

  const validateReturn = useCallback(
    async (loanId: string, condition: BookCondition): Promise<boolean> => {
      if (!currentUser || (currentUser.role !== 'staff' && currentUser.role !== 'admin')) {
        showFeedback('error', 'Hanya akun Staff atau Admin yang dapat memvalidasi pengembalian.');
        return false;
      }

      const loan = loans.find((l) => l.id === loanId);
      if (!loan || loan.status === 'returned') {
        showFeedback('error', 'Pinjaman tidak ditemukan atau sudah divalidasi.');
        return false;
      }

      const book = books.find((b) => b.id === loan.bookId);
      const nowIso = new Date().toISOString();
      const { lateDays, totalFine } = calculateLateFee(loan.dueAt, nowIso, condition);
      const finePaid = totalFine === 0;
      const txId = makeId('tx');
      const notifId = makeId('notif');

      const newTx: TransactionLog = {
        id: txId,
        type: 'return',
        bookId: loan.bookId,
        bookTitle: loan.bookTitle,
        memberId: loan.memberId,
        memberName: loan.memberName,
        actorId: currentUser.uid,
        actorName: currentUser.displayName,
        amount: totalFine,
        notes:
          totalFine > 0
            ? `Validasi pengembalian (${lateDays} hari terlambat, kondisi: ${BOOK_CONDITION_LABELS[condition]}, denda ${formatRupiah(totalFine)})`
            : `Validasi pengembalian tepat waktu (kondisi: ${BOOK_CONDITION_LABELS[condition]})`,
        createdAt: nowIso,
      };

      const newNotif: LibraryNotification = {
        id: notifId,
        memberId: loan.memberId,
        loanId: loan.id,
        bookTitle: loan.bookTitle,
        type: 'return_validated',
        title: 'Pengembalian Divalidasi Staff',
        message:
          totalFine > 0
            ? `Pengembalian "${loan.bookTitle}" divalidasi. Tercatat denda ${formatRupiah(totalFine)}.`
            : `Terima kasih, pengembalian "${loan.bookTitle}" telah divalidasi oleh ${currentUser.displayName}.`,
        read: false,
        createdAt: nowIso,
      };

      const memberProfile = users.find((u) => u.uid === loan.memberId);

      if (isCloudMode && authUser) {
        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'loans', loanId), {
            status: 'returned',
            returnedAt: nowIso,
            conditionOnReturn: condition,
            lateDays,
            fineAmount: totalFine,
            finePaid,
            validatedBy: currentUser.displayName,
            updatedAt: serverTimestamp(),
          });
          if (book) {
            const nextAvail = Math.min(book.totalCopies, book.availableCopies + 1);
            batch.update(doc(db, 'books', book.id), {
              availableCopies: nextAvail,
              status: deriveBookStatus(nextAvail, book.status),
              updatedAt: serverTimestamp(),
            });
          }
          if (memberProfile) {
            batch.update(doc(db, 'users', memberProfile.uid), {
              activeLoansCount: Math.max(0, memberProfile.activeLoansCount - 1),
              totalUnpaidFine: memberProfile.totalUnpaidFine + totalFine,
              updatedAt: serverTimestamp(),
            });
          }
          batch.set(doc(db, 'transactions', txId), {
            ...newTx,
            createdAt: serverTimestamp(),
          });
          batch.set(doc(db, 'notifications', notifId), {
            ...newNotif,
            createdAt: serverTimestamp(),
          });
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `loans/${loanId}`);
        }
      } else {
        setLocalState((prev) => ({
          ...prev,
          loans: prev.loans.map((l) =>
            l.id === loanId
              ? {
                  ...l,
                  status: 'returned',
                  returnedAt: nowIso,
                  conditionOnReturn: condition,
                  lateDays,
                  fineAmount: totalFine,
                  finePaid,
                  validatedBy: currentUser.displayName,
                  updatedAt: nowIso,
                }
              : l
          ),
          books: prev.books.map((b) => {
            if (b.id !== loan.bookId) return b;
            const nextAvail = Math.min(b.totalCopies, b.availableCopies + 1);
            return {
              ...b,
              availableCopies: nextAvail,
              status: deriveBookStatus(nextAvail, b.status),
              updatedAt: nowIso,
            };
          }),
          users: prev.users.map((u) =>
            u.uid === loan.memberId
              ? {
                  ...u,
                  activeLoansCount: Math.max(0, u.activeLoansCount - 1),
                  totalUnpaidFine: u.totalUnpaidFine + totalFine,
                  updatedAt: nowIso,
                }
              : u
          ),
          transactions: [newTx, ...prev.transactions],
          notifications: [newNotif, ...prev.notifications],
        }));
      }

      showFeedback(
        'success',
        `Pengembalian "${loan.bookTitle}" divalidasi.${totalFine > 0 ? ` Denda tercatat ${formatRupiah(totalFine)}.` : ' Stok buku kembali tersedia.'}`
      );
      return true;
    },
    [authUser, books, currentUser, isCloudMode, loans, showFeedback, users]
  );

  const markFinePaid = useCallback(
    async (loanId: string): Promise<boolean> => {
      if (!currentUser || (currentUser.role !== 'staff' && currentUser.role !== 'admin')) {
        showFeedback('error', 'Hanya akun Staff atau Admin yang dapat melunasi denda.');
        return false;
      }

      const loan = loans.find((l) => l.id === loanId);
      if (!loan || loan.finePaid || loan.fineAmount <= 0) return false;
      const nowIso = new Date().toISOString();
      const txId = makeId('tx');
      const memberProfile = users.find((u) => u.uid === loan.memberId);

      const newTx: TransactionLog = {
        id: txId,
        type: 'fine_paid',
        bookId: loan.bookId,
        bookTitle: loan.bookTitle,
        memberId: loan.memberId,
        memberName: loan.memberName,
        actorId: currentUser.uid,
        actorName: currentUser.displayName,
        amount: loan.fineAmount,
        notes: `Pelunasan denda pinjaman ${loan.loanCode}`,
        createdAt: nowIso,
      };

      if (isCloudMode && authUser) {
        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'loans', loanId), {
            finePaid: true,
            updatedAt: serverTimestamp(),
          });
          if (memberProfile) {
            batch.update(doc(db, 'users', memberProfile.uid), {
              totalUnpaidFine: Math.max(0, memberProfile.totalUnpaidFine - loan.fineAmount),
              updatedAt: serverTimestamp(),
            });
          }
          batch.set(doc(db, 'transactions', txId), {
            ...newTx,
            createdAt: serverTimestamp(),
          });
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `loans/${loanId}`);
        }
      } else {
        setLocalState((prev) => ({
          ...prev,
          loans: prev.loans.map((l) =>
            l.id === loanId ? { ...l, finePaid: true, updatedAt: nowIso } : l
          ),
          users: prev.users.map((u) =>
            u.uid === loan.memberId
              ? {
                  ...u,
                  totalUnpaidFine: Math.max(0, u.totalUnpaidFine - loan.fineAmount),
                  updatedAt: nowIso,
                }
              : u
          ),
          transactions: [newTx, ...prev.transactions],
        }));
      }
      showFeedback(
        'success',
        `Denda sebesar ${formatRupiah(loan.fineAmount)} untuk ${loan.memberName} ditandai lunas.`
      );
      return true;
    },
    [authUser, currentUser, isCloudMode, loans, showFeedback, users]
  );

  const addBook = useCallback(
    async (input: BookFormInput): Promise<boolean> => {
      if (!currentUser || currentUser.role !== 'admin') {
        showFeedback('error', 'Hanya akun Admin yang berwenang menambah katalog.');
        return false;
      }

      const nowIso = new Date().toISOString();
      const bookId = makeId('book');
      const txId = makeId('tx');
      const status = deriveBookStatus(input.availableCopies, 'available');
      const keywords = parseKeywordsInput(input.keywordsText);
      const title = input.title.trim();
      const author = input.author.trim();

      const newBook: Book = {
        id: bookId,
        slug: slugifyBook(title, author),
        title,
        author,
        isbn: input.isbn.trim(),
        callNumber: input.callNumber.trim(),
        category: input.category.trim(),
        keywords: keywords.length > 0 ? keywords : [input.category.trim().toLowerCase()],
        publisher: input.publisher.trim(),
        publishYear: input.publishYear,
        pages: input.pages,
        language: input.language.trim(),
        edition: input.edition.trim(),
        shelfCode: input.shelfCode.trim(),
        synopsis: input.synopsis.trim(),
        coverUrl: input.coverUrl.trim(),
        totalCopies: input.totalCopies,
        availableCopies: input.availableCopies,
        reservedCopies: 0,
        status,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const newTx: TransactionLog = {
        id: txId,
        type: 'catalog_add',
        bookId,
        bookTitle: newBook.title,
        memberId: '',
        memberName: '-',
        actorId: currentUser.uid,
        actorName: currentUser.displayName,
        amount: 0,
        notes: `Penambahan katalog baru (${newBook.totalCopies} eksemplar, rak ${newBook.shelfCode})`,
        createdAt: nowIso,
      };

      if (isCloudMode && authUser) {
        try {
          const batch = writeBatch(db);
          batch.set(doc(db, 'books', bookId), {
            ...newBook,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'transactions', txId), {
            ...newTx,
            createdAt: serverTimestamp(),
          });
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `books/${bookId}`);
        }
      } else {
        setLocalState((prev) => ({
          ...prev,
          books: [newBook, ...prev.books],
          transactions: [newTx, ...prev.transactions],
        }));
      }
      showFeedback('success', `Buku "${newBook.title}" berhasil ditambahkan ke katalog OPAC.`);
      return true;
    },
    [authUser, currentUser, isCloudMode, showFeedback]
  );

  const updateBook = useCallback(
    async (bookId: string, input: BookFormInput): Promise<boolean> => {
      if (!currentUser || currentUser.role !== 'admin') {
        showFeedback('error', 'Hanya akun Admin yang berwenang mengubah katalog.');
        return false;
      }

      const existing = books.find((b) => b.id === bookId);
      if (!existing) return false;
      const nowIso = new Date().toISOString();
      const txId = makeId('tx');
      const nextStatus = deriveBookStatus(
        input.availableCopies,
        existing.status === 'archived' ? 'available' : existing.status
      );
      const keywords = parseKeywordsInput(input.keywordsText);
      const title = input.title.trim();
      const author = input.author.trim();

      const updatedFields = {
        slug: slugifyBook(title, author),
        title,
        author,
        isbn: input.isbn.trim(),
        callNumber: input.callNumber.trim(),
        category: input.category.trim(),
        keywords: keywords.length > 0 ? keywords : existing.keywords,
        publisher: input.publisher.trim(),
        publishYear: input.publishYear,
        pages: input.pages,
        language: input.language.trim(),
        edition: input.edition.trim(),
        shelfCode: input.shelfCode.trim(),
        synopsis: input.synopsis.trim(),
        coverUrl: input.coverUrl.trim(),
        totalCopies: input.totalCopies,
        availableCopies: input.availableCopies,
        status: nextStatus,
      };

      const newTx: TransactionLog = {
        id: txId,
        type: 'catalog_update',
        bookId,
        bookTitle: updatedFields.title,
        memberId: '',
        memberName: '-',
        actorId: currentUser.uid,
        actorName: currentUser.displayName,
        amount: 0,
        notes: `Pembaruan inventaris (${updatedFields.availableCopies}/${updatedFields.totalCopies} tersedia)`,
        createdAt: nowIso,
      };

      if (isCloudMode && authUser) {
        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'books', bookId), {
            ...updatedFields,
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'transactions', txId), {
            ...newTx,
            createdAt: serverTimestamp(),
          });
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `books/${bookId}`);
        }
      } else {
        setLocalState((prev) => ({
          ...prev,
          books: prev.books.map((b) =>
            b.id === bookId ? { ...b, ...updatedFields, updatedAt: nowIso } : b
          ),
          transactions: [newTx, ...prev.transactions],
        }));
      }
      showFeedback('success', `Data katalog "${updatedFields.title}" berhasil diperbarui.`);
      return true;
    },
    [authUser, books, currentUser, isCloudMode, showFeedback]
  );

  const archiveBook = useCallback(
    async (bookId: string): Promise<boolean> => {
      if (!currentUser || currentUser.role !== 'admin') {
        showFeedback('error', 'Hanya akun Admin yang berwenang mengarsipkan buku.');
        return false;
      }

      const existing = books.find((b) => b.id === bookId);
      if (!existing) return false;
      const nowIso = new Date().toISOString();
      const txId = makeId('tx');

      const newTx: TransactionLog = {
        id: txId,
        type: 'catalog_update',
        bookId,
        bookTitle: existing.title,
        memberId: '',
        memberName: '-',
        actorId: currentUser.uid,
        actorName: currentUser.displayName,
        amount: 0,
        notes: 'Buku diarsipkan dari katalog OPAC oleh Admin',
        createdAt: nowIso,
      };

      if (isCloudMode && authUser) {
        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'books', bookId), {
            status: 'archived',
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'transactions', txId), {
            ...newTx,
            createdAt: serverTimestamp(),
          });
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `books/${bookId}`);
        }
      } else {
        setLocalState((prev) => ({
          ...prev,
          books: prev.books.map((b) =>
            b.id === bookId ? { ...b, status: 'archived', updatedAt: nowIso } : b
          ),
          transactions: [newTx, ...prev.transactions],
        }));
      }
      showFeedback('info', `Buku "${existing.title}" diarsipkan dari katalog OPAC.`);
      return true;
    },
    [authUser, books, currentUser, isCloudMode, showFeedback]
  );

  const restoreBook = useCallback(
    async (bookId: string): Promise<boolean> => {
      if (!currentUser || currentUser.role !== 'admin') {
        showFeedback('error', 'Hanya akun Admin yang berwenang memulihkan koleksi.');
        return false;
      }

      const existing = books.find((b) => b.id === bookId);
      if (!existing) return false;
      const nowIso = new Date().toISOString();
      const txId = makeId('tx');
      const restoredStatus = deriveBookStatus(existing.availableCopies, 'available');

      const newTx: TransactionLog = {
        id: txId,
        type: 'catalog_update',
        bookId,
        bookTitle: existing.title,
        memberId: '',
        memberName: '-',
        actorId: currentUser.uid,
        actorName: currentUser.displayName,
        amount: 0,
        notes: 'Buku dipulihkan kembali ke katalog OPAC oleh Admin',
        createdAt: nowIso,
      };

      if (isCloudMode && authUser) {
        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'books', bookId), {
            status: restoredStatus,
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'transactions', txId), {
            ...newTx,
            createdAt: serverTimestamp(),
          });
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `books/${bookId}`);
        }
      } else {
        setLocalState((prev) => ({
          ...prev,
          books: prev.books.map((b) =>
            b.id === bookId ? { ...b, status: restoredStatus, updatedAt: nowIso } : b
          ),
          transactions: [newTx, ...prev.transactions],
        }));
      }
      showFeedback('success', `Buku "${existing.title}" dipulihkan ke katalog OPAC.`);
      return true;
    },
    [authUser, books, currentUser, isCloudMode, showFeedback]
  );

  const deleteBook = useCallback(
    async (bookId: string): Promise<boolean> => {
      if (!currentUser || currentUser.role !== 'admin') {
        showFeedback('error', 'Hanya akun Admin yang berwenang menghapus koleksi.');
        return false;
      }

      const existing = books.find((b) => b.id === bookId);
      if (!existing) return false;

      const guard = canDeleteBook(bookId, loans);
      if (!guard.ok) {
        showFeedback('error', guard.reason || 'Buku tidak dapat dihapus.');
        return false;
      }

      const nowIso = new Date().toISOString();
      const txId = makeId('tx');

      const newTx: TransactionLog = {
        id: txId,
        type: 'catalog_update',
        bookId,
        bookTitle: existing.title,
        memberId: '',
        memberName: '-',
        actorId: currentUser.uid,
        actorName: currentUser.displayName,
        amount: 0,
        notes: 'Penghapusan permanen koleksi buku oleh Admin',
        createdAt: nowIso,
      };

      if (isCloudMode && authUser) {
        try {
          await deleteDoc(doc(db, 'books', bookId));
          await setDoc(doc(db, 'transactions', txId), {
            ...newTx,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `books/${bookId}`);
        }
      } else {
        setLocalState((prev) => ({
          ...prev,
          books: prev.books.filter((b) => b.id !== bookId),
          transactions: [newTx, ...prev.transactions],
        }));
      }
      showFeedback('info', `Koleksi "${existing.title}" telah dihapus permanen.`);
      return true;
    },
    [authUser, books, currentUser, isCloudMode, loans, showFeedback]
  );

  const updateMemberAccount = useCallback(
    async (uid: string, role: UserRole, status: MemberStatus): Promise<boolean> => {
      if (!currentUser || currentUser.role !== 'admin') {
        showFeedback('error', 'Hanya akun Admin yang berwenang mengubah peran peminjam.');
        return false;
      }

      const nowIso = new Date().toISOString();
      if (isCloudMode && authUser) {
        try {
          await updateDoc(doc(db, 'users', uid), {
            role,
            status,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
        }
      } else {
        setLocalState((prev) => ({
          ...prev,
          users: prev.users.map((u) =>
            u.uid === uid ? { ...u, role, status, updatedAt: nowIso } : u
          ),
        }));
      }
      showFeedback('success', 'Data peran dan status peminjam berhasil diperbarui.');
      return true;
    },
    [authUser, currentUser, isCloudMode, showFeedback]
  );

  const markNotificationRead = useCallback(
    async (notificationId: string) => {
      if (!currentUser) return;
      if (notificationId.startsWith('auto_')) {
        setReadAutoNotifs((prev) => (prev.includes(notificationId) ? prev : [...prev, notificationId]));
        return;
      }
      if (isCloudMode && authUser) {
        try {
          await updateDoc(doc(db, 'notifications', notificationId), { read: true });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
        }
      } else {
        setLocalState((prev) => ({
          ...prev,
          notifications: prev.notifications.map((n) =>
            n.id === notificationId ? { ...n, read: true } : n
          ),
        }));
      }
    },
    [authUser, currentUser, isCloudMode]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!currentUser) return;
    const autoIds = memberNotifications
      .filter((n) => n.id.startsWith('auto_') && !n.read)
      .map((n) => n.id);
    if (autoIds.length > 0) {
      setReadAutoNotifs((prev) => Array.from(new Set([...prev, ...autoIds])));
    }

    const persistedUnread = memberNotifications.filter((n) => !n.id.startsWith('auto_') && !n.read);
    if (persistedUnread.length === 0) return;

    if (isCloudMode && authUser) {
      try {
        const batch = writeBatch(db);
        for (const n of persistedUnread) {
          batch.update(doc(db, 'notifications', n.id), { read: true });
        }
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'notifications');
      }
    } else {
      setLocalState((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) =>
          n.memberId === currentUser.uid ? { ...n, read: true } : n
        ),
      }));
    }
  }, [authUser, currentUser, isCloudMode, memberNotifications]);

  const resetLocalDemo = useCallback(() => {
    const fresh: LocalSnapshotState = {
      books: createSeedBooks(),
      users: createSeedUsers(),
      loans: createSeedLoans(),
      reservations: createSeedReservations(),
      transactions: createSeedTransactions(),
      notifications: createSeedNotifications(),
    };
    setLocalState(fresh);
    setLocalPasswords(loadLocalPasswords());
    setReadAutoNotifs([]);
    showFeedback('info', 'Data perpustakaan lokal dikembalikan ke kondisi awal.');
  }, [showFeedback]);

  const value: LibraryContextValue = {
    theme,
    toggleTheme,
    activeTab,
    setActiveTab,
    authModalOpen,
    openAuthModal,
    closeAuthModal,
    authDiagnostic,
    clearAuthDiagnostic,
    authUser,
    authReady,
    isCloudMode,
    isAuthenticated,
    isLoadingData,
    currentUser,
    signInWithGoogle,
    signInWithCredentials,
    registerMemberAccount,
    signOutUser,
    books,
    users,
    loans,
    reservations,
    transactions,
    memberNotifications,
    unreadNotificationCount,
    feedback,
    clearFeedback,
    borrowBook,
    reserveBook,
    cancelReservation,
    requestReturn,
    validateReturn,
    markFinePaid,
    addBook,
    updateBook,
    archiveBook,
    restoreBook,
    deleteBook,
    updateMemberAccount,
    markNotificationRead,
    markAllNotificationsRead,
    seedCatalogToCloud,
    resetLocalDemo,
  };

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) {
    throw new Error('useLibrary must be used within LibraryProvider');
  }
  return ctx;
}
