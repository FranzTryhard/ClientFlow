import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  addActivity,
  buildDashboardSummary,
  createAccessToken,
  getDb,
  hashUserPassword,
  isValidInteractionType,
  parseCsvRows,
  registerOrAuthenticateTokenUser,
  sanitizeUser,
  saveDb,
  serializeCustomer,
  serializeDeal,
  serializeTask,
  verifyPassword,
} from "@/lib/mock-db";
import type { CustomerStatus } from "@/types/customer";
import type { DealStage } from "@/types/deal";
import type { TaskStatus } from "@/types/task";

function jsonError(detail: string, status: number) {
  return NextResponse.json({ detail }, { status });
}

function cleanOptional(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const s = String(value).trim();
  return s.length > 0 ? s : null;
}

function parsePagination(url: URL) {
  const limitRaw = Number(url.searchParams.get("limit") ?? "50");
  const offsetRaw = Number(url.searchParams.get("offset") ?? "0");
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(1, Math.trunc(limitRaw)), 100) : 50;
  const offset = Number.isFinite(offsetRaw) ? Math.max(0, Math.trunc(offsetRaw)) : 0;
  return { limit, offset };
}

function compareValues(a: unknown, b: unknown, dir: "asc" | "desc"): number {
  const factor = dir === "asc" ? 1 : -1;
  if (a === b) return 0;
  if (a === null || a === undefined) return 1;
  if (b === null || b === undefined) return -1;
  if (typeof a === "number" && typeof b === "number") return (a - b) * factor;
  return String(a).localeCompare(String(b)) * factor;
}

