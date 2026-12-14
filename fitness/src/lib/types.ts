export type User = {
  id: string;
  name: string;
  email: string;
  image?: string | null | undefined;
  emailVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type Member = {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role?: string;
  createdAt: Date;
  updatedAt: Date;
};

//Used for displaying member information in the member dashboard
export type MemberInfo = {
  // Null until the member logs a check-in.
  weight: number | null;
  weightGoal: number | null;
  firstName: string;
  lastName: string;
  email: string;
};

export type MemberWithBookingsAndMetrics = Member & {
  bookings: Booking[];
  metrics: HealthMetric[];
};

export type HealthMetric = {
  weightGoal: number;
  weight: number;
  memberId: number;
  id: number;
  timestamp: Date;
};

export type Booking = {
  classSessionId: number;
  memberId: number;
  classSession: ClassSession & {
    room?: Room;
    trainer?: Trainer;
  };
  id: number;
  createdAt: Date;
};

export type Trainer = {
  id: number;
  userId?: string | null;
  email: string;
  name: string;
};

//Slimmed down trainer type for use in GroupClass.tsx and ClassManagement.tsx
export type TrainerSlim = Pick<Trainer, "id" | "name">;

export type Room = {
  capacity: number;
  id: number;
  name: string;
};

export type ClassSessionWithRoomAndTrainer = ClassSession & {
  room: Room;
  trainer: Trainer;
  _count?: {
    bookings: number;
  };
};

export type ClassSession = {
  capacity: number;
  dateTime: Date;
  durationMinutes: number;
  id: number;
  name: string;
  roomId: number;
  trainerId: number;
};

export type AdminMemberSummary = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  createdAt: Date;
  _count: { bookings: number };
};

export type TrainerSessionAttendee = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
};

export type TrainerScheduleSession = ClassSession & {
  room: Room;
  bookings: {
    id: number;
    memberId: number;
    classSessionId: number;
    createdAt: Date;
    member: TrainerSessionAttendee;
  }[];
};
