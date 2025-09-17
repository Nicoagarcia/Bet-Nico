import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, boolean, jsonb, decimal, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  role: text("role").notNull().default("user"), // "admin" | "user"
  balance: integer("balance").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  approvalStatus: text("approval_status").notNull().default("approved"), // "pending" | "approved" | "rejected"
  approvedBy: varchar("approved_by"),
  approvedAt: timestamp("approved_at"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});

export const events = pgTable("events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  description: text("description"),
  category: text("category").notNull(), // "deportes" | "entretenimiento" | "personal" | "otros"
  createdBy: varchar("created_by").notNull().references(() => users.id),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});

export const markets = pgTable("markets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  eventId: varchar("event_id").notNull().references(() => events.id),
  title: text("title").notNull(),
  description: text("description"),
  inputType: text("input_type").notNull(), // "yes_no" | "multiple_choice" | "numeric" | "date_time"
  settlementType: text("settlement_type").notNull(), // "FIXED" | "POOL" | "NEAREST"
  options: jsonb("options").notNull(), // Array of betting options with odds
  houseMargin: decimal("house_margin", { precision: 5, scale: 2 }).notNull().default("7.00"),
  allowInParlays: boolean("allow_in_parlays").notNull().default(true),
  correlationFactor: decimal("correlation_factor", { precision: 3, scale: 2 }).notNull().default("1.00"),
  bettingCloses: timestamp("betting_closes").notNull(),
  eventDate: timestamp("event_date").notNull(),
  isResolved: boolean("is_resolved").notNull().default(false),
  winningOption: text("winning_option"),
  commitRevealData: jsonb("commit_reveal_data"), // For hidden answers
  totalPool: integer("total_pool").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
}, (table) => ({
  eventIdx: index("markets_event_idx").on(table.eventId),
  activeIdx: index("markets_active_idx").on(table.isActive),
}));

export const bets = pgTable("bets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  marketId: varchar("market_id").notNull().references(() => markets.id),
  betType: text("bet_type").notNull(), // "simple" | "parlay"
  parlayBets: jsonb("parlay_bets"), // Array of bet IDs for parlays
  selectedOption: text("selected_option").notNull(),
  stake: integer("stake").notNull(),
  lockedOdds: decimal("locked_odds", { precision: 8, scale: 2 }).notNull(),
  potentialWin: integer("potential_win").notNull(),
  isResolved: boolean("is_resolved").notNull().default(false),
  isWin: boolean("is_win"),
  isVoid: boolean("is_void").notNull().default(false),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
}, (table) => ({
  userIdx: index("bets_user_idx").on(table.userId),
  marketIdx: index("bets_market_idx").on(table.marketId),
  resolvedIdx: index("bets_resolved_idx").on(table.isResolved),
}));

export const transactions = pgTable("transactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  type: text("type").notNull(), // "bet_placed" | "bet_win" | "bet_loss" | "admin_credit" | "admin_debit" | "refund"
  amount: integer("amount").notNull(),
  balanceAfter: integer("balance_after").notNull(),
  relatedBetId: varchar("related_bet_id").references(() => bets.id),
  description: text("description").notNull(),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
}, (table) => ({
  userIdx: index("transactions_user_idx").on(table.userId),
  typeIdx: index("transactions_type_idx").on(table.type),
}));

export const treasury = pgTable("treasury", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  balance: integer("balance").notNull().default(1000000), // Starting with 1M chips
  totalIssued: integer("total_issued").notNull().default(0),
  totalReclaimed: integer("total_reclaimed").notNull().default(0),
  lastUpdated: timestamp("last_updated").notNull().default(sql`now()`),
});

export const auditLog = pgTable("audit_log", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(), // "market" | "user" | "bet" | "treasury"
  entityId: varchar("entity_id"),
  oldValue: jsonb("old_value"),
  newValue: jsonb("new_value"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
}, (table) => ({
  userIdx: index("audit_user_idx").on(table.userId),
  actionIdx: index("audit_action_idx").on(table.action),
  entityIdx: index("audit_entity_idx").on(table.entityType, table.entityId),
}));

// Schemas for validation
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  approvedBy: true,
  approvedAt: true,
}).extend({
  password: z.string().min(6, "La contraseña debe tener al menos 6 caracteres"),
  username: z.string().min(3, "El nombre de usuario debe tener al menos 3 caracteres"),
});

export const registerUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  role: true,
  balance: true,
  isActive: true,
  approvalStatus: true,
  approvedBy: true,
  approvedAt: true,
}).extend({
  password: z.string().min(6, "La contraseña debe tener al menos 6 caracteres"),
  username: z.string().min(3, "El nombre de usuario debe tener al menos 3 caracteres"),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Las contraseñas no coinciden",
  path: ["confirmPassword"],
});

export const approveUserSchema = z.object({
  userId: z.string(),
  approved: z.boolean(),
  reason: z.string().optional(),
});

export const insertEventSchema = createInsertSchema(events).omit({
  id: true,
  createdAt: true,
  createdBy: true,
});

export const insertMarketSchema = createInsertSchema(markets).omit({
  id: true,
  createdAt: true,
  totalPool: true,
  isResolved: true,
  winningOption: true,
}).extend({
  bettingCloses: z.string().transform((val) => new Date(val)),
  eventDate: z.string().transform((val) => new Date(val)),
  options: z.array(z.object({
    id: z.string(),
    label: z.string(),
    odds: z.number().min(1.01),
    probability: z.number().min(0).max(1),
  })),
});

export const insertBetSchema = createInsertSchema(bets).omit({
  id: true,
  createdAt: true,
  userId: true,
  isResolved: true,
  isWin: true,
  isVoid: true,
}).extend({
  stake: z.number().min(1, "La apuesta mínima es 1 ficha"),
  potentialWin: z.number().min(1, "La ganancia potencial debe ser positiva"),
});

export const loginSchema = z.object({
  username: z.string().min(1, "El nombre de usuario es requerido"),
  password: z.string().min(1, "La contraseña es requerida"),
});

export const chipManagementSchema = z.object({
  userId: z.string(),
  amount: z.number().int(),
  type: z.enum(["credit", "debit"]),
  description: z.string().min(1, "La descripción es requerida"),
});

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type RegisterUser = z.infer<typeof registerUserSchema>;
export type ApproveUser = z.infer<typeof approveUserSchema>;
export type Event = typeof events.$inferSelect;
export type InsertEvent = z.infer<typeof insertEventSchema>;
export type Market = typeof markets.$inferSelect;
export type InsertMarket = z.infer<typeof insertMarketSchema>;
export type Bet = typeof bets.$inferSelect;
export type InsertBet = z.infer<typeof insertBetSchema>;
export type Transaction = typeof transactions.$inferSelect;
export type Treasury = typeof treasury.$inferSelect;
export type AuditLog = typeof auditLog.$inferSelect;
export type LoginCredentials = z.infer<typeof loginSchema>;
export type ChipManagement = z.infer<typeof chipManagementSchema>;

// User approval status enum
export type UserApprovalStatus = "pending" | "approved" | "rejected";

// Market option type
export type MarketOption = {
  id: string;
  label: string;
  odds: number;
  probability: number;
};

// Bet slip types
export type BetSlipItem = {
  marketId: string;
  marketTitle: string;
  selectedOption: string;
  selectedOptionLabel: string;
  odds: number;
  stake?: number;
};

export type ParlayBet = {
  items: BetSlipItem[];
  combinedOdds: number;
  adjustedOdds: number; // After correlation factor
  stake?: number;
};
