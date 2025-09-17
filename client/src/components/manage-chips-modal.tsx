import { useState } from "react";
import { X, Plus, Minus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { BettingCalculator } from "@/lib/betting";

interface ManageChipsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface User {
  id: string;
  username: string;
  balance: number;
  role: string;
  isActive: boolean;
}

export function ManageChipsModal({ isOpen, onClose }: ManageChipsModalProps) {
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [amount, setAmount] = useState<string>("");
  const [operation, setOperation] = useState<"credit" | "debit">("credit");
  const [description, setDescription] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState<string>("");

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: users = [] } = useQuery<User[]>({
    queryKey: ["/api/users"],
    enabled: isOpen,
  });

  const chipManagementMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest(
        "POST",
        `/api/users/${data.userId}/chips`,
        {
          amount: data.amount,
          type: data.type,
          description: data.description,
        }
      );
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      queryClient.invalidateQueries({ queryKey: ["/api/treasury"] });

      toast({
        title:
          operation === "credit" ? "Nicoins acreditadas" : "Nicoins debitadas",
        description: `Se ${
          operation === "credit" ? "agregaron" : "retiraron"
        } ${amount} Nicoins ${operation === "credit" ? "a" : "de"} ${
          users.find((u) => u.id === selectedUserId)?.username
        }`,
      });

      // Reset form
      setSelectedUserId("");
      setAmount("");
      setDescription("");
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "No se pudo procesar la operación",
      });
    },
  });

  const filteredUsers = users.filter(
    (user) =>
      user.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.id.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const selectedUser = users.find((u) => u.id === selectedUserId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedUserId || !amount || !description) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Completa todos los campos requeridos",
      });
      return;
    }

    const numAmount = parseInt(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "El monto debe ser un número positivo",
      });
      return;
    }

    chipManagementMutation.mutate({
      userId: selectedUserId,
      amount: numAmount,
      type: operation,
      description,
    });
  };

  const handleClose = () => {
    setSelectedUserId("");
    setAmount("");
    setDescription("");
    setSearchTerm("");
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-4xl max-h-[90vh] overflow-hidden bg-card">
        <CardHeader className="border-b border-border">
          <div className="flex items-center justify-between">
            <CardTitle className="text-2xl font-bold">
              Gestionar Nicoins
            </CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClose}
              data-testid="button-close-chips-modal"
            >
              <X className="h-5 w-5" />
            </Button>
          </div>
        </CardHeader>

        <div className="flex h-[600px]">
          {/* User List */}
          <div className="w-1/2 border-r border-border">
            <div className="p-6 border-b border-border">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar usuario..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                  data-testid="input-search-users"
                />
              </div>
            </div>

            <ScrollArea className="h-[500px]">
              <div className="p-4 space-y-3">
                {filteredUsers.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No se encontraron usuarios
                  </div>
                ) : (
                  filteredUsers.map((user) => (
                    <button
                      key={user.id}
                      onClick={() => setSelectedUserId(user.id)}
                      className={`w-full p-4 rounded-lg border text-left transition-colors ${
                        selectedUserId === user.id
                          ? "border-primary bg-primary/10"
                          : "border-border hover:bg-muted"
                      }`}
                      data-testid={`button-select-user-${user.id}`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 bg-accent rounded-full flex items-center justify-center">
                            <span className="font-semibold text-sm">
                              {user.username.substring(0, 2).toUpperCase()}
                            </span>
                          </div>
                          <div>
                            <div className="font-medium">{user.username}</div>
                            <div className="text-sm text-muted-foreground flex items-center space-x-2">
                              <Badge
                                variant={
                                  user.role === "admin"
                                    ? "default"
                                    : "secondary"
                                }
                              >
                                {user.role === "admin" ? "Admin" : "Usuario"}
                              </Badge>
                              {!user.isActive && (
                                <Badge variant="destructive">Inactivo</Badge>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-accent">
                            {BettingCalculator.formatChips(user.balance)}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            Nicoins
                          </div>
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </ScrollArea>
          </div>

          {/* Management Form */}
          <div className="w-1/2">
            <CardContent className="p-6">
              {!selectedUser ? (
                <div className="flex items-center justify-center h-full text-center">
                  <div>
                    <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                      <Plus className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <h3 className="text-lg font-semibold mb-2">
                      Selecciona un Usuario
                    </h3>
                    <p className="text-muted-foreground">
                      Elige un usuario de la lista para gestionar sus Nicoins
                    </p>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-6">
                  {/* Selected User Info */}
                  <div className="bg-muted p-4 rounded-lg">
                    <div className="flex items-center space-x-3 mb-3">
                      <div className="w-12 h-12 bg-accent rounded-full flex items-center justify-center">
                        <span className="font-semibold">
                          {selectedUser.username.substring(0, 2).toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <h3 className="font-semibold text-lg">
                          {selectedUser.username}
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          {selectedUser.role === "admin"
                            ? "Administrador"
                            : "Usuario"}
                        </p>
                      </div>
                    </div>
                    <div className="text-center py-3 bg-background rounded border">
                      <div className="text-2xl font-bold text-accent">
                        {BettingCalculator.formatChips(selectedUser.balance)}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Saldo actual
                      </div>
                    </div>
                  </div>

                  {/* Operation Type */}
                  <div>
                    <Label className="text-sm font-medium mb-3 block">
                      Tipo de Operación
                    </Label>
                    <div className="grid grid-cols-2 gap-3">
                      <Button
                        type="button"
                        variant={operation === "credit" ? "default" : "outline"}
                        onClick={() => setOperation("credit")}
                        className="justify-start"
                        data-testid="button-operation-credit"
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        Acreditar Nicoins
                      </Button>
                      <Button
                        type="button"
                        variant={operation === "debit" ? "default" : "outline"}
                        onClick={() => setOperation("debit")}
                        className="justify-start"
                        data-testid="button-operation-debit"
                      >
                        <Minus className="h-4 w-4 mr-2" />
                        Debitar Nicoins
                      </Button>
                    </div>
                  </div>

                  {/* Amount */}
                  <div>
                    <Label htmlFor="amount">Cantidad de Nicoins</Label>
                    <Input
                      id="amount"
                      type="number"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="Ingresa la cantidad"
                      min="1"
                      required
                      data-testid="input-chips-amount"
                    />
                  </div>

                  {/* Description */}
                  <div>
                    <Label htmlFor="description">Descripción</Label>
                    <Textarea
                      id="description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Motivo de la operación..."
                      required
                      data-testid="textarea-chips-description"
                    />
                  </div>

                  {/* Preview */}
                  {amount && !isNaN(parseInt(amount)) && (
                    <div className="bg-muted p-4 rounded-lg">
                      <h4 className="font-semibold mb-2">Vista Previa:</h4>
                      <div className="flex items-center justify-between text-sm">
                        <span>Saldo actual:</span>
                        <span className="font-medium">
                          {BettingCalculator.formatChips(selectedUser.balance)}{" "}
                          Nicoins
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span>
                          {operation === "credit" ? "Acreditar:" : "Debitar:"}
                        </span>
                        <span
                          className={`font-medium ${
                            operation === "credit"
                              ? "text-accent"
                              : "text-destructive"
                          }`}
                        >
                          {operation === "credit" ? "+" : "-"}
                          {BettingCalculator.formatChips(parseInt(amount))}{" "}
                          Nicoins
                        </span>
                      </div>
                      <div className="border-t border-border pt-2 mt-2">
                        <div className="flex items-center justify-between font-semibold">
                          <span>Nuevo saldo:</span>
                          <span className="text-accent">
                            {BettingCalculator.formatChips(
                              operation === "credit"
                                ? selectedUser.balance + parseInt(amount)
                                : Math.max(
                                    0,
                                    selectedUser.balance - parseInt(amount)
                                  )
                            )}{" "}
                            Nicoins
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex space-x-4">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setSelectedUserId("")}
                      className="flex-1"
                      data-testid="button-cancel-chips"
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="submit"
                      className="flex-1"
                      disabled={chipManagementMutation.isPending}
                      data-testid="button-confirm-chips"
                    >
                      {chipManagementMutation.isPending
                        ? "Procesando..."
                        : operation === "credit"
                        ? "Acreditar Nicoins"
                        : "Debitar Nicoins"}
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </div>
        </div>
      </Card>
    </div>
  );
}
