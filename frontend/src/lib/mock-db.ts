import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Activity } from "@/types/activity";
import type { Attachment } from "@/types/attachment";
import type { Customer, CustomerStatus } from "@/types/customer";
import type { DashboardSummary } from "@/types/dashboard";
import type { Deal, DealStage } from "@/types/deal";
import type { Interaction, InteractionType } from "@/types/interaction";
import type { Task, TaskStatus } from "@/types/task";
import type { User } from "@/types/user";
import type { SavedView } from "@/types/view";

interface StoredUser extends User {
  passwordHash: string;
  resetToken: string | null;
  resetTokenExpires: string | null;
  isVerified: boolean;
  verificationToken: string | null;
  verificationExpires: string | null;
}

interface StoredCustomer extends Customer {
  owner_id: number | null;
  deleted_at: string | null;
}

interface StoredDeal {
  id: number;
  customer_id: number;
  title: string;
  amount: string;
  stage: DealStage;
  expected_close_date: string | null;
  notes: string | null;
  owner_id: number | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface StoredTask {
  id: number;
  title: string;
  description: string | null;
  due_date: string | null;
  status: TaskStatus;
  customer_id: number | null;
  deal_id: number | null;
  owner_id: number | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface StoredAttachment extends Attachment {
  data: Uint8Array;
}

export interface StoredView extends SavedView {
  owner_id?: number | null;
}

export interface MockDb {
  users: StoredUser[];
  customers: StoredCustomer[];
  interactions: Interaction[];
  deals: StoredDeal[];
  tasks: StoredTask[];
  activities: Activity[];
  attachments: StoredAttachment[];
  views: StoredView[];
  nextIds: {
    user: number;
    customer: number;
    interaction: number;
    deal: number;
    task: number;
    activity: number;
    attachment: number;
    view: number;
  };
}

const globalForSecret = globalThis as unknown as {
  __clientflowTokenSecret?: string;
  __clientflowSecretWarned?: boolean;
};

function getTokenSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  if (configured) return configured;
  if (!globalForSecret.__clientflowSecretWarned) {
    globalForSecret.__clientflowSecretWarned = true;
    console.warn(
      "[ClientFlow] JWT_SECRET is not set; using an ephemeral in-memory signing secret. Configure JWT_SECRET for persistent sessions across restarts.",
    );
  }
  if (!globalForSecret.__clientflowTokenSecret) {
    globalForSecret.__clientflowTokenSecret = crypto.randomBytes(32).toString("hex");
  }
  return globalForSecret.__clientflowTokenSecret;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const derived = crypto.scryptSync(password, salt, 32).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(derived, "hex"));
}

