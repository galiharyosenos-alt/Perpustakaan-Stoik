import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

export const BOOTSTRAPPED_ADMIN_EMAIL = 'galiharyosenos@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function mapFirebaseAuthError(error: unknown): {
  message: string;
  canOpenNewTab: boolean;
} {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: string }).code)
      : '';
  const rawMessage = error instanceof Error ? error.message : String(error);

  if (code === 'auth/popup-blocked') {
    return {
      message:
        'Popup login Google diblokir oleh browser atau iframe. Izinkan popup atau buka aplikasi di tab baru, atau gunakan Akun Khusus Perpustakaan di bawah.',
      canOpenNewTab: true,
    };
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return {
      message:
        'Jendela login Google ditutup sebelum selesai. Silakan coba lagi atau masuk menggunakan Akun Khusus Perpustakaan.',
      canOpenNewTab: false,
    };
  }
  if (code === 'auth/unauthorized-domain') {
    return {
      message: `Domain pratinjau (${typeof window !== 'undefined' ? window.location.hostname : ''}) belum terdaftar di Firebase Authorized Domains. Gunakan Akun Khusus Perpustakaan untuk akses penuh, atau tambahkan domain ini di Firebase Console > Authentication > Settings.`,
      canOpenNewTab: true,
    };
  }
  if (code === 'auth/operation-not-supported-in-this-environment') {
    return {
      message:
        'Login popup Google tidak didukung di lingkungan tertanam (iframe) ini. Buka aplikasi di tab baru atau masuk menggunakan Akun Khusus Perpustakaan.',
      canOpenNewTab: true,
    };
  }
  if (code === 'auth/network-request-failed') {
    return {
      message: 'Koneksi jaringan ke layanan Google Authentication gagal. Periksa koneksi internet Anda.',
      canOpenNewTab: false,
    };
  }
  return {
    message: `Login Google gagal (${code || rawMessage}). Silakan gunakan Akun Khusus Perpustakaan atau coba buka di tab baru.`,
    canOpenNewTab: true,
  };
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

testConnection();
