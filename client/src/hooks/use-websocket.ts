import { useEffect, useRef, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./use-auth";

interface WebSocketMessage {
  type: 'balance_update' | 'pool_update' | 'new_market' | 'market_resolved' | 'odds_update';
  [key: string]: any;
}

export function useWebSocket() {
  const ws = useRef<WebSocket | null>(null);
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();

  const connect = useCallback(() => {
    if (!isAuthenticated || ws.current?.readyState === WebSocket.OPEN) {
      return;
    }

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const host = window.location.host;
    const wsUrl = `${protocol}//${host}/ws`;
    
    console.log('Connecting to WebSocket:', wsUrl);
    ws.current = new WebSocket(wsUrl);

    ws.current.onopen = () => {
      console.log("WebSocket conectado");
    };

    ws.current.onmessage = (event) => {
      try {
        const message: WebSocketMessage = JSON.parse(event.data);
        handleMessage(message);
      } catch (error) {
        console.error("Error parsing WebSocket message:", error);
      }
    };

    ws.current.onclose = () => {
      console.log("WebSocket desconectado");
      // Attempt to reconnect after 3 seconds
      setTimeout(() => {
        if (isAuthenticated) {
          connect();
        }
      }, 3000);
    };

    ws.current.onerror = (error) => {
      console.error("WebSocket error:", error);
    };
  }, [isAuthenticated]);

  const handleMessage = (message: WebSocketMessage) => {
    switch (message.type) {
      case 'balance_update':
        // Update user balance in cache
        queryClient.setQueryData(["/api/auth/me"], (oldData: any) => {
          if (oldData && oldData.id === message.userId) {
            return { ...oldData, balance: message.balance };
          }
          return oldData;
        });
        break;

      case 'pool_update':
        // Update market pool
        queryClient.setQueryData(["/api/markets"], (oldData: any[]) => {
          if (!oldData) return oldData;
          return oldData.map(market => 
            market.id === message.marketId 
              ? { ...market, totalPool: message.totalPool }
              : market
          );
        });
        break;

      case 'new_market':
        // Add new market to cache
        queryClient.setQueryData(["/api/markets"], (oldData: any[]) => {
          if (!oldData) return [message.market];
          return [message.market, ...oldData];
        });
        break;

      case 'market_resolved':
        // Update resolved market
        queryClient.setQueryData(["/api/markets"], (oldData: any[]) => {
          if (!oldData) return oldData;
          return oldData.map(market => 
            market.id === message.marketId 
              ? { ...market, isResolved: true, winningOption: message.winningOption }
              : market
          );
        });
        // Invalidate user bets and transactions
        queryClient.invalidateQueries({ queryKey: ["/api/bets/my"] });
        queryClient.invalidateQueries({ queryKey: ["/api/transactions/my"] });
        break;

      case 'odds_update':
        // Update market odds
        queryClient.setQueryData(["/api/markets"], (oldData: any[]) => {
          if (!oldData) return oldData;
          return oldData.map(market => 
            market.id === message.marketId 
              ? { ...market, options: message.options }
              : market
          );
        });
        break;
    }
  };

  const disconnect = useCallback(() => {
    if (ws.current) {
      ws.current.close();
      ws.current = null;
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      connect();
    } else {
      disconnect();
    }

    return () => {
      disconnect();
    };
  }, [isAuthenticated, connect, disconnect]);

  return {
    isConnected: ws.current?.readyState === WebSocket.OPEN,
    disconnect,
  };
}