export function createAccessToken(user: User): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: String(user.id),
      email: user.email,
      name: user.name,
      role: user.role,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    }),
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getTokenSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function decodeAccessToken(token: string): {
  sub: string;
  email?: string;
  name?: string;
  role?: "admin" | "member";
  exp?: number;
} | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getTokenSecret())
    .update(payload)
    .digest("base64url");
  if (sig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8"));
    if (typeof parsed.exp === "number" && parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function daysFromToday(offsetDays: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3600 * 1000).toISOString();
}

export function shouldSeedDemoData(): boolean {
  const override = process.env.SEED_DEMO_DATA?.trim().toLowerCase();
  if (override === "true") return true;
  if (override === "false") return false;
  return process.env.NODE_ENV !== "production";
}

export function createInitialDb(): MockDb {
  if (!shouldSeedDemoData()) {
    return {
      users: [],
      customers: [],
      interactions: [],
      deals: [],
      tasks: [],
      activities: [],
      attachments: [],
      views: [],
      nextIds: {
        user: 1,
        customer: 1,
        interaction: 1,
        deal: 1,
        task: 1,
        activity: 1,
        attachment: 1,
        view: 1,
      },
    };
  }

  const now = new Date().toISOString();

  const users: StoredUser[] = [
    {
      id: 1,
      email: "admin@clientflow.dev",
      name: "Alex Morgan",
      role: "admin",
      created_at: hoursAgo(240),
      passwordHash: hashPassword("password123"),
      resetToken: null,
      resetTokenExpires: null,
      isVerified: true,
      verificationToken: null,
      verificationExpires: null,
    },
  ];

  const customers: StoredCustomer[] = [
    {
      id: 1,
      name: "Elena Rostova",
      email: "elena@northstarlabs.io",
      phone: "+1 (415) 555-0142",
      company: "Northstar Labs",
      status: "active",
      notes: "Enterprise pilot expanded to 120 seats across product & ops.",
      owner_id: null,
      created_at: hoursAgo(180),
      updated_at: hoursAgo(12),
      deleted_at: null,
    },
    {
      id: 2,
      name: "Marcus Vance",
      email: "mvance@heliosfreight.com",
      phone: "+1 (312) 555-0198",
      company: "Helios Freight",
      status: "active",
      notes: "Quarterly renewal scheduled; interested in analytics add-on.",
      owner_id: null,
      created_at: hoursAgo(140),
      updated_at: hoursAgo(24),
      deleted_at: null,
    },
    {
      id: 3,
      name: "Priya Nair",
      email: "priya@veridianhealth.org",
      phone: "+1 (617) 555-0174",
      company: "Veridian Health",
      status: "lead",
      notes: "Requested security questionnaire and SOC2 summary.",
      owner_id: null,
      created_at: hoursAgo(72),
      updated_at: hoursAgo(6),
      deleted_at: null,
    },
    {
      id: 4,
      name: "Daniel Cho",
      email: "dcho@kestrelrobotics.ai",
      phone: "+1 (206) 555-0165",
      company: "Kestrel Robotics",
      status: "lead",
      notes: "Inbound demo request from engineering operations team.",
      owner_id: null,
      created_at: hoursAgo(48),
      updated_at: hoursAgo(4),
      deleted_at: null,
    },
    {
      id: 5,
      name: "Claire Beaumont",
      email: "claire@ateliercloud.co",
      phone: "+1 (646) 555-0119",
      company: "Atelier Cloud",
      status: "inactive",
      notes: "Paused rollout until Q3 budget cycle.",
      owner_id: null,
      created_at: hoursAgo(300),
      updated_at: hoursAgo(96),
      deleted_at: null,
    },
  ];

  const interactions: Interaction[] = [
    {
      id: 1,
      customer_id: 1,
      interaction_type: "meeting",
      summary: "Executive QBR and expansion scope review",
      details: "Confirmed 40 additional seats for EMEA onboarding next month.",
      occurred_at: hoursAgo(8),
      created_at: hoursAgo(8),
    },
    {
      id: 2,
      customer_id: 2,
      interaction_type: "call",
      summary: "Renewal pricing walkthrough with procurement",
      details: "Discussed multi-year discount tiers and SLA terms.",
      occurred_at: hoursAgo(20),
      created_at: hoursAgo(20),
    },
    {
      id: 3,
      customer_id: 3,
      interaction_type: "email",
      summary: "Sent security documentation and compliance packet",
      details: "Shared SOC2 Type II report and data residency overview.",
      occurred_at: hoursAgo(5),
      created_at: hoursAgo(5),
    },
    {
      id: 4,
      customer_id: 4,
      interaction_type: "note",
      summary: "Discovery notes from technical architecture call",
      details: "Needs SSO integration and CSV import for 4,500 legacy contacts.",
      occurred_at: hoursAgo(3),
      created_at: hoursAgo(3),
    },
  ];

  const deals: StoredDeal[] = [
    {
      id: 1,
      customer_id: 1,
      title: "Northstar EMEA Seat Expansion",
      amount: "48000.00",
      stage: "negotiation",
      expected_close_date: daysFromToday(10),
      notes: "Redlining final MSA clauses.",
      owner_id: null,
      created_at: hoursAgo(120),
      updated_at: hoursAgo(8),
      deleted_at: null,
    },
    {
      id: 2,
      customer_id: 2,
      title: "Helios Annual Analytics Add-On",
      amount: "24500.00",
      stage: "proposal",
      expected_close_date: daysFromToday(18),
      notes: "Proposal delivered to VP of Operations.",
      owner_id: null,
      created_at: hoursAgo(90),
      updated_at: hoursAgo(20),
      deleted_at: null,
    },
    {
      id: 3,
      customer_id: 3,
      title: "Veridian Team Rollout",
      amount: "18000.00",
      stage: "qualified",
      expected_close_date: daysFromToday(25),
      notes: "Pending info-sec signoff.",
      owner_id: null,
      created_at: hoursAgo(60),
      updated_at: hoursAgo(5),
      deleted_at: null,
    },
    {
      id: 4,
      customer_id: 1,
      title: "Northstar Core Enterprise License",
      amount: "65000.00",
      stage: "won",
      expected_close_date: daysFromToday(-12),
      notes: "Signed annual contract.",
      owner_id: null,
      created_at: hoursAgo(220),
      updated_at: hoursAgo(100),
      deleted_at: null,
    },
    {
      id: 5,
      customer_id: 5,
      title: "Atelier Cloud Starter Package",
      amount: "9500.00",
      stage: "lost",
      expected_close_date: daysFromToday(-5),
      notes: "Deferred to next fiscal year.",
      owner_id: null,
      created_at: hoursAgo(250),
      updated_at: hoursAgo(96),
      deleted_at: null,
    },
  ];

  const tasks: StoredTask[] = [
    {
      id: 1,
      title: "Send revised MSA redlines to Northstar legal",
      description: "Include updated DPA addendum.",
      due_date: daysFromToday(0),
      status: "pending",
      customer_id: 1,
      deal_id: 1,
      owner_id: null,
      created_at: hoursAgo(30),
      updated_at: hoursAgo(8),
      deleted_at: null,
    },
    {
      id: 2,
      title: "Follow up with Helios procurement on tier pricing",
      description: "Confirm 24-month vs 12-month preference.",
      due_date: daysFromToday(-1),
      status: "pending",
      customer_id: 2,
      deal_id: 2,
      owner_id: null,
      created_at: hoursAgo(40),
      updated_at: hoursAgo(15),
      deleted_at: null,
    },
    {
      id: 3,
      title: "Schedule technical onboarding workshop with Kestrel",
      description: "Cover SSO & CSV import flow.",
      due_date: daysFromToday(3),
      status: "pending",
      customer_id: 4,
      deal_id: null,
      owner_id: null,
      created_at: hoursAgo(10),
      updated_at: hoursAgo(2),
      deleted_at: null,
    },
    {
      id: 4,
      title: "Share SOC2 compliance summary with Veridian",
      description: "Delivered via secure portal.",
      due_date: daysFromToday(-2),
      status: "done",
      customer_id: 3,
      deal_id: 3,
      owner_id: null,
      created_at: hoursAgo(50),
      updated_at: hoursAgo(5),
      deleted_at: null,
    },
  ];

  const activities: Activity[] = [
    {
      id: 1,
      entity_type: "interaction",
      entity_id: 4,
      action: "create",
      actor: "admin@clientflow.dev",
      details: "[customer #4] Kestrel Robotics · Discovery notes from technical architecture call",
      created_at: hoursAgo(3),
    },
    {
      id: 2,
      entity_type: "interaction",
      entity_id: 3,
      action: "create",
      actor: "admin@clientflow.dev",
      details: "[customer #3] Veridian Health · Sent security documentation and compliance packet",
      created_at: hoursAgo(5),
    },
    {
      id: 3,
      entity_type: "deal",
      entity_id: 1,
      action: "stage_changed",
      actor: "admin@clientflow.dev",
      details: "proposal -> negotiation",
      created_at: hoursAgo(8),
    },
    {
      id: 4,
      entity_type: "interaction",
      entity_id: 1,
      action: "create",
      actor: "admin@clientflow.dev",
      details: "[customer #1] Northstar Labs · Executive QBR and expansion scope review",
      created_at: hoursAgo(8),
    },
    {
      id: 5,
      entity_type: "interaction",
      entity_id: 2,
      action: "create",
      actor: "admin@clientflow.dev",
      details: "[customer #2] Helios Freight · Renewal pricing walkthrough with procurement",
      created_at: hoursAgo(20),
    },
    {
      id: 6,
      entity_type: "customer",
      entity_id: 3,
      action: "create",
      actor: "admin@clientflow.dev",
      details: "Created customer Veridian Health",
      created_at: hoursAgo(72),
    },
    {
      id: 7,
      entity_type: "deal",
      entity_id: 4,
      action: "stage_changed",
      actor: "admin@clientflow.dev",
      details: "negotiation -> won",
      created_at: hoursAgo(100),
    },
  ];

  const views: StoredView[] = [
    {
      id: 1,
      name: "Active Enterprise Accounts",
      entity_type: "customers",
      filters: { status: "active" },
      sort: "name:asc",
      owner_id: null,
      created_at: now,
    },
    {
      id: 2,
      name: "Closing Deals Pipeline",
      entity_type: "deals",
      filters: { stage: "negotiation" },
      sort: "expected_close_date:asc",
      owner_id: null,
      created_at: now,
    },
  ];

  return {
    users,
    customers,
    interactions,
    deals,
    tasks,
    activities,
    attachments: [],
    views,
    nextIds: {
      user: 2,
      customer: 6,
      interaction: 5,
      deal: 6,
      task: 5,
      activity: 8,
      attachment: 1,
      view: 3,
    },
  };
}

const DB_FILE = path.join(os.tmpdir(), "clientflow-db.json");

interface PersistedAttachment extends Omit<StoredAttachment, "data"> {
  dataBase64: string;
}

interface PersistedMockDb extends Omit<MockDb, "attachments"> {
  attachments: PersistedAttachment[];
}

function loadDbFromDisk(): MockDb | null {
  try {
    if (!fs.existsSync(DB_FILE)) return null;
    const raw = fs.readFileSync(DB_FILE, "utf-8");
    const parsed = JSON.parse(raw) as PersistedMockDb;
    if (!parsed || !Array.isArray(parsed.customers) || !Array.isArray(parsed.users)) {
      return null;
    }
    return {
      ...parsed,
      attachments: (parsed.attachments ?? []).map((a) => ({
        id: a.id,
        entity_type: a.entity_type,
        entity_id: a.entity_id,
        filename: a.filename,
        content_type: a.content_type,
        size_bytes: a.size_bytes,
        created_at: a.created_at,
        data: new Uint8Array(Buffer.from(a.dataBase64 || "", "base64")),
      })),
    };
  } catch {
    return null;
  }
}

export function saveDb(db: MockDb): void {
  try {
    const serialized: PersistedMockDb = {
      ...db,
      attachments: db.attachments.map((a) => ({
        id: a.id,
        entity_type: a.entity_type,
        entity_id: a.entity_id,
        filename: a.filename,
        content_type: a.content_type,
        size_bytes: a.size_bytes,
        created_at: a.created_at,
        dataBase64: Buffer.from(a.data).toString("base64"),
      })),
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(serialized), "utf-8");
  } catch {
    // Ignore filesystem errors in read-only runtimes
  }
}

const globalForDb = globalThis as unknown as { __clientflowMockDb?: MockDb };

export function getDb(): MockDb {
  if (!globalForDb.__clientflowMockDb) {
    globalForDb.__clientflowMockDb = loadDbFromDisk() ?? createInitialDb();
  }
  return globalForDb.__clientflowMockDb;
}

export function sanitizeUser(u: StoredUser): User {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    created_at: u.created_at,
  };
}

