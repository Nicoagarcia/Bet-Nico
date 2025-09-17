import {
  type User,
  type InsertUser,
  type RegisterUser,
  type ApproveUser,
  type Event,
  type InsertEvent,
  type Market,
  type InsertMarket,
  type Bet,
  type InsertBet,
  type Transaction,
  type Treasury,
  type AuditLog,
  type ChipManagement,
  users,
  events,
  markets,
  bets,
  transactions,
  treasury,
  auditLog,
} from "@shared/schema";
import { eq, and, desc } from "drizzle-orm";
import { db } from "./db";
import { randomUUID } from "crypto";
import bcrypt from "bcrypt";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUserBalance(userId: string, newBalance: number): Promise<User>;
  getAllUsers(): Promise<User[]>;

  // User registration and approval
  registerUser(user: RegisterUser): Promise<User>;
  getPendingUsers(): Promise<User[]>;
  approveUser(approval: ApproveUser & { adminId: string }): Promise<User>;
  getUsersByStatus(
    status: "pending" | "approved" | "rejected"
  ): Promise<User[]>;

  // Authentication
  validateUser(username: string, password: string): Promise<User | null>;

  // Events
  createEvent(event: InsertEvent & { createdBy: string }): Promise<Event>;
  getEvents(): Promise<Event[]>;
  getEvent(id: string): Promise<Event | undefined>;

  // Markets
  createMarket(market: InsertMarket): Promise<Market>;
  getMarkets(eventId?: string): Promise<Market[]>;
  getMarket(id: string): Promise<Market | undefined>;
  updateMarket(id: string, updates: Partial<Market>): Promise<Market>;
  resolveMarket(id: string, winningOption: string): Promise<Market>;

  // Bets
  placeBet(bet: InsertBet & { userId: string }): Promise<Bet>;
  getUserBets(userId: string): Promise<Bet[]>;
  getMarketBets(marketId: string): Promise<Bet[]>;
  resolveBets(marketId: string, winningOption: string): Promise<Bet[]>;

  // Transactions
  createTransaction(
    transaction: Omit<Transaction, "id" | "createdAt">
  ): Promise<Transaction>;
  getUserTransactions(userId: string): Promise<Transaction[]>;
  getAllTransactions(): Promise<Transaction[]>;

  // Treasury
  getTreasury(): Promise<Treasury>;
  updateTreasury(updates: Partial<Treasury>): Promise<Treasury>;

  // Audit
  logAudit(audit: Omit<AuditLog, "id" | "createdAt">): Promise<AuditLog>;
  getAuditLogs(userId?: string): Promise<AuditLog[]>;

  // Chip management
  creditUserChips(
    management: ChipManagement & { adminId: string }
  ): Promise<{ user: User; transaction: Transaction }>;
  debitUserChips(
    management: ChipManagement & { adminId: string }
  ): Promise<{ user: User; transaction: Transaction }>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User> = new Map();
  private events: Map<string, Event> = new Map();
  private markets: Map<string, Market> = new Map();
  private bets: Map<string, Bet> = new Map();
  private transactions: Map<string, Transaction> = new Map();
  private treasury: Treasury;
  private auditLogs: Map<string, AuditLog> = new Map();

  constructor() {
    this.treasury = {
      id: randomUUID(),
      balance: 1000000,
      totalIssued: 0,
      totalReclaimed: 0,
      lastUpdated: new Date(),
    };
    this.initializeDefaultData();
  }

  private async initializeDefaultData() {
    // Create admin user
    const adminUser = await this.createUser({
      username: "admin",
      password: "admin123",
      role: "admin",
      balance: 10000,
      isActive: true,
    });

    // Create sample user
    await this.createUser({
      username: "juan.perez",
      password: "user123",
      role: "user",
      balance: 1750,
      isActive: true,
    });
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const hashedPassword = await bcrypt.hash(insertUser.password, 10);
    const user: User = {
      id,
      username: insertUser.username,
      password: hashedPassword,
      role: insertUser.role || "user",
      balance: insertUser.balance || 0,
      isActive: insertUser.isActive ?? true,
      approvalStatus: insertUser.approvalStatus || "approved",
      approvedBy: null,
      approvedAt: null,
      createdAt: new Date(),
    };
    this.users.set(id, user);
    return user;
  }

  async updateUserBalance(userId: string, newBalance: number): Promise<User> {
    const user = this.users.get(userId);
    if (!user) throw new Error("Usuario no encontrado");

    const updatedUser = { ...user, balance: newBalance };
    this.users.set(userId, updatedUser);
    return updatedUser;
  }

  async getAllUsers(): Promise<User[]> {
    return Array.from(this.users.values()).filter((u) => u.isActive);
  }

  async validateUser(username: string, password: string): Promise<User | null> {
    const user = await this.getUserByUsername(username);
    if (!user || !user.isActive) return null;

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) return null;

    // Only allow approved users to login
    if (user.approvalStatus !== "approved") return null;

    return user;
  }

  async createEvent(
    event: InsertEvent & { createdBy: string }
  ): Promise<Event> {
    const id = randomUUID();
    const newEvent: Event = {
      id,
      title: event.title,
      description: event.description || null,
      category: event.category,
      createdBy: event.createdBy,
      isActive: true,
      createdAt: new Date(),
    };
    this.events.set(id, newEvent);
    return newEvent;
  }

  async getEvents(): Promise<Event[]> {
    return Array.from(this.events.values()).filter((e) => e.isActive);
  }

  async getEvent(id: string): Promise<Event | undefined> {
    return this.events.get(id);
  }

  async createMarket(market: InsertMarket): Promise<Market> {
    const id = randomUUID();
    const newMarket: Market = {
      id,
      eventId: market.eventId,
      title: market.title,
      description: market.description || null,
      inputType: market.inputType,
      settlementType: market.settlementType,
      options: market.options,
      houseMargin: market.houseMargin || "7.00",
      allowInParlays: market.allowInParlays ?? true,
      correlationFactor: market.correlationFactor || "1.00",
      bettingCloses: market.bettingCloses,
      eventDate: market.eventDate,
      isResolved: false,
      winningOption: null,
      commitRevealData: market.commitRevealData || null,
      totalPool: 0,
      isActive: true,
      createdAt: new Date(),
    };
    this.markets.set(id, newMarket);
    return newMarket;
  }

  async getMarkets(eventId?: string): Promise<Market[]> {
    const markets = Array.from(this.markets.values()).filter((m) => m.isActive);
    return eventId ? markets.filter((m) => m.eventId === eventId) : markets;
  }

  async getMarket(id: string): Promise<Market | undefined> {
    return this.markets.get(id);
  }

  async updateMarket(id: string, updates: Partial<Market>): Promise<Market> {
    const market = this.markets.get(id);
    if (!market) throw new Error("Mercado no encontrado");

    const updatedMarket = { ...market, ...updates };
    this.markets.set(id, updatedMarket);
    return updatedMarket;
  }

  async resolveMarket(id: string, winningOption: string): Promise<Market> {
    const market = await this.updateMarket(id, {
      isResolved: true,
      winningOption,
    });

    // Resolve all bets for this market
    await this.resolveBets(id, winningOption);
    return market;
  }

  async placeBet(bet: InsertBet & { userId: string }): Promise<Bet> {
    const id = randomUUID();
    const market = await this.getMarket(bet.marketId);
    if (!market) throw new Error("Mercado no encontrado");

    // Calculate potential win
    const potentialWin = Math.floor(
      bet.stake * parseFloat(bet.lockedOdds.toString())
    );

    const newBet: Bet = {
      id,
      userId: bet.userId,
      marketId: bet.marketId,
      betType: bet.betType,
      parlayBets: bet.parlayBets || null,
      selectedOption: bet.selectedOption,
      stake: bet.stake,
      lockedOdds: bet.lockedOdds,
      potentialWin,
      isResolved: false,
      isWin: null,
      isVoid: false,
      createdAt: new Date(),
    };

    this.bets.set(id, newBet);

    // Update user balance
    const user = await this.getUser(bet.userId);
    if (!user) throw new Error("Usuario no encontrado");

    await this.updateUserBalance(bet.userId, user.balance - bet.stake);

    // Update market pool
    await this.updateMarket(bet.marketId, {
      totalPool: market.totalPool + bet.stake,
    });

    // Create transaction
    await this.createTransaction({
      userId: bet.userId,
      type: "bet_placed",
      amount: -bet.stake,
      balanceAfter: user.balance - bet.stake,
      relatedBetId: id,
      description: `Apuesta en: ${market.title}`,
      createdBy: null,
    });

    return newBet;
  }

  async getUserBets(userId: string): Promise<Bet[]> {
    return Array.from(this.bets.values()).filter((b) => b.userId === userId);
  }

  async getMarketBets(marketId: string): Promise<Bet[]> {
    return Array.from(this.bets.values()).filter(
      (b) => b.marketId === marketId
    );
  }

  async resolveBets(marketId: string, winningOption: string): Promise<Bet[]> {
    const marketBets = await this.getMarketBets(marketId);
    const resolvedBets: Bet[] = [];

    for (const bet of marketBets) {
      const isWin = bet.selectedOption === winningOption;
      const updatedBet = {
        ...bet,
        isResolved: true,
        isWin,
      };

      this.bets.set(bet.id, updatedBet);
      resolvedBets.push(updatedBet);

      // Process winnings
      if (isWin) {
        const user = await this.getUser(bet.userId);
        if (user) {
          const newBalance = user.balance + bet.potentialWin;
          await this.updateUserBalance(bet.userId, newBalance);

          await this.createTransaction({
            userId: bet.userId,
            type: "bet_win",
            amount: bet.potentialWin,
            balanceAfter: newBalance,
            relatedBetId: bet.id,
            description: `Ganancia de apuesta`,
            createdBy: null,
          });
        }
      } else {
        await this.createTransaction({
          userId: bet.userId,
          type: "bet_loss",
          amount: 0,
          balanceAfter: (await this.getUser(bet.userId))?.balance || 0,
          relatedBetId: bet.id,
          description: `Apuesta perdida`,
          createdBy: null,
        });
      }
    }

    return resolvedBets;
  }

  async createTransaction(
    transaction: Omit<Transaction, "id" | "createdAt">
  ): Promise<Transaction> {
    const id = randomUUID();
    const newTransaction: Transaction = {
      id,
      ...transaction,
      createdAt: new Date(),
    };
    this.transactions.set(id, newTransaction);
    return newTransaction;
  }

  async getUserTransactions(userId: string): Promise<Transaction[]> {
    return Array.from(this.transactions.values())
      .filter((t) => t.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async getAllTransactions(): Promise<Transaction[]> {
    return Array.from(this.transactions.values()).sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
    );
  }

  async getTreasury(): Promise<Treasury> {
    return this.treasury;
  }

  async updateTreasury(updates: Partial<Treasury>): Promise<Treasury> {
    this.treasury = {
      ...this.treasury,
      ...updates,
      lastUpdated: new Date(),
    };
    return this.treasury;
  }

  async logAudit(audit: Omit<AuditLog, "id" | "createdAt">): Promise<AuditLog> {
    const id = randomUUID();
    const newAudit: AuditLog = {
      id,
      ...audit,
      createdAt: new Date(),
    };
    this.auditLogs.set(id, newAudit);
    return newAudit;
  }

  async getAuditLogs(userId?: string): Promise<AuditLog[]> {
    const logs = Array.from(this.auditLogs.values());
    return userId
      ? logs.filter((l) => l.userId === userId)
      : logs.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async creditUserChips(
    management: ChipManagement & { adminId: string }
  ): Promise<{ user: User; transaction: Transaction }> {
    const user = await this.getUser(management.userId);
    if (!user) throw new Error("Usuario no encontrado");

    const newBalance = user.balance + management.amount;
    const updatedUser = await this.updateUserBalance(
      management.userId,
      newBalance
    );

    const transaction = await this.createTransaction({
      userId: management.userId,
      type: "admin_credit",
      amount: management.amount,
      balanceAfter: newBalance,
      relatedBetId: null,
      description: management.description,
      createdBy: management.adminId,
    });

    await this.logAudit({
      userId: management.adminId,
      action: "credit_chips",
      entityType: "user",
      entityId: management.userId,
      oldValue: { balance: user.balance },
      newValue: { balance: newBalance },
      ipAddress: null,
      userAgent: null,
    });

    return { user: updatedUser, transaction };
  }

  async debitUserChips(
    management: ChipManagement & { adminId: string }
  ): Promise<{ user: User; transaction: Transaction }> {
    const user = await this.getUser(management.userId);
    if (!user) throw new Error("Usuario no encontrado");

    const newBalance = Math.max(0, user.balance - management.amount);
    const actualDebit = user.balance - newBalance;
    const updatedUser = await this.updateUserBalance(
      management.userId,
      newBalance
    );

    const transaction = await this.createTransaction({
      userId: management.userId,
      type: "admin_debit",
      amount: -actualDebit,
      balanceAfter: newBalance,
      relatedBetId: null,
      description: management.description,
      createdBy: management.adminId,
    });

    await this.logAudit({
      userId: management.adminId,
      action: "debit_chips",
      entityType: "user",
      entityId: management.userId,
      oldValue: { balance: user.balance },
      newValue: { balance: newBalance },
      ipAddress: null,
      userAgent: null,
    });

    return { user: updatedUser, transaction };
  }

  // User registration and approval methods
  async registerUser(user: RegisterUser): Promise<User> {
    return this.createUser({
      username: user.username,
      password: user.password,
      role: "user",
      balance: 0,
      isActive: true,
      approvalStatus: "pending",
    });
  }

  async getPendingUsers(): Promise<User[]> {
    return Array.from(this.users.values()).filter(
      (u) => u.approvalStatus === "pending"
    );
  }

  async approveUser(
    approval: ApproveUser & { adminId: string }
  ): Promise<User> {
    const user = this.users.get(approval.userId);
    if (!user) throw new Error("Usuario no encontrado");

    const status = approval.approved ? "approved" : "rejected";
    const updatedUser = {
      ...user,
      approvalStatus: status,
      approvedBy: approval.adminId,
      approvedAt: new Date(),
      isActive: approval.approved,
    };

    this.users.set(approval.userId, updatedUser);

    await this.logAudit({
      userId: approval.adminId,
      action: approval.approved ? "approve_user" : "reject_user",
      entityType: "user",
      entityId: approval.userId,
      oldValue: { approvalStatus: user.approvalStatus },
      newValue: { approvalStatus: status },
      ipAddress: null,
      userAgent: null,
    });

    return updatedUser;
  }

  async getUsersByStatus(
    status: "pending" | "approved" | "rejected"
  ): Promise<User[]> {
    return Array.from(this.users.values()).filter(
      (u) => u.approvalStatus === status
    );
  }
}

export const storage = new MemStorage();
