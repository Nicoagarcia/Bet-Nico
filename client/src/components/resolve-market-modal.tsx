import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Market } from "@shared/schema";

interface ResolveMarketModalProps {
  market: Market | null;
  isOpen: boolean;
  onClose: () => void;
}

export function ResolveMarketModal({ market, isOpen, onClose }: ResolveMarketModalProps) {
  const [selectedOption, setSelectedOption] = useState<string>("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const resolveMarketMutation = useMutation({
    mutationFn: async ({ marketId, winningOption }: { marketId: string; winningOption: string }) => {
      const response = await apiRequest("POST", `/api/markets/${marketId}/resolve`, {
        winningOption,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/markets"] });
      queryClient.invalidateQueries({ queryKey: ["/api/rankings"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      setSelectedOption("");
      onClose();
      toast({
        title: "¡Mercado resuelto!",
        description: "El mercado se ha resuelto exitosamente y las apuestas han sido liquidadas.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "No se pudo resolver el mercado",
      });
    },
  });

  const handleResolve = () => {
    if (!market || !selectedOption) return;

    resolveMarketMutation.mutate({
      marketId: market.id,
      winningOption: selectedOption,
    });
  };

  const handleClose = () => {
    setSelectedOption("");
    onClose();
  };

  if (!market) return null;

  const marketOptions = typeof market.options === 'string' 
    ? JSON.parse(market.options) 
    : market.options;

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md" data-testid="modal-resolve-market">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">
            Resolver Mercado
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Market Info */}
          <div className="bg-muted/50 p-4 rounded-lg space-y-2">
            <h3 className="font-semibold text-lg">{market.title}</h3>
            <p className="text-sm text-muted-foreground">{market.description}</p>
            <div className="flex gap-2">
              <Badge variant="outline">
                {market.inputType === "yes_no" && "Sí/No"}
                {market.inputType === "multiple_choice" && "Opción Múltiple"}
                {market.inputType === "numeric" && "Numérico"}
                {market.inputType === "date_time" && "Fecha/Hora"}
              </Badge>
              <Badge variant="outline">
                {market.settlementType === "FIXED" && "Cuotas Fijas"}
                {market.settlementType === "POOL" && "Pozo"}
                {market.settlementType === "NEAREST" && "Más Cercano"}
              </Badge>
            </div>
          </div>

          {/* Option Selection */}
          <div className="space-y-4">
            <Label className="text-base font-semibold">
              Selecciona la opción ganadora:
            </Label>
            
            <RadioGroup 
              value={selectedOption} 
              onValueChange={setSelectedOption}
              className="space-y-3"
            >
              {marketOptions.map((option: any, index: number) => (
                <div key={option.id || index} className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-muted/50 transition-colors">
                  <RadioGroupItem 
                    value={String(option.id)} 
                    id={String(option.id)}
                    data-testid={`radio-option-${option.id}`}
                  />
                  <Label 
                    htmlFor={String(option.id)} 
                    className="flex-1 cursor-pointer font-medium"
                  >
                    {option.label}
                  </Label>
                  <Badge variant="secondary">
                    {option.odds}x
                  </Badge>
                </div>
              ))}
            </RadioGroup>
          </div>

          {/* Warning */}
          <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 p-4 rounded-lg">
            <p className="text-sm text-yellow-800 dark:text-yellow-200">
              <strong>⚠️ Advertencia:</strong> Una vez resuelto el mercado, todas las apuestas serán liquidadas automáticamente y no se podrá deshacer esta acción.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              onClick={handleClose}
              className="flex-1"
              data-testid="button-cancel-resolve"
            >
              Cancelar
            </Button>
            <Button
              onClick={handleResolve}
              disabled={!selectedOption || resolveMarketMutation.isPending}
              className="flex-1"
              data-testid="button-confirm-resolve"
            >
              {resolveMarketMutation.isPending ? "Resolviendo..." : "Resolver Mercado"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}