export function addActivity(
  db: MockDb,
  entity_type: string,
  entity_id: number,
  action: string,
  actor: string | null = null,
  details: string | null = null,
) {
  db.activities.unshift({
    id: db.nextIds.activity++,
    entity_type,
    entity_id,
    action,
    actor,
    details,
    created_at: new Date().toISOString(),
  });
}

export function serializeDeal(db: MockDb, deal: StoredDeal): Deal {
  const customer = db.customers.find((c) => c.id === deal.customer_id);
  return {
    id: deal.id,
    customer_id: deal.customer_id,
    title: deal.title,
    amount: Number(deal.amount).toFixed(2),
    stage: deal.stage,
    expected_close_date: deal.expected_close_date,
    notes: deal.notes,
    created_at: deal.created_at,
    updated_at: deal.updated_at,
    customer: customer
      ? {
          id: customer.id,
          name: customer.name,
          email: customer.email,
          company: customer.company,
        }
      : {
          id: deal.customer_id,
          name: `Customer #${deal.customer_id}`,
          email: "",
          company: null,
        },
  };
}

export function serializeTask(db: MockDb, task: StoredTask): Task {
  const customer = task.customer_id
    ? db.customers.find((c) => c.id === task.customer_id)
    : undefined;
  const deal = task.deal_id ? db.deals.find((d) => d.id === task.deal_id) : undefined;
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    due_date: task.due_date,
    status: task.status,
    customer_id: task.customer_id,
    deal_id: task.deal_id,
    created_at: task.created_at,
    updated_at: task.updated_at,
    customer: customer
      ? {
          id: customer.id,
          name: customer.name,
          email: customer.email,
          company: customer.company,
        }
      : null,
    deal: deal
      ? {
          id: deal.id,
          title: deal.title,
          stage: deal.stage,
        }
      : null,
  };
}

