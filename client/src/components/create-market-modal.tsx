import { useState } from "react";
import { X, Calendar, MessageCircleQuestion, Hash, List, HandCoins, Volleyball } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { Card } from "@/components/ui/card";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { MarketTemplates, BettingCalculator } from "@/lib/betting";
import type { MarketOption } from "@shared/schema";

interface CreateMarketModalProps {
  isOpen: boolean;
  onClose: () => void;
  eventId?: string;
}

interface MarketTemplate {
  id: string;
  name: string;
  icon: React.ReactNode;
  inputType: string;
  settlementType: string;
  defaultOptions: Partial<MarketOption>[];
}

const templates: MarketTemplate[] = [
  {
    id: "sports",
    name: "Deportes",
    icon: <Volleyball className="h-6 w-6" />,
    inputType: "multiple_choice",
    settlementType: "FIXED",
    defaultOptions: MarketTemplates.SPORTS_GOALS.options,
  },
  {
    id: "date",
    name: "Fecha/Hora",
    icon: <Calendar className="h-6 w-6" />,
    inputType: "multiple_choice",
    settlementType: "POOL",
    defaultOptions: [],
  },
  {
    id: "yes_no",
    name: "Sí/No",
    icon: <MessageCircleQuestion className="h-6 w-6" />,
    inputType: "yes_no",
    settlementType: "FIXED",
    defaultOptions: MarketTemplates.YES_NO.options,
  },
  {
    id: "numeric",
    name: "Numérico",
    icon: <Hash className="h-6 w-6" />,
    inputType: "multiple_choice",
    settlementType: "NEAREST",
    defaultOptions: [],
  },
  {
    id: "multiple",
    name: "Múltiple",
    icon: <List className="h-6 w-6" />,
    inputType: "multiple_choice",
    settlementType: "FIXED",
    defaultOptions: [],
  },
  {
    id: "pool",
    name: "Pozo",
    icon: <HandCoins className="h-6 w-6" />,
    inputType: "multiple_choice",
    settlementType: "POOL",
    defaultOptions: [],
  },
];

