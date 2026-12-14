// Mirrors backend/prisma/schema.prisma enums so the prototype maps 1:1 to the future API.
export type UserType = "ADMIN" | "STAFF" | "CUSTOMER";

export type BookingStatus =
  | "PENDING_APPROVAL"
  | "AWAITING_PAYMENT"
  | "CONFIRMED"
  | "REJECTED"
  | "CANCELLATION_REQUESTED"
  | "CANCELLED"
  | "COMPLETED";

export type PaymentStatus =
  | "UNPAID"
  | "PARTIALLY_PAID"
  | "PAID"
  | "VERIFICATION_PENDING"
  | "FAILED"
  | "REFUNDED"
  | "PARTIALLY_REFUNDED";

export type TransactionType = "DEPOSIT" | "BALANCE" | "FULL" | "REFUND";

export type DepartureStatus = "SCHEDULED" | "CONFIRMED" | "DEPARTED" | "COMPLETED" | "CANCELLED";

export type Category = "Adventure" | "Culture" | "Coastal" | "Wildlife" | "Culinary" | "Polar";
export type Region = "Europe" | "Asia" | "Africa" | "South America" | "Arctic";
export type Difficulty = "Easy" | "Moderate" | "Challenging";

export type SceneVariant = "peaks" | "dunes" | "coast" | "hills" | "aurora";

export interface ScenePalette {
  variant: SceneVariant;
  sky: [string, string];
  sun: string;
  layers: [string, string, string, string];
}

export interface ItineraryDay {
  day: string; // "1" or "2–3"
  title: string;
  detail: string;
}

export interface Tour {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  country: string;
  region: Region;
  category: Category;
  difficulty: Difficulty;
  durationDays: number;
  basePrice: number; // per person, USD
  singleSupplement: number;
  maxGroup: number;
  minToGuarantee: number;
  rating: number;
  reviewCount: number;
  highlights: string[];
  inclusions: string[];
  itinerary: ItineraryDay[];
  scene: ScenePalette;
  active: boolean;
  featured?: boolean;
}

export interface Departure {
  id: string;
  tourId: string;
  startDate: string; // ISO date
  endDate: string;
  capacity: number;
  price: number; // per person for this departure
  status: DepartureStatus;
  guide: string;
}

export interface Traveller {
  firstName: string;
  lastName: string;
  email?: string;
  dob?: string;
}

export interface HistoryEntry {
  at: string;
  by: string;
  action: string;
  note?: string;
}

export interface Booking {
  id: string;
  ref: string;
  tourId: string;
  departureId: string;
  customerId: string;
  travellers: Traveller[];
  singleRooms: number;
  phone: string;
  requests?: string;
  subtotal: number;
  total: number;
  depositDue: number;
  amountPaid: number;
  amountRefunded: number;
  status: BookingStatus;
  statusBeforeCancelRequest?: BookingStatus;
  paymentStatus: PaymentStatus;
  createdAt: string;
  paymentDeadline?: string;
  rejectionReason?: string;
  cancelReason?: string;
  history: HistoryEntry[];
}

export interface Transaction {
  id: string;
  bookingId: string;
  type: TransactionType;
  amount: number;
  method: "Card" | "Bank transfer" | "Refund to card";
  verified: boolean;
  reference: string;
  createdAt: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  password: string;
  type: UserType;
  phone?: string;
  country?: string;
  joinedAt: string;
}

export interface Notification {
  id: string;
  audience: "STAFF" | string; // "STAFF" for the back office, otherwise a customer id
  title: string;
  body: string;
  at: string;
  read: boolean;
  link?: string;
  tone: "info" | "success" | "warning" | "danger";
}

export interface Review {
  name: string;
  from: string;
  tourId: string;
  rating: number;
  text: string;
}
