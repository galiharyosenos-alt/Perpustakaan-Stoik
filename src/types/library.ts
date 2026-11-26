export type UserRole = 'member' | 'staff' | 'admin';
export type MemberStatus = 'active' | 'suspended';
export type BookStatus = 'available' | 'out_of_stock' | 'archived';
export type LoanStatus = 'active' | 'return_requested' | 'returned' | 'overdue';
export type BookCondition = 'none' | 'good' | 'minor_wear' | 'damaged';
export type ReservationStatus = 'waiting' | 'ready' | 'fulfilled' | 'cancelled';
export type TransactionType =
  | 'borrow'
  | 'reserve'
  | 'return'
  | 'fine_paid'
  | 'catalog_add'
  | 'catalog_update';
export type NotificationType =
  | 'due_soon'
  | 'overdue'
  | 'reservation_ready'
  | 'return_validated';
export type ThemeMode = 'light' | 'dark';
export type WorkspaceTab = 'catalog' | 'member' | 'staff' | 'admin';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  status: MemberStatus;
  memberCode: string;
  activeLoansCount: number;
  totalUnpaidFine: number;
  createdAt: string;
  updatedAt: string;
}

export interface Book {
  id: string;
  title: string;
  author: string;
  isbn: string;
  category: string;
  publisher: string;
  publishYear: number;
  pages: number;
  shelfCode: string;
  synopsis: string;
  coverUrl: string;
  totalCopies: number;
  availableCopies: number;
  reservedCopies: number;
  status: BookStatus;
  createdAt: string;
  updatedAt: string;
}

export interface BookFormInput {
  title: string;
  author: string;
  isbn: string;
  category: string;
  publisher: string;
  publishYear: number;
  pages: number;
  shelfCode: string;
  synopsis: string;
  coverUrl: string;
  totalCopies: number;
  availableCopies: number;
}

export interface Loan {
  id: string;
  loanCode: string;
  bookId: string;
  bookTitle: string;
  bookAuthor: string;
  bookIsbn: string;
  memberId: string;
  memberName: string;
  memberCode: string;
  borrowedAt: string;
  dueAt: string;
  returnedAt: string;
  returnRequestedAt: string;
  conditionOnReturn: BookCondition;
  status: LoanStatus;
  lateDays: number;
  fineAmount: number;
  finePaid: boolean;
  validatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Reservation {
  id: string;
  reservationCode: string;
  bookId: string;
  bookTitle: string;
  bookAuthor: string;
  memberId: string;
  memberName: string;
  memberCode: string;
  status: ReservationStatus;
  queuePosition: number;
  reservedAt: string;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionLog {
  id: string;
  type: TransactionType;
  bookId: string;
  bookTitle: string;
  memberId: string;
  memberName: string;
  actorId: string;
  actorName: string;
  amount: number;
  notes: string;
  createdAt: string;
}

export interface LibraryNotification {
  id: string;
  memberId: string;
  loanId: string;
  bookTitle: string;
  type: NotificationType;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}