export function CreateMarketModal({ isOpen, onClose, eventId }: CreateMarketModalProps) {
  const [selectedTemplate, setSelectedTemplate] = useState<MarketTemplate | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    category: "deportes",
    bettingCloses: "",
    eventDate: "",
    settlementType: "FIXED",
    houseMargin: [7],
    allowInParlays: true,
    options: [] as MarketOption[],
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const createMarketMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("POST", "/api/markets", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/markets"] });
      toast({
        title: "¡Mercado creado!",
        description: "El nuevo mercado ha sido creado exitosamente.",
      });
      handleClose();
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "No se pudo crear el mercado",
      });
    },
  });

  const handleTemplateSelect = (template: MarketTemplate) => {
    setSelectedTemplate(template);
    setFormData(prev => ({
      ...prev,
      settlementType: template.settlementType,
      options: template.defaultOptions.map((opt, index) => ({
        id: opt.id || index.toString(),
        label: opt.label || "",
        odds: opt.odds || 2.0,
        probability: opt.probability || 1 / template.defaultOptions.length,
      })),
    }));
  };

  const addOption = () => {
    setFormData(prev => ({
      ...prev,
      options: [
        ...prev.options,
        {
          id: prev.options.length.toString(),
          label: "",
          odds: 2.0,
          probability: 0.5,
        },
      ],
    }));
  };

  const updateOption = (index: number, field: keyof MarketOption, value: any) => {
    setFormData(prev => ({
      ...prev,
      options: prev.options.map((opt, i) => 
        i === index ? { ...opt, [field]: value } : opt
      ),
    }));
  };

  const removeOption = (index: number) => {
    setFormData(prev => ({
      ...prev,
      options: prev.options.filter((_, i) => i !== index),
    }));
  };

  const generateDateOptions = () => {
    const startDate = new Date();
    const dateOptions = MarketTemplates.generateDateOptions(startDate, 7);
    setFormData(prev => ({
      ...prev,
      options: dateOptions,
    }));
  };

  const generateNumericOptions = () => {
    const numericOptions = MarketTemplates.generateNumericOptions(0, 10, 1);
    setFormData(prev => ({
      ...prev,
      options: numericOptions,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedTemplate || formData.options.length === 0) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Selecciona un template y agrega opciones",
      });
      return;
    }

    const marketData = {
      eventId: eventId || "default-event",
      title: formData.title,
      description: formData.description || null,
      inputType: selectedTemplate.inputType,
      settlementType: formData.settlementType,
      options: formData.options.map(opt => ({
        ...opt,
        odds: BettingCalculator.probabilityToOdds(opt.probability, formData.houseMargin[0] / 100),
      })),
      houseMargin: formData.houseMargin[0].toString(),
      allowInParlays: formData.allowInParlays,
      correlationFactor: "1.00",
      bettingCloses: formData.bettingCloses,
      eventDate: formData.eventDate,
    };

    createMarketMutation.mutate(marketData);
  };

  const handleClose = () => {
    setSelectedTemplate(null);
    setFormData({
      title: "",
      description: "",
      category: "deportes",
      bettingCloses: "",
      eventDate: "",
      settlementType: "FIXED",
      houseMargin: [7],
      allowInParlays: true,
      options: [],
    });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-card">
        <div className="p-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold">Crear Nuevo Mercado</h2>
            <Button variant="ghost" size="sm" onClick={handleClose} data-testid="button-close-modal">
              <X className="h-5 w-5" />
            </Button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Market Template Selection */}
            <div>
              <Label className="text-sm font-medium mb-3 block">Tipo de Mercado</Label>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {templates.map((template) => (
                  <Button
                    key={template.id}
                    type="button"
                    variant={selectedTemplate?.id === template.id ? "default" : "outline"}
                    className="p-4 h-auto flex flex-col items-center justify-center"
                    onClick={() => handleTemplateSelect(template)}
                    data-testid={`button-template-${template.id}`}
                  >
                    {template.icon}
                    <div className="font-medium mt-2">{template.name}</div>
                  </Button>
                ))}
              </div>
            </div>

            {selectedTemplate && (
              <>
                {/* Basic Information */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="title">Título del Mercado</Label>
                    <Input
                      id="title"
                      value={formData.title}
                      onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                      placeholder="¿Cuántos goles...?"
                      required
                      data-testid="input-title"
                    />
                  </div>
                  <div>
                    <Label htmlFor="category">Categoría</Label>
                    <Select
                      value={formData.category}
                      onValueChange={(value) => setFormData(prev => ({ ...prev, category: value }))}
                    >
                      <SelectTrigger data-testid="select-category">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="deportes">Deportes</SelectItem>
                        <SelectItem value="entretenimiento">Entretenimiento</SelectItem>
                        <SelectItem value="personal">Personal</SelectItem>
                        <SelectItem value="otros">Otros</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <Label htmlFor="description">Descripción</Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Detalles adicionales sobre el evento..."
                    className="h-24"
                    data-testid="textarea-description"
                  />
                </div>

                {/* Timing */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="bettingCloses">Cierre de Apuestas</Label>
                    <Input
                      id="bettingCloses"
                      type="datetime-local"
                      value={formData.bettingCloses}
                      onChange={(e) => setFormData(prev => ({ ...prev, bettingCloses: e.target.value }))}
                      required
                      data-testid="input-betting-closes"
                    />
                  </div>
                  <div>
                    <Label htmlFor="eventDate">Resolución del Evento</Label>
                    <Input
                      id="eventDate"
                      type="datetime-local"
                      value={formData.eventDate}
                      onChange={(e) => setFormData(prev => ({ ...prev, eventDate: e.target.value }))}
                      required
                      data-testid="input-event-date"
                    />
                  </div>
                </div>

                {/* Market Configuration */}
                <div>
                  <Label className="text-sm font-medium mb-3 block">Configuración del Mercado</Label>
                  <div className="space-y-4 p-4 bg-muted rounded-lg">
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Tipo de Liquidación</span>
                      <Select
                        value={formData.settlementType}
                        onValueChange={(value) => setFormData(prev => ({ ...prev, settlementType: value }))}
                      >
                        <SelectTrigger className="w-48" data-testid="select-settlement-type">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="FIXED">FIXED (Cuotas Fijas)</SelectItem>
                          <SelectItem value="POOL">POOL (Pozo por Evento)</SelectItem>
                          <SelectItem value="NEAREST">NEAREST (Más Cercano)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Margen de Casa (%)</span>
                      <div className="flex items-center space-x-4">
                        <Slider
                          value={formData.houseMargin}
                          onValueChange={(value) => setFormData(prev => ({ ...prev, houseMargin: value }))}
                          max={20}
                          step={1}
                          className="w-24"
                          data-testid="slider-house-margin"
                        />
                        <span className="text-sm font-medium w-8">{formData.houseMargin[0]}%</span>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="allowInParlays"
                        checked={formData.allowInParlays}
                        onCheckedChange={(checked) => setFormData(prev => ({ ...prev, allowInParlays: !!checked }))}
                        data-testid="checkbox-allow-parlays"
                      />
                      <Label htmlFor="allowInParlays" className="text-sm">Permitir en combinadas</Label>
                    </div>
                  </div>
                </div>

                {/* Options Configuration */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <Label className="text-sm font-medium">Opciones de Apuesta</Label>
                    <div className="flex space-x-2">
                      {selectedTemplate.id === "date" && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={generateDateOptions}
                          data-testid="button-generate-dates"
                        >
                          Generar Fechas
                        </Button>
                      )}
                      {selectedTemplate.id === "numeric" && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={generateNumericOptions}
                          data-testid="button-generate-numbers"
                        >
                          Generar Números
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={addOption}
                        data-testid="button-add-option"
                      >
                        Agregar Opción
                      </Button>
                    </div>
                  </div>
                  
                  <div className="space-y-3 max-h-60 overflow-y-auto">
                    {formData.options.map((option, index) => (
                      <div key={index} className="flex items-center space-x-3 p-3 bg-background rounded border">
                        <Input
                          placeholder="Etiqueta"
                          value={option.label}
                          onChange={(e) => updateOption(index, "label", e.target.value)}
                          className="flex-1"
                          data-testid={`input-option-label-${index}`}
                        />
                        <Input
                          type="number"
                          placeholder="Probabilidad"
                          value={option.probability}
                          onChange={(e) => updateOption(index, "probability", parseFloat(e.target.value) || 0)}
                          step="0.01"
                          min="0"
                          max="1"
                          className="w-24"
                          data-testid={`input-option-probability-${index}`}
                        />
                        <div className="text-sm text-muted-foreground w-16">
                          {BettingCalculator.formatOdds(
                            BettingCalculator.probabilityToOdds(option.probability, formData.houseMargin[0] / 100)
                          )}
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeOption(index)}
                          data-testid={`button-remove-option-${index}`}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex space-x-4 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={handleClose}
                    data-testid="button-cancel"
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="submit"
                    className="flex-1"
                    disabled={createMarketMutation.isPending}
                    data-testid="button-create-market"
                  >
                    {createMarketMutation.isPending ? "Creando..." : "Crear Mercado"}
                  </Button>
                </div>
              </>
            )}
          </form>
        </div>
      </Card>
    </div>
  );
}