function csvCell(val: unknown): string {
  const s = val === null || val === undefined ? "" : String(val);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

async function handleRequest(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  const db = getDb();
  const method = req.method.toUpperCase();
  const url = new URL(req.url);
  const segments = path ?? [];
  const authHeader = req.headers.get("authorization");

  const getCurrentUser = () => registerOrAuthenticateTokenUser(db, authHeader);
  const canAccessRecord = (
    user: { id: number; role: "admin" | "member" },
    ownerId: number | null,
  ) => user.role === "admin" || ownerId === null || ownerId === user.id;

  // ---------------- AUTH ----------------
  if (segments[0] === "auth") {
    const sub = segments[1];
    if (sub === "register" && method === "POST") {
      const body = (await req.json().catch(() => null)) as {
        email?: string;
        password?: string;
        name?: string;
        role?: "admin" | "member";
      } | null;
      const email = body?.email?.trim().toLowerCase() ?? "";
      const password = body?.password ?? "";
      const name = body?.name?.trim() ?? "";
      if (!email || !email.includes("@")) return jsonError("Invalid email.", 422);
      if (password.length < 8) return jsonError("Password must be at least 8 characters.", 422);
      if (!name) return jsonError("Name must not be blank.", 422);

      if (db.users.some((u) => u.email === email)) {
        return jsonError("Email already registered", 409);
      }

      const role = db.users.length === 0 ? "admin" : "member";
      const user = {
        id: db.nextIds.user++,
        email,
        name,
        role: role as "admin" | "member",
        created_at: new Date().toISOString(),
        passwordHash: hashUserPassword(password),
        resetToken: null,
        resetTokenExpires: null,
        isVerified: false,
        verificationToken: crypto.randomBytes(24).toString("base64url"),
        verificationExpires: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
      };
      db.users.push(user);
      addActivity(db, "user", user.id, "register", user.email, user.email);
      const token = createAccessToken(sanitizeUser(user));
      return NextResponse.json(
        { access_token: token, token_type: "bearer", user: sanitizeUser(user) },
        { status: 201 },
      );
    }

    if (sub === "login" && method === "POST") {
      const body = (await req.json().catch(() => null)) as {
        email?: string;
        password?: string;
      } | null;
      const email = body?.email?.trim().toLowerCase() ?? "";
      const password = body?.password ?? "";
      const user = db.users.find((u) => u.email === email);
      if (!user || !verifyPassword(password, user.passwordHash)) {
        return jsonError("Invalid credentials", 401);
      }
      addActivity(db, "user", user.id, "login", user.email, user.email);
      const token = createAccessToken(sanitizeUser(user));
      return NextResponse.json({
        access_token: token,
        token_type: "bearer",
        user: sanitizeUser(user),
      });
    }

    if (sub === "me" && method === "GET") {
      const user = getCurrentUser();
      if (!user) return jsonError("Not authenticated", 401);
      return NextResponse.json(sanitizeUser(user));
    }

    if (sub === "me" && method === "PATCH") {
      const user = getCurrentUser();
      if (!user) return jsonError("Not authenticated", 401);
      const body = (await req.json().catch(() => null)) as { name?: string } | null;
      const nextName = body?.name?.trim() ?? "";
      if (!nextName) return jsonError("Name must not be blank.", 422);
      user.name = nextName;
      addActivity(db, "user", user.id, "profile_updated", user.email, nextName);
      return NextResponse.json(sanitizeUser(user));
    }

    if (sub === "change-password" && method === "POST") {
      const user = getCurrentUser();
      if (!user) return jsonError("Not authenticated", 401);
      const body = (await req.json().catch(() => null)) as {
        current_password?: string;
        new_password?: string;
      } | null;
      const currentPw = body?.current_password ?? "";
      const newPw = body?.new_password ?? "";
      if (!verifyPassword(currentPw, user.passwordHash)) {
        return jsonError("Current password is incorrect.", 400);
      }
      if (newPw.length < 8) {
        return jsonError("New password must be at least 8 characters.", 422);
      }
      user.passwordHash = hashUserPassword(newPw);
      addActivity(db, "user", user.id, "password_changed", user.email, user.email);
      return NextResponse.json({ status: "ok", message: "Password updated." });
    }

    if (sub === "forgot-password" && method === "POST") {
      const body = (await req.json().catch(() => null)) as { email?: string } | null;
      const email = body?.email?.trim().toLowerCase() ?? "";
      const user = db.users.find((u) => u.email === email);
      if (user) {
        const token = crypto.randomBytes(24).toString("base64url");
        user.resetToken = token;
        user.resetTokenExpires = new Date(Date.now() + 3600 * 1000).toISOString();
        addActivity(db, "user", user.id, "password_reset_requested", user.email, user.email);
      }
      return NextResponse.json({
        status: "ok",
        message: "If an account matches that email, password reset instructions have been queued.",
      });
    }

    if (sub === "reset-password" && method === "POST") {
      const body = (await req.json().catch(() => null)) as {
        token?: string;
        new_password?: string;
      } | null;
      const token = body?.token ?? "";
      const newPassword = body?.new_password ?? "";
      const user = db.users.find((u) => u.resetToken === token);
      if (
        !user ||
        !user.resetTokenExpires ||
        new Date(user.resetTokenExpires).getTime() < Date.now()
      ) {
        return jsonError("Invalid or expired token", 400);
      }
      if (newPassword.length < 8) {
        return jsonError("Password must be at least 8 characters", 400);
      }
      user.passwordHash = hashUserPassword(newPassword);
      user.resetToken = null;
      user.resetTokenExpires = null;
      addActivity(db, "user", user.id, "password_reset_completed", user.email, user.email);
      return NextResponse.json({ status: "ok", message: "Password reset successfully." });
    }

    if (sub === "verify-email" && method === "GET") {
      const token = url.searchParams.get("token") ?? "";
      const user = db.users.find((u) => u.verificationToken === token);
      if (
        !user ||
        !user.verificationExpires ||
        new Date(user.verificationExpires).getTime() < Date.now()
      ) {
        return jsonError("Invalid or expired token", 400);
      }
      user.isVerified = true;
      user.verificationToken = null;
      user.verificationExpires = null;
      return NextResponse.json({ status: "ok", message: "Email verified." });
    }

    if (sub === "resend-verification" && method === "POST") {
      const body = (await req.json().catch(() => null)) as { email?: string } | null;
      const email = body?.email?.trim().toLowerCase() ?? "";
      const user = db.users.find((u) => u.email === email);
      if (user && !user.isVerified) {
        const vtoken = crypto.randomBytes(24).toString("base64url");
        user.verificationToken = vtoken;
        user.verificationExpires = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
      }
      return NextResponse.json({
        status: "ok",
        message: "If applicable, a verification email has been sent.",
      });
    }
  }

  // ---------------- CUSTOMERS & INTERACTIONS ----------------
  if (segments[0] === "customers") {
    const user = getCurrentUser();
    if (!user) return jsonError("Not authenticated", 401);

    if (segments[1] === "export" && method === "GET") {
      const search = url.searchParams.get("search")?.trim().toLowerCase() ?? "";
      const statusFilter = url.searchParams.get("status");
      const items = db.customers.filter((c) => {
        if (c.deleted_at) return false;
        if (!canAccessRecord(user, c.owner_id)) return false;
        if (statusFilter && c.status !== statusFilter) return false;
        if (search) {
          return (
            c.name.toLowerCase().includes(search) ||
            c.email.toLowerCase().includes(search) ||
            (c.company ?? "").toLowerCase().includes(search)
          );
        }
        return true;
      });
      const rows = [
        ["id", "name", "email", "phone", "company", "status", "notes", "created_at"].join(","),
        ...items.map((c) =>
          [c.id, c.name, c.email, c.phone, c.company, c.status, c.notes, c.created_at]
            .map(csvCell)
            .join(","),
        ),
      ].join("\n");
      return new NextResponse(rows, {
        status: 200,
        headers: {
          "Content-Type": "text/csv",
          "Content-Disposition": 'attachment; filename="customers.csv"',
        },
      });
    }

    if (segments[1] === "import" && method === "POST") {
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) return jsonError("Missing file", 400);
      const rows = parseCsvRows(await file.text());
      let created = 0;
      let skipped = 0;
      const errors: Array<{ row: number; message: string }> = [];
      rows.forEach((row, idx) => {
        const name = (row.name ?? "").trim();
        const email = (row.email ?? "").trim().toLowerCase();
        const statusVal = ((row.status ?? "lead").trim() || "lead") as CustomerStatus;
        if (!name || !email) {
          errors.push({ row: idx + 2, message: "Name and email are required." });
          skipped++;
          return;
        }
        if (db.customers.some((c) => c.email === email)) {
          errors.push({ row: idx + 2, message: "A customer with this email already exists." });
          skipped++;
          return;
        }
        const now = new Date().toISOString();
        db.customers.push({
          id: db.nextIds.customer++,
          name,
          email,
          phone: cleanOptional(row.phone),
          company: cleanOptional(row.company),
          status: ["lead", "active", "inactive"].includes(statusVal) ? statusVal : "lead",
          notes: cleanOptional(row.notes),
          owner_id: user.id,
          created_at: now,
          updated_at: now,
          deleted_at: null,
        });
        created++;
      });
      return NextResponse.json({ created, skipped, errors });
    }

    // /api/v1/customers
    if (segments.length === 1) {
      if (method === "GET") {
        const { limit, offset } = parsePagination(url);
        const search = url.searchParams.get("search")?.trim().toLowerCase() ?? "";
        const statusFilter = url.searchParams.get("status");
        const sort = url.searchParams.get("sort");

        const filtered = db.customers.filter((c) => {
          if (c.deleted_at) return false;
          if (!canAccessRecord(user, c.owner_id)) return false;
          if (statusFilter && c.status !== statusFilter) return false;
          if (search) {
            return (
              c.name.toLowerCase().includes(search) ||
              c.email.toLowerCase().includes(search) ||
              (c.company ?? "").toLowerCase().includes(search)
            );
          }
          return true;
        });

        const [sortField, sortDirRaw] = (sort ?? "").split(":");
        const sortDir: "asc" | "desc" = sortDirRaw?.toLowerCase() === "asc" ? "asc" : "desc";
        filtered.sort((a, b) => {
          switch (sortField) {
            case "name":
              return compareValues(a.name, b.name, sortDir);
            case "email":
              return compareValues(a.email, b.email, sortDir);
            case "company":
              return compareValues(a.company, b.company, sortDir);
            case "status":
              return compareValues(a.status, b.status, sortDir);
            case "updated_at":
              return compareValues(a.updated_at, b.updated_at, sortDir);
            case "created_at":
              return compareValues(a.created_at, b.created_at, sortDir);
            default:
              return b.created_at.localeCompare(a.created_at) || b.id - a.id;
          }
        });

        const page = filtered.slice(offset, offset + limit).map(serializeCustomer);
        return NextResponse.json({
          items: page,
          total: filtered.length,
          limit,
          offset,
          has_more: offset + page.length < filtered.length,
        });
      }

      if (method === "POST") {
        const body = (await req.json().catch(() => null)) as {
          name?: string;
          email?: string;
          phone?: string | null;
          company?: string | null;
          status?: CustomerStatus;
          notes?: string | null;
        } | null;
        const name = body?.name?.trim() ?? "";
        const email = body?.email?.trim().toLowerCase() ?? "";
        if (!name) return jsonError("Name must not be blank.", 422);
        if (!email || !email.includes("@")) return jsonError("Valid email is required.", 422);
        if (db.customers.some((c) => c.email === email)) {
          return jsonError("A customer with this email already exists.", 409);
        }
        const now = new Date().toISOString();
        const customer = {
          id: db.nextIds.customer++,
          name,
          email,
          phone: cleanOptional(body?.phone),
          company: cleanOptional(body?.company),
          status: (body?.status ?? "lead") as CustomerStatus,
          notes: cleanOptional(body?.notes),
          owner_id: user.id,
          created_at: now,
          updated_at: now,
          deleted_at: null,
        };
        db.customers.push(customer);
        addActivity(db, "customer", customer.id, "create", user.email, customer.name);
        return NextResponse.json(serializeCustomer(customer), { status: 201 });
      }
    }

    const customerId = Number(segments[1]);
    const customer = db.customers.find((c) => c.id === customerId);

    // /api/v1/customers/{id}/interactions...
    if (segments[2] === "interactions") {
      if (!customer || customer.deleted_at) {
        return jsonError("Customer not found", 404);
      }
      if (user.role !== "admin" && customer.owner_id !== null && customer.owner_id !== user.id) {
        return jsonError("Not allowed", 403);
      }

      if (segments.length === 3) {
        if (method === "GET") {
          const { limit, offset } = parsePagination(url);
          const typeFilter = url.searchParams.get("type");
          const filtered = db.interactions
            .filter((i) => i.customer_id === customerId && (!typeFilter || i.interaction_type === typeFilter))
            .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at) || b.id - a.id);
          const page = filtered.slice(offset, offset + limit);
          return NextResponse.json({
            items: page,
            total: filtered.length,
            limit,
            offset,
            has_more: offset + page.length < filtered.length,
          });
        }
        if (method === "POST") {
          const body = (await req.json().catch(() => null)) as {
            interaction_type?: string;
            summary?: string;
            details?: string | null;
            occurred_at?: string | null;
          } | null;
          const summary = body?.summary?.trim() ?? "";
          if (!summary) return jsonError("Summary must not be blank.", 422);
          const itype = body?.interaction_type ?? "note";
          if (!isValidInteractionType(itype)) return jsonError("Invalid interaction type.", 422);
          const now = new Date().toISOString();
          const entry = {
            id: db.nextIds.interaction++,
            customer_id: customerId,
            interaction_type: itype,
            summary,
            details: cleanOptional(body?.details),
            occurred_at: body?.occurred_at || now,
            created_at: now,
          };
          db.interactions.push(entry);
          addActivity(
            db,
            "interaction",
            entry.id,
            "create",
            user.email,
            `[customer #${customerId}] ${customer.name} · ${summary}`,
          );
          return NextResponse.json(entry, { status: 201 });
        }
      }

      if (segments.length === 4 && method === "DELETE") {
        const iid = Number(segments[3]);
        const idx = db.interactions.findIndex(
          (i) => i.id === iid && i.customer_id === customerId,
        );
        if (idx === -1) {
          return jsonError(`Interaction ${iid} not found for customer ${customerId}.`, 404);
        }
        db.interactions.splice(idx, 1);
        return new NextResponse(null, { status: 204 });
      }
    }

    if (segments.length === 3 && segments[2] === "restore" && method === "POST") {
      if (!customer) return jsonError(`Customer ${customerId} not found.`, 404);
      if (user.role !== "admin" && customer.owner_id !== null && customer.owner_id !== user.id) {
        return jsonError("Not allowed", 403);
      }
      customer.deleted_at = null;
      customer.updated_at = new Date().toISOString();
      addActivity(db, "customer", customer.id, "restore", user.email, customer.name);
      return NextResponse.json(serializeCustomer(customer));
    }

    if (segments.length === 2) {
      if (!customer || customer.deleted_at) {
        return jsonError(customer ? "Customer not found" : `Customer ${customerId} not found.`, 404);
      }
      if (user.role !== "admin" && customer.owner_id !== null && customer.owner_id !== user.id) {
        return jsonError("Not allowed", 403);
      }

      if (method === "GET") {
        return NextResponse.json(serializeCustomer(customer));
      }
      if (method === "PATCH") {
        const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
        if (body) {
          if (typeof body.name === "string") {
            const trimmed = body.name.trim();
            if (!trimmed) return jsonError("Name must not be blank.", 422);
            customer.name = trimmed;
          }
          if (typeof body.email === "string") {
            const normalized = body.email.trim().toLowerCase();
            if (db.customers.some((c) => c.id !== customer.id && c.email === normalized)) {
              return jsonError("A customer with this email already exists.", 409);
            }
            customer.email = normalized;
          }
          if ("phone" in body) customer.phone = cleanOptional(body.phone);
          if ("company" in body) customer.company = cleanOptional(body.company);
          if (typeof body.status === "string") customer.status = body.status as CustomerStatus;
          if ("notes" in body) customer.notes = cleanOptional(body.notes);
          customer.updated_at = new Date().toISOString();
          addActivity(db, "customer", customer.id, "update", user.email, customer.name);
        }
        return NextResponse.json(serializeCustomer(customer));
      }
      if (method === "DELETE") {
        const now = new Date().toISOString();
        customer.deleted_at = now;
        for (const d of db.deals) {
          if (d.customer_id === customerId && !d.deleted_at) d.deleted_at = now;
        }
        for (const t of db.tasks) {
          if (t.customer_id === customerId && !t.deleted_at) t.deleted_at = now;
        }
        addActivity(db, "customer", customer.id, "delete", user.email, customer.name);
        return new NextResponse(null, { status: 204 });
      }
    }
  }

  // ---------------- DEALS ----------------
  if (segments[0] === "deals") {
    const user = getCurrentUser();
    if (!user) return jsonError("Not authenticated", 401);

    if (segments[1] === "export" && method === "GET") {
      const items = db.deals.filter(
        (d) => !d.deleted_at && canAccessRecord(user, d.owner_id),
      );
      const rows = [
        ["id", "customer_id", "title", "amount", "stage", "expected_close_date", "notes", "created_at"].join(","),
        ...items.map((d) =>
          [
            d.id,
            d.customer_id,
            d.title,
            d.amount,
            d.stage,
            d.expected_close_date ?? "",
            d.notes ?? "",
            d.created_at,
          ]
            .map(csvCell)
            .join(","),
        ),
      ].join("\n");
      return new NextResponse(rows, {
        status: 200,
        headers: {
          "Content-Type": "text/csv",
          "Content-Disposition": 'attachment; filename="deals.csv"',
        },
      });
    }

    if (segments.length === 1) {
      if (method === "GET") {
        const { limit, offset } = parsePagination(url);
        const customerIdParam = url.searchParams.get("customer_id");
        const stageParam = url.searchParams.get("stage");
        const search = url.searchParams.get("search")?.trim().toLowerCase() ?? "";
        const sort = url.searchParams.get("sort");

        const filtered = db.deals.filter((d) => {
          if (d.deleted_at) return false;
          if (user.role !== "admin" && d.owner_id !== null && d.owner_id !== user.id) {
            return false;
          }
          if (customerIdParam && d.customer_id !== Number(customerIdParam)) return false;
          if (stageParam && d.stage !== stageParam) return false;
          if (search) {
            const cust = db.customers.find((c) => c.id === d.customer_id);
            const matches =
              d.title.toLowerCase().includes(search) ||
              (cust?.name.toLowerCase().includes(search) ?? false) ||
              (cust?.company?.toLowerCase().includes(search) ?? false);
            if (!matches) return false;
          }
          return true;
        });

        const [sortField, sortDirRaw] = (sort ?? "").split(":");
        const sortDir: "asc" | "desc" = sortDirRaw?.toLowerCase() === "asc" ? "asc" : "desc";
        filtered.sort((a, b) => {
          switch (sortField) {
            case "title":
              return compareValues(a.title, b.title, sortDir);
            case "amount":
              return compareValues(Number(a.amount), Number(b.amount), sortDir);
            case "stage":
              return compareValues(a.stage, b.stage, sortDir);
            case "expected_close_date":
              return compareValues(a.expected_close_date, b.expected_close_date, sortDir);
            case "updated_at":
              return compareValues(a.updated_at, b.updated_at, sortDir);
            case "created_at":
              return compareValues(a.created_at, b.created_at, sortDir);
            default:
              return b.created_at.localeCompare(a.created_at) || b.id - a.id;
          }
        });

        const page = filtered.slice(offset, offset + limit).map((d) => serializeDeal(db, d));
        return NextResponse.json({
          items: page,
          total: filtered.length,
          limit,
          offset,
          has_more: offset + page.length < filtered.length,
        });
      }

      if (method === "POST") {
        const body = (await req.json().catch(() => null)) as {
          customer_id?: number;
          title?: string;
          amount?: string | number;
          stage?: DealStage;
          expected_close_date?: string | null;
          notes?: string | null;
        } | null;
        const customerId = Number(body?.customer_id);
        const cust = db.customers.find((c) => c.id === customerId && !c.deleted_at);
        if (!cust) return jsonError(`Customer ${customerId} not found.`, 404);
        if (!canAccessRecord(user, cust.owner_id)) return jsonError("Not allowed", 403);
        const title = body?.title?.trim() ?? "";
        if (!title) return jsonError("Title must not be blank.", 422);
        const amountNum = Number(body?.amount ?? 0);
        if (Number.isNaN(amountNum) || amountNum < 0) return jsonError("Invalid amount.", 422);

        const now = new Date().toISOString();
        const deal = {
          id: db.nextIds.deal++,
          customer_id: customerId,
          title,
          amount: amountNum.toFixed(2),
          stage: (body?.stage ?? "qualified") as DealStage,
          expected_close_date: cleanOptional(body?.expected_close_date),
          notes: cleanOptional(body?.notes),
          owner_id: user.id,
          created_at: now,
          updated_at: now,
          deleted_at: null,
        };
        db.deals.push(deal);
        addActivity(db, "deal", deal.id, "create", user.email, deal.title);
        return NextResponse.json(serializeDeal(db, deal), { status: 201 });
      }
    }

    const dealId = Number(segments[1]);
    const deal = db.deals.find((d) => d.id === dealId);

    if (segments.length === 3 && segments[2] === "restore" && method === "POST") {
      if (!deal) return jsonError(`Deal ${dealId} not found.`, 404);
      if (!canAccessRecord(user, deal.owner_id)) return jsonError("Not allowed", 403);
      deal.deleted_at = null;
      deal.updated_at = new Date().toISOString();
      addActivity(db, "deal", deal.id, "restore", user.email, deal.title);
      return NextResponse.json(serializeDeal(db, deal));
    }

    if (segments.length === 2) {
      if (!deal || deal.deleted_at) {
        return jsonError(deal ? "Deal not found" : `Deal ${dealId} not found.`, 404);
      }
      if (user.role !== "admin" && deal.owner_id !== null && deal.owner_id !== user.id) {
        return jsonError("Not allowed", 403);
      }
      if (method === "GET") return NextResponse.json(serializeDeal(db, deal));
      if (method === "PATCH") {
        const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
        if (body) {
          const oldStage = deal.stage;
          if (body.customer_id !== undefined && body.customer_id !== null) {
            const cid = Number(body.customer_id);
            if (!db.customers.some((c) => c.id === cid && !c.deleted_at)) {
              return jsonError(`Customer ${cid} not found.`, 404);
            }
            deal.customer_id = cid;
          }
          if (typeof body.title === "string") {
            const t = body.title.trim();
            if (!t) return jsonError("Title must not be blank.", 422);
            deal.title = t;
          }
          if (body.amount !== undefined) {
            const amountNum = Number(body.amount);
            if (Number.isNaN(amountNum) || amountNum < 0) return jsonError("Invalid amount.", 422);
            deal.amount = amountNum.toFixed(2);
          }
          if (typeof body.stage === "string") deal.stage = body.stage as DealStage;
          if ("expected_close_date" in body) {
            deal.expected_close_date = cleanOptional(body.expected_close_date);
          }
          if ("notes" in body) deal.notes = cleanOptional(body.notes);
          deal.updated_at = new Date().toISOString();
          if (deal.stage !== oldStage) {
            addActivity(
              db,
              "deal",
              deal.id,
              "stage_changed",
              user.email,
              `${oldStage} -> ${deal.stage}`,
            );
          } else {
            addActivity(db, "deal", deal.id, "update", user.email, deal.title);
          }
        }
        return NextResponse.json(serializeDeal(db, deal));
      }
      if (method === "DELETE") {
        const now = new Date().toISOString();
        deal.deleted_at = now;
        for (const t of db.tasks) {
          if (t.deal_id === dealId && !t.deleted_at) t.deleted_at = now;
        }
        addActivity(db, "deal", deal.id, "delete", user.email, deal.title);
        return new NextResponse(null, { status: 204 });
      }
    }
  }

  // ---------------- TASKS ----------------
  if (segments[0] === "tasks") {
    const user = getCurrentUser();
    if (!user) return jsonError("Not authenticated", 401);

    if (segments.length === 1) {
      if (method === "GET") {
        const { limit, offset } = parsePagination(url);
        const customerIdParam = url.searchParams.get("customer_id");
        const dealIdParam = url.searchParams.get("deal_id");
        const statusParam = url.searchParams.get("status");
        const search = url.searchParams.get("search")?.trim().toLowerCase() ?? "";
        const sort = url.searchParams.get("sort");

        const filtered = db.tasks.filter((t) => {
          if (t.deleted_at) return false;
          if (user.role !== "admin" && t.owner_id !== null && t.owner_id !== user.id) {
            return false;
          }
          if (customerIdParam && t.customer_id !== Number(customerIdParam)) return false;
          if (dealIdParam && t.deal_id !== Number(dealIdParam)) return false;
          if (statusParam && t.status !== statusParam) return false;
          if (search) {
            const matches =
              t.title.toLowerCase().includes(search) ||
              (t.description ?? "").toLowerCase().includes(search);
            if (!matches) return false;
          }
          return true;
        });

        const [sortField, sortDirRaw] = (sort ?? "").split(":");
        const sortDir: "asc" | "desc" = sortDirRaw?.toLowerCase() === "asc" ? "asc" : "desc";
        filtered.sort((a, b) => {
          switch (sortField) {
            case "title":
              return compareValues(a.title, b.title, sortDir);
            case "status":
              return compareValues(a.status, b.status, sortDir);
            case "due_date":
              return compareValues(a.due_date, b.due_date, sortDir);
            case "updated_at":
              return compareValues(a.updated_at, b.updated_at, sortDir);
            case "created_at":
              return compareValues(a.created_at, b.created_at, sortDir);
            default: {
              const dueCmp = compareValues(a.due_date, b.due_date, "asc");
              if (dueCmp !== 0) return dueCmp;
              return b.created_at.localeCompare(a.created_at) || b.id - a.id;
            }
          }
        });

        const page = filtered.slice(offset, offset + limit).map((t) => serializeTask(db, t));
        return NextResponse.json({
          items: page,
          total: filtered.length,
          limit,
          offset,
          has_more: offset + page.length < filtered.length,
        });
      }

      if (method === "POST") {
        const body = (await req.json().catch(() => null)) as {
          title?: string;
          description?: string | null;
          due_date?: string | null;
          status?: TaskStatus;
          customer_id?: number | null;
          deal_id?: number | null;
        } | null;
        const title = body?.title?.trim() ?? "";
        if (!title) return jsonError("Title must not be blank.", 422);
        const customerId = body?.customer_id ?? null;
        const dealId = body?.deal_id ?? null;
        if (customerId !== null) {
          const cust = db.customers.find((c) => c.id === customerId && !c.deleted_at);
          if (!cust) return jsonError(`Customer ${customerId} not found.`, 404);
          if (!canAccessRecord(user, cust.owner_id)) return jsonError("Not allowed", 403);
        }
        if (dealId !== null) {
          const dealRef = db.deals.find((d) => d.id === dealId && !d.deleted_at);
          if (!dealRef) return jsonError(`Deal ${dealId} not found.`, 404);
          if (!canAccessRecord(user, dealRef.owner_id)) return jsonError("Not allowed", 403);
        }
        const now = new Date().toISOString();
        const task = {
          id: db.nextIds.task++,
          title,
          description: cleanOptional(body?.description),
          due_date: cleanOptional(body?.due_date),
          status: (body?.status ?? "pending") as TaskStatus,
          customer_id: customerId,
          deal_id: dealId,
          owner_id: user.id,
          created_at: now,
          updated_at: now,
          deleted_at: null,
        };
        db.tasks.push(task);
        addActivity(db, "task", task.id, "create", user.email, task.title);
        return NextResponse.json(serializeTask(db, task), { status: 201 });
      }
    }

    const taskId = Number(segments[1]);
    const task = db.tasks.find((t) => t.id === taskId);

    if (segments.length === 3 && segments[2] === "restore" && method === "POST") {
      if (!task) return jsonError(`Task ${taskId} not found.`, 404);
      if (!canAccessRecord(user, task.owner_id)) return jsonError("Not allowed", 403);
      task.deleted_at = null;
      task.updated_at = new Date().toISOString();
      addActivity(db, "task", task.id, "restore", user.email, task.title);
      return NextResponse.json(serializeTask(db, task));
    }

    if (segments.length === 2) {
      if (!task || task.deleted_at) {
        return jsonError(task ? "Task not found" : `Task ${taskId} not found.`, 404);
      }
      if (user.role !== "admin" && task.owner_id !== null && task.owner_id !== user.id) {
        return jsonError("Not allowed", 403);
      }
      if (method === "GET") return NextResponse.json(serializeTask(db, task));
      if (method === "PATCH") {
        const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
        if (body) {
          const oldStatus = task.status;
          if (typeof body.title === "string") {
            const t = body.title.trim();
            if (!t) return jsonError("Title must not be blank.", 422);
            task.title = t;
          }
          if ("description" in body) task.description = cleanOptional(body.description);
          if ("due_date" in body) task.due_date = cleanOptional(body.due_date);
          if (typeof body.status === "string") task.status = body.status as TaskStatus;
          if ("customer_id" in body) {
            task.customer_id = body.customer_id === null ? null : Number(body.customer_id);
          }
          if ("deal_id" in body) {
            task.deal_id = body.deal_id === null ? null : Number(body.deal_id);
          }
          task.updated_at = new Date().toISOString();
          addActivity(
            db,
            "task",
            task.id,
            task.status !== oldStatus ? "status_changed" : "update",
            user.email,
            task.title,
          );
        }
        return NextResponse.json(serializeTask(db, task));
      }
      if (method === "DELETE") {
        task.deleted_at = new Date().toISOString();
        addActivity(db, "task", task.id, "delete", user.email, task.title);
        return new NextResponse(null, { status: 204 });
      }
    }
  }

  // ---------------- DASHBOARD ----------------
  if (segments[0] === "dashboard" && segments[1] === "summary" && method === "GET") {
    const user = getCurrentUser();
    if (!user) return jsonError("Not authenticated", 401);
    return NextResponse.json(buildDashboardSummary(db, user));
  }

  // ---------------- REPORTS ----------------
  if (segments[0] === "reports" && method === "GET") {
    const user = getCurrentUser();
    if (!user) return jsonError("Not authenticated", 401);
    const activeDeals = db.deals.filter((d) => !d.deleted_at && canAccessRecord(user, d.owner_id));
    const activeTasks = db.tasks.filter((t) => !t.deleted_at && canAccessRecord(user, t.owner_id));
    const activeCustomers = db.customers.filter(
      (c) => !c.deleted_at && canAccessRecord(user, c.owner_id),
    );

    if (segments[1] === "pipeline") {
      const grouped = new Map<string, { count: number; total_amount: number }>();
      for (const d of activeDeals) {
        const entry = grouped.get(d.stage) ?? { count: 0, total_amount: 0 };
        entry.count++;
        entry.total_amount += Number(d.amount) || 0;
        grouped.set(d.stage, entry);
      }
      const stages = [...grouped.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([stage, v]) => ({ stage, count: v.count, total_amount: v.total_amount }));
      const total_count = stages.reduce((s, x) => s + x.count, 0);
      const total_amount = stages.reduce((s, x) => s + x.total_amount, 0);
      return NextResponse.json({ stages, total_count, total_amount });
    }

    if (segments[1] === "conversion") {
      const total = activeDeals.length;
      const won = activeDeals.filter((d) => d.stage === "won").length;
      const lost = activeDeals.filter((d) => d.stage === "lost").length;
      const win_rate = total ? won / total : 0;
      return NextResponse.json({ total, won, lost, win_rate });
    }

    if (segments[1] === "revenue-by-month") {
      const monthsRaw = Number(url.searchParams.get("months") ?? "12");
      const months = Number.isFinite(monthsRaw) ? Math.min(Math.max(1, Math.trunc(monthsRaw)), 24) : 12;
      const now = new Date();
      const sinceDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1), 1));
      const since = sinceDate.toISOString().slice(0, 10);
      const buckets = new Map<string, number>();
      for (const d of activeDeals) {
        if (d.stage === "won" && d.expected_close_date && d.expected_close_date >= since) {
          const ym = d.expected_close_date.slice(0, 7);
          buckets.set(ym, (buckets.get(ym) ?? 0) + (Number(d.amount) || 0));
        }
      }
      const items = [...buckets.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([month, amount]) => ({ month, amount }));
      return NextResponse.json({ months, since, items });
    }

    if (segments[1] === "tasks") {
      const today = new Date().toISOString().slice(0, 10);
      const weekEndDate = new Date();
      weekEndDate.setUTCDate(weekEndDate.getUTCDate() + 7);
      const weekEnd = weekEndDate.toISOString().slice(0, 10);

      const pending = activeTasks.filter((t) => t.status === "pending");
      const done = activeTasks.filter((t) => t.status === "done").length;
      const overdue = pending.filter((t) => t.due_date && t.due_date < today).length;
      const due_this_week = pending.filter(
        (t) => t.due_date && t.due_date >= today && t.due_date <= weekEnd,
      ).length;
      return NextResponse.json({
        total: activeTasks.length,
        pending: pending.length,
        done,
        overdue,
        due_this_week,
      });
    }

    if (segments[1] === "customers") {
      const by_status: Record<string, number> = {};
      for (const c of activeCustomers) {
        by_status[c.status] = (by_status[c.status] ?? 0) + 1;
      }
      return NextResponse.json({ by_status, total: activeCustomers.length });
    }
  }

  // ---------------- SEARCH ----------------
  if (segments[0] === "search" && method === "GET") {
    const user = getCurrentUser();
    if (!user) return jsonError("Not authenticated", 401);
    const q = url.searchParams.get("q")?.trim() ?? "";
    const limitRaw = Number(url.searchParams.get("limit") ?? "8");
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(1, Math.trunc(limitRaw)), 20) : 8;
    if (!q) {
      return NextResponse.json({ query: q, customers: [], deals: [], tasks: [] });
    }
    const lower = q.toLowerCase();
    const customers = db.customers
      .filter(
        (c) =>
          !c.deleted_at &&
          canAccessRecord(user, c.owner_id) &&
          (c.name.toLowerCase().includes(lower) ||
            c.email.toLowerCase().includes(lower) ||
            (c.company ?? "").toLowerCase().includes(lower)),
      )
      .slice(0, limit)
      .map(serializeCustomer);

    const deals = db.deals
      .filter((d) => {
        if (d.deleted_at || !canAccessRecord(user, d.owner_id)) return false;
        const cust = db.customers.find((c) => c.id === d.customer_id);
        return (
          d.title.toLowerCase().includes(lower) ||
          (d.notes ?? "").toLowerCase().includes(lower) ||
          (cust?.name.toLowerCase().includes(lower) ?? false) ||
          (cust?.company?.toLowerCase().includes(lower) ?? false)
        );
      })
      .slice(0, limit)
      .map((d) => serializeDeal(db, d));

    const tasks = db.tasks
      .filter(
        (t) =>
          !t.deleted_at &&
          canAccessRecord(user, t.owner_id) &&
          (t.title.toLowerCase().includes(lower) ||
            (t.description ?? "").toLowerCase().includes(lower)),
      )
      .slice(0, limit)
      .map((t) => serializeTask(db, t));

    return NextResponse.json({ query: q, customers, deals, tasks });
  }

  // ---------------- ACTIVITIES ----------------
  if (segments[0] === "activities" && method === "GET") {
    const user = getCurrentUser();
    if (!user) return jsonError("Not authenticated", 401);
    const { limit, offset } = parsePagination(url);
    const entityType = url.searchParams.get("entity_type");
    const entityIdParam = url.searchParams.get("entity_id");
    const filtered = db.activities
      .filter((a) => {
        if (entityType && a.entity_type !== entityType) return false;
        if (entityIdParam && a.entity_id !== Number(entityIdParam)) return false;
        if (user.role !== "admin" && a.actor && a.actor !== user.email) return false;
        return true;
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id);
    const page = filtered.slice(offset, offset + limit);
    return NextResponse.json({
      items: page,
      total: filtered.length,
      limit,
      offset,
      has_more: offset + page.length < filtered.length,
    });
  }

  // ---------------- ATTACHMENTS ----------------
  if (segments[0] === "attachments") {
    const user = getCurrentUser();
    if (!user) return jsonError("Not authenticated", 401);

    const canAccessEntity = (eType: string, eId: number): boolean => {
      if (eType === "customer") {
        const c = db.customers.find((x) => x.id === eId && !x.deleted_at);
        return Boolean(c && canAccessRecord(user, c.owner_id));
      }
      if (eType === "deal") {
        const d = db.deals.find((x) => x.id === eId && !x.deleted_at);
        return Boolean(d && canAccessRecord(user, d.owner_id));
      }
      if (eType === "task") {
        const t = db.tasks.find((x) => x.id === eId && !x.deleted_at);
        return Boolean(t && canAccessRecord(user, t.owner_id));
      }
      return user.role === "admin";
    };

    if (segments.length === 1 && method === "GET") {
      const entityType = url.searchParams.get("entity_type") ?? "";
      const entityId = Number(url.searchParams.get("entity_id") ?? "0");
      if (entityType && entityId > 0 && !canAccessEntity(entityType, entityId)) {
        return jsonError("Not allowed", 403);
      }
      const items = db.attachments
        .filter((a) => {
          if (entityType && a.entity_type !== entityType) return false;
          if (entityId > 0 && a.entity_id !== entityId) return false;
          return canAccessEntity(a.entity_type, a.entity_id);
        })
        .map((a) => ({
          id: a.id,
          entity_type: a.entity_type,
          entity_id: a.entity_id,
          filename: a.filename,
          content_type: a.content_type,
          size_bytes: a.size_bytes,
          created_at: a.created_at,
        }));
      return NextResponse.json(items);
    }

    if (segments.length === 1 && method === "POST") {
      const entityType = url.searchParams.get("entity_type") ?? "customer";
      const entityId = Number(url.searchParams.get("entity_id") ?? "0");
      if (!canAccessEntity(entityType, entityId)) {
        return jsonError("Not allowed", 403);
      }
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) return jsonError("Missing file", 400);
      const buffer = new Uint8Array(await file.arrayBuffer());
      if (buffer.byteLength > 10 * 1024 * 1024) return jsonError("File too large", 413);
      const safeName = (file.name || "attachment").replace(/[\r\n"\\/]/g, "_");
      const attachment = {
        id: db.nextIds.attachment++,
        entity_type: entityType,
        entity_id: entityId,
        filename: safeName,
        content_type: file.type || "application/octet-stream",
        size_bytes: buffer.byteLength,
        created_at: new Date().toISOString(),
        data: buffer,
      };
      db.attachments.unshift(attachment);
      addActivity(db, entityType, entityId, "attachment_uploaded", user.email, attachment.filename);
      return NextResponse.json(
        {
          id: attachment.id,
          entity_type: attachment.entity_type,
          entity_id: attachment.entity_id,
          filename: attachment.filename,
          content_type: attachment.content_type,
          size_bytes: attachment.size_bytes,
          created_at: attachment.created_at,
        },
        { status: 201 },
      );
    }

    const attachmentId = Number(segments[1]);
    const idx = db.attachments.findIndex((a) => a.id === attachmentId);
    if (idx === -1) return jsonError("Attachment not found", 404);
    const item = db.attachments[idx];
    if (!canAccessEntity(item.entity_type, item.entity_id)) {
      return jsonError("Not allowed", 403);
    }

    if (segments.length === 3 && segments[2] === "download" && method === "GET") {
      const safeFilename = item.filename.replace(/[\r\n"\\/]/g, "_");
      return new NextResponse(Buffer.from(item.data), {
        status: 200,
        headers: {
          "Content-Type": item.content_type || "application/octet-stream",
          "Content-Disposition": `attachment; filename="${safeFilename}"`,
        },
      });
    }

    if (segments.length === 2 && method === "DELETE") {
      db.attachments.splice(idx, 1);
      addActivity(db, item.entity_type, item.entity_id, "attachment_deleted", user.email, item.filename);
      return new NextResponse(null, { status: 204 });
    }
  }

  // ---------------- SAVED VIEWS ----------------
  if (segments[0] === "views") {
    const user = getCurrentUser();
    if (!user) return jsonError("Not authenticated", 401);

    if (segments.length === 1 && method === "GET") {
      const entityType = url.searchParams.get("entity_type");
      const items = db.views.filter((v) => !entityType || v.entity_type === entityType);
      return NextResponse.json(items);
    }
    if (segments.length === 1 && method === "POST") {
      const body = (await req.json().catch(() => null)) as {
        name?: string;
        entity_type?: string;
        filters?: Record<string, unknown>;
        sort?: string | null;
      } | null;
      const name = body?.name?.trim() ?? "";
      if (!name) return jsonError("Name must not be blank.", 422);
      const view = {
        id: db.nextIds.view++,
        name,
        entity_type: body?.entity_type ?? "customers",
        filters: body?.filters ?? {},
        sort: body?.sort ?? null,
        created_at: new Date().toISOString(),
      };
      db.views.unshift(view);
      return NextResponse.json(view, { status: 201 });
    }
    const viewId = Number(segments[1]);
    const idx = db.views.findIndex((v) => v.id === viewId);
    if (idx === -1) return jsonError("View not found", 404);
    if (method === "GET") return NextResponse.json(db.views[idx]);
    if (method === "DELETE") {
      db.views.splice(idx, 1);
      return new NextResponse(null, { status: 204 });
    }
  }

  // ---------------- NOTIFICATIONS ----------------
  if (segments[0] === "notifications" && method === "GET") {
    const user = getCurrentUser();
    if (!user) return jsonError("Not authenticated", 401);
    const limitRaw = Number(url.searchParams.get("limit") ?? "20");
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(1, Math.trunc(limitRaw)), 50) : 20;
    const today = new Date().toISOString().slice(0, 10);
    const activePending = db.tasks.filter(
      (t) =>
        !t.deleted_at &&
        canAccessRecord(user, t.owner_id) &&
        t.status === "pending" &&
        t.due_date !== null,
    );
    const overdue = activePending
      .filter((t) => (t.due_date as string) < today)
      .slice(0, limit)
      .map((t) => ({
        type: "overdue",
        title: `Overdue: ${t.title}`,
        id: t.id,
        due_date: t.due_date,
      }));
    const dueToday = activePending
      .filter((t) => t.due_date === today)
      .slice(0, limit)
      .map((t) => ({
        type: "due_today",
        title: `Due today: ${t.title}`,
        id: t.id,
        due_date: t.due_date,
      }));
    const items = [...overdue, ...dueToday];
    return NextResponse.json({ count: items.length, items });
  }

  // ---------------- EMAILS ----------------
  if (segments[0] === "emails") {
    const user = getCurrentUser();
    if (!user) return jsonError("Not authenticated", 401);

    const resendKey = process.env.RESEND_API_KEY?.trim() ?? "";

    if (segments[1] === "status" && method === "GET") {
      return NextResponse.json({ configured: Boolean(resendKey) });
    }

    if (segments[1] === "send" && method === "POST") {
      const body = (await req.json().catch(() => null)) as {
        to?: string;
        subject?: string;
        body?: string;
        customer_id?: number | string | null;
      } | null;

      const to = (body?.to ?? url.searchParams.get("to") ?? "").trim();
      const subject = (body?.subject ?? url.searchParams.get("subject") ?? "").trim();
      const bodyText = body?.body ?? url.searchParams.get("body") ?? "";
      const rawCustomerId = body?.customer_id ?? url.searchParams.get("customer_id");

      if (!to || !to.includes("@") || /[\r\n]/.test(to)) {
        return jsonError("Valid recipient email is required.", 422);
      }
      if (!subject || /[\r\n]/.test(subject)) {
        return jsonError("Valid subject is required.", 422);
      }

      let customerRecord: (typeof db.customers)[number] | undefined;
      if (rawCustomerId !== null && rawCustomerId !== undefined && String(rawCustomerId).trim() !== "") {
        const cid = Number(rawCustomerId);
        customerRecord = db.customers.find((c) => c.id === cid && !c.deleted_at);
        if (!customerRecord) return jsonError(`Customer ${cid} not found.`, 404);
        if (!canAccessRecord(user, customerRecord.owner_id)) return jsonError("Not allowed", 403);
      }

      let delivered = false;
      if (resendKey) {
        const fromAddress = process.env.EMAIL_FROM?.trim() || "ClientFlow CRM <onboarding@resend.dev>";
        const providerRes = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: fromAddress,
            to: [to],
            subject,
            text: bodyText || subject,
          }),
        });
        if (!providerRes.ok) {
          return jsonError("Email provider rejected the send request.", 502);
        }
        delivered = true;
      }

      if (customerRecord) {
        const now = new Date().toISOString();
        db.interactions.push({
          id: db.nextIds.interaction++,
          customer_id: customerRecord.id,
          interaction_type: "email",
          summary: `Email: ${subject}`,
          details: bodyText || null,
          occurred_at: now,
          created_at: now,
        });
        addActivity(
          db,
          "customer",
          customerRecord.id,
          delivered ? "email_sent" : "email_logged",
          user.email,
          subject,
        );
      }

      return NextResponse.json({
        status: delivered ? "sent" : "logged",
        delivered,
        to,
        message: delivered
          ? `Email sent to ${to}${customerRecord ? " and logged to customer timeline" : ""}.`
          : customerRecord
            ? `Email logged to ${customerRecord.name}'s timeline (no email provider configured for external delivery).`
            : "No email provider configured; link a customer to log this email on their timeline or use Open in Mail App.",
      });
    }
  }

  // ---------------- IMPORT ----------------
  if (segments[0] === "import" && segments[1] === "customers" && method === "POST") {
    const user = getCurrentUser();
    if (!user) return jsonError("Not authenticated", 401);
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return jsonError("Missing file", 400);
    const rows = parseCsvRows(await file.text());
    let created = 0;
    const errors: string[] = [];
    for (const row of rows) {
      const name = (row.name ?? "").trim();
      const email = (row.email ?? "").trim().toLowerCase();
      if (!name || !email || !email.includes("@")) {
        errors.push(`Invalid row for ${name || email || "unknown"}`);
        continue;
      }
      if (db.customers.some((c) => c.email === email)) {
        errors.push(`Duplicate email: ${email}`);
        continue;
      }
      const statusVal = ((row.status ?? "active").trim() || "active") as CustomerStatus;
      const now = new Date().toISOString();
      db.customers.push({
        id: db.nextIds.customer++,
        name,
        email,
        company: cleanOptional(row.company),
        phone: cleanOptional(row.phone),
        status: ["lead", "active", "inactive"].includes(statusVal) ? statusVal : "active",
        notes: cleanOptional(row.notes),
        owner_id: user.id,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      });
      created++;
    }
    return NextResponse.json({ created, errors });
  }

  // ---------------- TRASH / SOFT-DELETED ----------------
  if (segments[0] === "trash") {
    const user = getCurrentUser();
    if (!user) return jsonError("Not authenticated", 401);

    if (segments.length === 1 && method === "GET") {
      const deletedCustomers = db.customers
        .filter((c) => c.deleted_at !== null && canAccessRecord(user, c.owner_id))
        .sort((a, b) => (b.deleted_at ?? "").localeCompare(a.deleted_at ?? ""))
        .map((c) => ({ ...serializeCustomer(c), deleted_at: c.deleted_at }));

      const deletedDeals = db.deals
        .filter((d) => d.deleted_at !== null && canAccessRecord(user, d.owner_id))
        .sort((a, b) => (b.deleted_at ?? "").localeCompare(a.deleted_at ?? ""))
        .map((d) => ({ ...serializeDeal(db, d), deleted_at: d.deleted_at }));

      const deletedTasks = db.tasks
        .filter((t) => t.deleted_at !== null && canAccessRecord(user, t.owner_id))
        .sort((a, b) => (b.deleted_at ?? "").localeCompare(a.deleted_at ?? ""))
        .map((t) => ({ ...serializeTask(db, t), deleted_at: t.deleted_at }));

      return NextResponse.json({
        customers: deletedCustomers,
        deals: deletedDeals,
        tasks: deletedTasks,
      });
    }

    if (segments.length === 3 && method === "DELETE") {
      const entityType = segments[1];
      const entityId = Number(segments[2]);
      if (entityType === "customers") {
        const idx = db.customers.findIndex((c) => c.id === entityId && c.deleted_at !== null);
        if (idx === -1) return jsonError("Deleted customer not found", 404);
        if (!canAccessRecord(user, db.customers[idx].owner_id)) return jsonError("Not allowed", 403);
        db.customers.splice(idx, 1);
        return new NextResponse(null, { status: 204 });
      }
      if (entityType === "deals") {
        const idx = db.deals.findIndex((d) => d.id === entityId && d.deleted_at !== null);
        if (idx === -1) return jsonError("Deleted deal not found", 404);
        if (!canAccessRecord(user, db.deals[idx].owner_id)) return jsonError("Not allowed", 403);
        db.deals.splice(idx, 1);
        return new NextResponse(null, { status: 204 });
      }
      if (entityType === "tasks") {
        const idx = db.tasks.findIndex((t) => t.id === entityId && t.deleted_at !== null);
        if (idx === -1) return jsonError("Deleted task not found", 404);
        if (!canAccessRecord(user, db.tasks[idx].owner_id)) return jsonError("Not allowed", 403);
        db.tasks.splice(idx, 1);
        return new NextResponse(null, { status: 204 });
      }
    }
  }

  return jsonError(`Endpoint /api/v1/${segments.join("/")} not found`, 404);
}

async function runAndPersist(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const res = await handleRequest(req, ctx);
  const method = req.method.toUpperCase();
  if (method !== "GET" && res.status < 400) {
    saveDb(getDb());
  }
  return res;
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return runAndPersist(req, ctx);
}
export async function POST(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return runAndPersist(req, ctx);
}
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return runAndPersist(req, ctx);
}
export async function PUT(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return runAndPersist(req, ctx);
}
export async function DELETE(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return runAndPersist(req, ctx);
}
