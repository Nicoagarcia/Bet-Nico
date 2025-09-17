import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import {
  insertUserSchema,
  registerUserSchema,
  approveUserSchema,
  loginSchema,
  insertEventSchema,
  insertMarketSchema,
  insertBetSchema,
  chipManagementSchema,
} from "@shared/schema";
import { z } from "zod";

interface AuthenticatedRequest extends Request {
  user?: any;
}

const sessions = new Map<
  string,
  { userId: string; username: string; role: string }
>();

const wsClients = new Set<WebSocket>();

function generateSessionId(): string {
  return Math.random().toString(36).substring(2) + Date.now().toString(36);
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: any) {
  const sessionId = req.headers.authorization?.replace("Bearer ", "");
  if (!sessionId) {
    return res.status(401).json({ message: "No autorizado" });
  }

  const session = sessions.get(sessionId);
  if (!session) {
    return res.status(401).json({ message: "Sesión inválida" });
  }

  req.user = session;
  next();
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: any) {
  if (req.user?.role !== "admin") {
    return res
      .status(403)
      .json({ message: "Se requieren permisos de administrador" });
  }
  next();
}

function broadcast(data: any) {
  const message = JSON.stringify(data);
  wsClients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);

  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });

  wss.on("connection", (ws) => {
    wsClients.add(ws);

    ws.on("close", () => {
      wsClients.delete(ws);
    });

    ws.on("error", (error) => {
      console.error("WebSocket error:", error);
      wsClients.delete(ws);
    });
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { username, password } = loginSchema.parse(req.body);
      const user = await storage.validateUser(username, password);

      if (!user) {
        return res.status(401).json({ message: "Credenciales inválidas" });
      }

      const sessionId = generateSessionId();
      sessions.set(sessionId, {
        userId: user.id,
        username: user.username,
        role: user.role,
      });

      res.json({
        token: sessionId,
        user: {
          id: user.id,
          username: user.username,
          role: user.role,
          balance: user.balance,
        },
      });
    } catch (error) {
      res.status(400).json({ message: "Datos inválidos" });
    }
  });

  app.post(
    "/api/auth/logout",
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const sessionId = req.headers.authorization?.replace("Bearer ", "");
      if (sessionId) {
        sessions.delete(sessionId);
      }
      res.json({ message: "Sesión cerrada" });
    }
  );

  app.get(
    "/api/auth/me",
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const user = await storage.getUser(req.user!.userId);
        if (!user) {
          return res.status(404).json({ message: "Usuario no encontrado" });
        }

        res.json({
          id: user.id,
          username: user.username,
          role: user.role,
          balance: user.balance,
        });
      } catch (error) {
        res.status(500).json({ message: "Error del servidor" });
      }
    }
  );

  app.post("/api/auth/register", async (req, res) => {
    try {
      const userData = registerUserSchema.parse(req.body);
      const user = await storage.registerUser(userData);

      res.json({
        message:
          "Usuario registrado exitosamente. Pendiente de aprobación por el administrador.",
        userId: user.id,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          message: "Datos inválidos",
          errors: error.errors.map((e) => e.message),
        });
      }
      res.status(400).json({ message: "Error al registrar usuario" });
    }
  });

  app.get(
    "/api/admin/pending-users",
    requireAuth,
    requireAdmin,
    async (req: Request, res: Response) => {
      try {
        const pendingUsers = await storage.getPendingUsers();
        res.json(
          pendingUsers.map((user) => ({
            id: user.id,
            username: user.username,
            role: user.role,
            createdAt: user.createdAt,
            approvalStatus: user.approvalStatus,
          }))
        );
      } catch (error) {
        res.status(500).json({ message: "Error del servidor" });
      }
    }
  );

  app.post(
    "/api/admin/approve-user",
    requireAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const approvalData = approveUserSchema.parse(req.body);
        const updatedUser = await storage.approveUser({
          ...approvalData,
          adminId: req.user!.userId,
        });

        broadcast({
          type: "user_approval",
          userId: updatedUser.id,
          approved: approvalData.approved,
          status: updatedUser.approvalStatus,
        });

        res.json({
          message: approvalData.approved
            ? "Usuario aprobado exitosamente"
            : "Usuario rechazado",
          user: {
            id: updatedUser.id,
            username: updatedUser.username,
            approvalStatus: updatedUser.approvalStatus,
            approvedAt: updatedUser.approvedAt,
          },
        });
      } catch (error) {
        if (error instanceof z.ZodError) {
          return res.status(400).json({
            message: "Datos inválidos",
            errors: error.errors.map((e) => e.message),
          });
        }
        res
          .status(400)
          .json({ message: "Error al procesar aprobación de usuario" });
      }
    }
  );

  app.post(
    "/api/users",
    requireAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const userData = insertUserSchema.parse(req.body);
        const user = await storage.createUser(userData);

        await storage.logAudit({
          userId: req.user!.userId,
          action: "create_user",
          entityType: "user",
          entityId: user.id,
          oldValue: null,
          newValue: { username: user.username, role: user.role },
          ipAddress: req.ip || null,
          userAgent: req.get("User-Agent") || null,
        });

        res.json(user);
      } catch (error) {
        res.status(400).json({ message: "Error al crear usuario" });
      }
    }
  );

  app.get(
    "/api/users",
    requireAuth,
    requireAdmin,
    async (req: Request, res: Response) => {
      try {
        const users = await storage.getAllUsers();
        res.json(users);
      } catch (error) {
        res.status(500).json({ message: "Error del servidor" });
      }
    }
  );

  app.post(
    "/api/users/:id/chips",
    requireAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const { id } = req.params;
        const managementData = chipManagementSchema.parse({
          ...req.body,
          userId: id,
        });

        const result =
          managementData.type === "credit"
            ? await storage.creditUserChips({
                ...managementData,
                adminId: req.user!.userId,
              })
            : await storage.debitUserChips({
                ...managementData,
                adminId: req.user!.userId,
              });

        broadcast({
          type: "balance_update",
          userId: id,
          balance: result.user.balance,
        });

        res.json(result);
      } catch (error) {
        res.status(400).json({ message: "Error en gestión de Nicoins" });
      }
    }
  );

  app.post(
    "/api/events",
    requireAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const eventData = insertEventSchema.parse(req.body);
        const event = await storage.createEvent({
          ...eventData,
          createdBy: req.user!.userId,
        });

        await storage.logAudit({
          userId: req.user!.userId,
          action: "create_event",
          entityType: "event",
          entityId: event.id,
          oldValue: null,
          newValue: eventData,
          ipAddress: req.ip || null,
          userAgent: req.get("User-Agent") || null,
        });

        res.json(event);
      } catch (error) {
        res.status(400).json({ message: "Error al crear evento" });
      }
    }
  );

  app.get("/api/events", requireAuth, async (req: Request, res: Response) => {
    try {
      const events = await storage.getEvents();
      res.json(events);
    } catch (error) {
      res.status(500).json({ message: "Error del servidor" });
    }
  });

  app.post(
    "/api/markets",
    requireAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const marketData = insertMarketSchema.parse(req.body);
        const market = await storage.createMarket(marketData);

        await storage.logAudit({
          userId: req.user!.userId,
          action: "create_market",
          entityType: "market",
          entityId: market.id,
          oldValue: null,
          newValue: marketData,
          ipAddress: req.ip || null,
          userAgent: req.get("User-Agent") || null,
        });

        // Broadcast new market
        broadcast({
          type: "new_market",
          market,
        });

        res.json(market);
      } catch (error) {
        res.status(400).json({ message: "Error al crear mercado" });
      }
    }
  );

  app.get("/api/markets", requireAuth, async (req: Request, res: Response) => {
    try {
      const { eventId } = req.query;
      const markets = await storage.getMarkets(eventId as string);
      res.json(markets);
    } catch (error) {
      res.status(500).json({ message: "Error del servidor" });
    }
  });

  app.post(
    "/api/markets/:id/resolve",
    requireAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const { id } = req.params;
        const { winningOption } = req.body;

        if (!winningOption) {
          return res.status(400).json({ message: "Opción ganadora requerida" });
        }

        const market = await storage.resolveMarket(id, winningOption);

        await storage.logAudit({
          userId: req.user!.userId,
          action: "resolve_market",
          entityType: "market",
          entityId: id,
          oldValue: { isResolved: false },
          newValue: { isResolved: true, winningOption },
          ipAddress: req.ip || null,
          userAgent: req.get("User-Agent") || null,
        });

        broadcast({
          type: "market_resolved",
          marketId: id,
          winningOption,
        });

        res.json(market);
      } catch (error) {
        res.status(400).json({ message: "Error al resolver mercado" });
      }
    }
  );

  app.post(
    "/api/bets",
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const betData = insertBetSchema.parse(req.body);
        const bet = await storage.placeBet({
          ...betData,
          userId: req.user!.userId,
        });

        const user = await storage.getUser(req.user!.userId);

        broadcast({
          type: "balance_update",
          userId: req.user!.userId,
          balance: user?.balance || 0,
        });

        const market = await storage.getMarket(bet.marketId);
        broadcast({
          type: "pool_update",
          marketId: bet.marketId,
          totalPool: market?.totalPool || 0,
        });

        res.json(bet);
      } catch (error) {
        res.status(400).json({ message: "Error al realizar apuesta" });
      }
    }
  );

  app.get(
    "/api/bets/my",
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const bets = await storage.getUserBets(req.user!.userId);
        res.json(bets);
      } catch (error) {
        res.status(500).json({ message: "Error del servidor" });
      }
    }
  );

  // Transactions routes
  app.get(
    "/api/transactions/my",
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const transactions = await storage.getUserTransactions(
          req.user!.userId
        );
        res.json(transactions);
      } catch (error) {
        res.status(500).json({ message: "Error del servidor" });
      }
    }
  );

  app.get(
    "/api/transactions",
    requireAuth,
    requireAdmin,
    async (req: Request, res: Response) => {
      try {
        const transactions = await storage.getAllTransactions();
        res.json(transactions);
      } catch (error) {
        res.status(500).json({ message: "Error del servidor" });
      }
    }
  );

  // Treasury routes
  app.get(
    "/api/treasury",
    requireAuth,
    requireAdmin,
    async (req: Request, res: Response) => {
      try {
        const treasury = await storage.getTreasury();
        res.json(treasury);
      } catch (error) {
        res.status(500).json({ message: "Error del servidor" });
      }
    }
  );

  // Audit routes
  app.get(
    "/api/audit",
    requireAuth,
    requireAdmin,
    async (req: Request, res: Response) => {
      try {
        const logs = await storage.getAuditLogs();
        res.json(logs);
      } catch (error) {
        res.status(500).json({ message: "Error del servidor" });
      }
    }
  );

  // Rankings endpoint
  app.get("/api/rankings", requireAuth, async (req: Request, res: Response) => {
    try {
      const users = await storage.getAllUsers();
      const weekStart = new Date();
      weekStart.setDate(weekStart.getDate() - 7);

      // Calculate weekly winnings for each user
      const rankings = await Promise.all(
        users.map(async (user) => {
          const transactions = await storage.getUserTransactions(user.id);
          const weeklyTransactions = transactions.filter(
            (t) =>
              t.createdAt >= weekStart &&
              (t.type === "bet_win" || t.type === "bet_loss")
          );

          const weeklyWinnings = weeklyTransactions.reduce(
            (sum, t) => sum + t.amount,
            0
          );

          return {
            id: user.id,
            username: user.username,
            balance: user.balance,
            weeklyWinnings,
          };
        })
      );

      // Sort by weekly winnings
      rankings.sort((a, b) => b.weeklyWinnings - a.weeklyWinnings);

      res.json(rankings);
    } catch (error) {
      res.status(500).json({ message: "Error del servidor" });
    }
  });

  return httpServer;
}