export function canAccessRecord(
  user: { id: number; role: "admin" | "member" },
  ownerId: number | null | undefined,
): boolean {
  if (user.role === "admin") return true;
  return ownerId !== null && ownerId !== undefined && ownerId === user.id;
}

export function serializeView(v: StoredView): SavedView {
  return {
    id: v.id,
    name: v.name,
    entity_type: v.entity_type,
    filters: v.filters,
    sort: v.sort,
    created_at: v.created_at,
  };
}

export function serializeCustomer(c: StoredCustomer): Customer {
  return {
    id: c.id,
    name: c.name,
    email: c.email,
    phone: c.phone,
    company: c.company,
    status: c.status,
    notes: c.notes,
    created_at: c.created_at,
    updated_at: c.updated_at,
  };
}

export function buildDashboardSummary(
  db: MockDb,
  user?: { id: number; role: "admin" | "member" },
): DashboardSummary {
  const canSee = (ownerId: number | null) => !user || canAccessRecord(user, ownerId);

  const activeCustomers = db.customers.filter((c) => !c.deleted_at && canSee(c.owner_id));
  const allowedCustomerIds = new Set(activeCustomers.map((c) => c.id));
  const byStatus: Record<CustomerStatus, number> = { lead: 0, active: 0, inactive: 0 };
  for (const c of activeCustomers) {
    byStatus[c.status] = (byStatus[c.status] ?? 0) + 1;
  }

  const activeDeals = db.deals.filter((d) => !d.deleted_at && canSee(d.owner_id));
  const openStages = new Set<DealStage>(["qualified", "proposal", "negotiation"]);
  const byStage: Record<DealStage, number> = {
    qualified: 0,
    proposal: 0,
    negotiation: 0,
    won: 0,
    lost: 0,
  };
  let openCount = 0;
  let wonCount = 0;
  let lostCount = 0;
  let openValue = 0;

  for (const d of activeDeals) {
    byStage[d.stage] = (byStage[d.stage] ?? 0) + 1;
    if (openStages.has(d.stage)) {
      openCount++;
      openValue += Number(d.amount) || 0;
    } else if (d.stage === "won") {
      wonCount++;
    } else if (d.stage === "lost") {
      lostCount++;
    }
  }

  const activeTasks = db.tasks.filter((t) => !t.deleted_at && canSee(t.owner_id));
  const today = new Date().toISOString().slice(0, 10);
  const pendingCount = activeTasks.filter((t) => t.status === "pending").length;
  const doneCount = activeTasks.filter((t) => t.status === "done").length;
  const overdueCount = activeTasks.filter(
    (t) => t.status === "pending" && t.due_date !== null && t.due_date < today,
  ).length;

  const recentInteractions = [...db.interactions]
    .filter((i) => allowedCustomerIds.has(i.customer_id))
    .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at) || b.id - a.id)
    .slice(0, 8)
    .map((i) => {
      const c = db.customers.find((cust) => cust.id === i.customer_id);
      return {
        id: i.id,
        customer_id: i.customer_id,
        customer_name: c ? c.name : null,
        interaction_type: i.interaction_type,
        summary: i.summary,
        occurred_at: i.occurred_at,
      };
    });

  const recentDeals = [...activeDeals]
    .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id)
    .slice(0, 5)
    .map((d) => {
      const c = db.customers.find((cust) => cust.id === d.customer_id);
      return {
        id: d.id,
        title: d.title,
        amount: Number(d.amount).toFixed(2),
        stage: d.stage,
        customer_name: c ? c.name : null,
        created_at: d.created_at,
      };
    });

  return {
    customers: { total: activeCustomers.length, by_status: byStatus },
    deals: {
      total: activeDeals.length,
      open_count: openCount,
      won_count: wonCount,
      lost_count: lostCount,
      open_value: openValue.toFixed(2),
      by_stage: byStage,
    },
    tasks: {
      total: activeTasks.length,
      pending: pendingCount,
      done: doneCount,
      overdue: overdueCount,
    },
    recent_activity: recentInteractions,
    recent_deals: recentDeals,
  };
}

