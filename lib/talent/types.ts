export type ResponseStatus = 'available' | 'unavailable' | 'claimed' | 'approved' | 'declined';

export type Talent = {
  id: string;
  name: string;
  email: string;
  instagram: string;
  active: boolean;
  avail: string[];
  createdAt: string;
  sample?: boolean;
};

export type JobResponse = {
  status: ResponseStatus;
  at: string;
};

export type JobUpdate = {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  at: string;
};

export type Job = {
  id: string;
  clientName: string;
  role: string;
  date: string;
  callTime: string;
  duration: string;
  area: string;
  hideArea: boolean;
  address: string;
  slots: number;
  pay: number;
  brief: string;
  status: 'open' | 'filled' | 'closed';
  createdAt: string;
  sample?: boolean;
  responses: Record<string, JobResponse>;
  updates: JobUpdate[];
};

export type Invite = {
  id: string;
  talentId: string;
  tokenHash: string;
  codeHash: string;
  expiresAt: string;
  used: boolean;
};

export type Session = {
  id: string;
  talentId: string;
  expiresAt: string;
};

export type PairCode = {
  talentId: string;
  codeHash: string;
  expiresAt: string;
};

export type PushSub = {
  talentId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
};

export type Notice = {
  id: string;
  talentId: string;
  title: string;
  body: string;
  url: string;
  at: string;
};

export type BoardState = {
  talent: Talent[];
  jobs: Job[];
  invites: Invite[];
  sessions: Session[];
  pairs: PairCode[];
  push: PushSub[];
  notices: Notice[];
  seeded: boolean;
};

export type JobInput = {
  id?: string;
  clientName: string;
  role: string;
  date: string;
  callTime: string;
  duration: string;
  area: string;
  hideArea: boolean;
  address: string;
  slots: number;
  pay: number;
  brief: string;
};

export type TalentJobView = {
  id: string;
  role: string;
  sample: boolean;
  date: string;
  duration: string;
  area: string | null;
  pay: number;
  slots: number;
  booked: number;
  status: Job['status'];
  createdAt: string;
  myResponse: ResponseStatus | null;
  callTime?: string;
  address?: string;
  brief?: string;
  updates?: { id: string; authorName: string; body: string; at: string }[];
};

export type ApplicantView = {
  talentId: string;
  name: string;
  email: string;
  instagram: string;
  status: ResponseStatus;
  at: string;
  conflict: { jobId: string; role: string } | null;
};

export type AdminJobView = Job & {
  applicants: ApplicantView[];
  freeThatDay: { talentId: string; name: string }[];
};