export function hashUserPassword(password: string): string {
  return hashPassword(password);
}

export function registerOrAuthenticateTokenUser(
  db: MockDb,
  authHeader: string | null,
): StoredUser | null {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7).trim();
  const decoded = decodeAccessToken(token);
  if (!decoded?.sub) return null;
  const id = Number(decoded.sub);
  if (!Number.isInteger(id) || id <= 0) return null;
  const user = db.users.find((u) => u.id === id);
  return user ?? null;
}

export function parseCsvRows(text: string): Array<Record<string, string>> {
  const clean = text.replace(/^\uFEFF/, "");
  const lines: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === '"') {
      if (inQuotes && clean[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
        current += ch;
      }
    } else if ((ch === "\n" || ch === "\r") && !inQuotes) {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      if (current.trim().length > 0) lines.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim().length > 0) lines.push(current);
  if (lines.length === 0) return [];

  const splitLine = (line: string): string[] => {
    const cells: string[] = [];
    let cell = "";
    let q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (q && line[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          q = !q;
        }
      } else if (ch === "," && !q) {
        cells.push(cell);
        cell = "";
      } else {
        cell += ch;
      }
    }
    cells.push(cell);
    return cells;
  };

  const headers = splitLine(lines[0]).map((h) => h.trim());
  const rows: Array<Record<string, string>> = [];
  for (let i = 1; i < lines.length; i++) {
    const values = splitLine(lines[i]);
    const row: Record<string, string> = {};
    for (let j = 0; j < headers.length; j++) {
      row[headers[j]] = values[j] ?? "";
    }
    rows.push(row);
  }
  return rows;
}

export function isValidInteractionType(val: string): val is InteractionType {
  return val === "note" || val === "call" || val === "email" || val === "meeting";
}
