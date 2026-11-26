import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface ChecklistItem {
  key: string;
  emoji: string;
  label: string;
}

// Default checklist items for each group
// NOTE: Items with key starting in "_section_" are treated as visual headers,
// not counted in progress/score. See src/lib/executionScore.ts
const DEFAULTS: Record<string, ChecklistItem[]> = {
  operational: [
    // 1 — MODO CAÇA (antes do trade)
    { key: "_section_1", emoji: "🎯", label: "1 — MODO CAÇA (antes do trade)" },
    { key: "smc_1_0", emoji: "📍", label: "Preço na zona do HTF/MTF" },
    { key: "smc_1_1", emoji: "📰", label: "Sem notícia forte agora (ou decidi ficar de fora)" },
    { key: "smc_1_2", emoji: "🧠", label: "Check emocional ok" },
    { key: "smc_1_3", emoji: "🛡️", label: "Não bati $200 nem levei 2 stops no dia" },

    // 2 — FLUXO HTF > MTF (TRAVA)
    { key: "_section_2", emoji: "🧭", label: "2 — FLUXO HTF > MTF (REGRA DE OURO)" },
    { key: "smc_2_0", emoji: "📊", label: "30m com direção definida" },
    { key: "smc_2_1", emoji: "📈", label: "15m alinhado" },
    { key: "smc_2_2", emoji: "🧱", label: "5m zona e estrutura a favor" },
    { key: "smc_2_3", emoji: "✅", label: "Só a favor do fluxo, origem da fibo intacta" },

    // 3 — ZONA HTF/MTF (TRAVA)
    { key: "_section_3", emoji: "📦", label: "3 — ZONA HTF/MTF (REGRA DE OURO)" },
    { key: "smc_3_0", emoji: "📐", label: "Fibo na perna de impulso correta" },
    { key: "smc_3_1", emoji: "⚖️", label: "Preço em desconto (compra) / prêmio (venda) além dos 50%" },
    { key: "smc_3_2", emoji: "🎯", label: "OB coincidindo com 50/62/75/85/100%" },
    { key: "smc_3_3", emoji: "💧", label: "Liquidez varrida antes ou durante a entrada na zona" },

    // 4 — GATILHO LTF (TRAVA)
    { key: "_section_4", emoji: "⚡", label: "4 — GATILHO LTF (REGRA DE OURO)" },
    { key: "smc_4_0", emoji: "🔁", label: "CHoCH do M1/M2 fechado na zona após CHoCH/BOS do MTF/HTF" },
    { key: "smc_4_1", emoji: "🧭", label: "5m não está contra" },
    { key: "smc_4_2", emoji: "📦", label: "OB do LTF (M1, M2 ou M5 no máx.) do lado certo dos 50%" },
    { key: "smc_4_3", emoji: "📐", label: "Fibo do LTF do começo da perna ao topo do CHoCH" },
    { key: "smc_4_4", emoji: "🎯", label: "Recuo a 75% ou 85% (62% e 50% não pego)" },

    // 5 — EXECUÇÃO (TRAVA)
    { key: "_section_5", emoji: "💰", label: "5 — EXECUÇÃO (REGRA DE OURO)" },
    { key: "smc_5_0", emoji: "🎯", label: "Entrada no OB em 75% ou 85%" },
    { key: "smc_5_1", emoji: "🛑", label: "Stop no começo da perna (folga de spread)" },
    { key: "smc_5_2", emoji: "📏", label: "Stop em pontos cabe na régua (OB não gigante)" },
    { key: "smc_5_3", emoji: "✋", label: "Mão padrão fixa" },
    { key: "smc_5_4", emoji: "🚀", label: "Alvo mínimo 1:3 com espaço livre" },
    { key: "smc_5_5", emoji: "✅", label: "RR real ≥ 1:3 depois do spread" },

    // 6 — GESTÃO
    { key: "_section_6", emoji: "🛡️", label: "6 — GESTÃO" },
    { key: "smc_6_0", emoji: "💥", label: "BOS confirmado = stop no breakeven" },
    { key: "smc_6_1", emoji: "🔒", label: "Não mexo no stop antes do BOS" },
    { key: "smc_6_2", emoji: "🚫", label: "Sem adicionar posição" },
    { key: "smc_6_3", emoji: "🏁", label: "Fim em stop, BE ou alvo — sem fechar por medo" },

    // 7 — PÓS-TRADE
    { key: "_section_7", emoji: "📝", label: "7 — PÓS-TRADE" },
    { key: "smc_7_0", emoji: "📸", label: "Print salvo" },
    { key: "smc_7_1", emoji: "📊", label: "Anotei hora, ativo, stop em pontos, RR e resultado" },
    { key: "smc_7_2", emoji: "🔍", label: "Revisei qual item faltou" },
    { key: "smc_7_3", emoji: "🏆", label: "Cumpri o plano" },
  ],
  emotional: [
    { key: "hydration", emoji: "❓", label: "Estou mentalmente preparado para fazer este trade?" },
    { key: "breathing", emoji: "❓", label: "Estou emocionalmente estável neste momento?" },
    { key: "mentalClarity", emoji: "❓", label: "Tenho confiança no meu plano de trading?" },
  ],
  routine: [
    { key: "nightAnalysis", emoji: "🌙", label: "Fiz análise de mercado na noite anterior (20h-20h30)" },
    { key: "morningReview", emoji: "🌅", label: "Revisei as marcações da noite ao acordar" },
    { key: "regionsValidated", emoji: "🎯", label: "Verifiquei se as regiões traçadas estão sendo buscadas/respeitadas" },
    { key: "sleep", emoji: "😴", label: "Dormi bem e estou descansado" },
  ],
  rational: [
    { key: "analysisConfirmed", emoji: "✅", label: "Confirmei a análise técnica" },
    { key: "planRespected", emoji: "📋", label: "Respeitei o plano operacional" },
    { key: "riskManaged", emoji: "🛡️", label: "Gerenciei o risco corretamente" },
  ],
  plan: [
    { key: "step1", emoji: "1️⃣", label: "Confirmação de Estrutura (HTF)|CHoCH (Change of Character) validado em timeframe maior" },
    { key: "step2", emoji: "2️⃣", label: "Caixa de Gann Traçada|Desenhar a Gann Box no movimento principal para identificar níveis" },
    { key: "step3", emoji: "3️⃣", label: "Região Descontada (50%)|Preço está na região de desconto (abaixo de 50% da Gann Box)" },
    { key: "step4", emoji: "4️⃣", label: "Order Block Identificado|Identificar o Order Block (OB) na zona de interesse" },
    { key: "step5", emoji: "5️⃣", label: "Entrada nos 50% do OB|Posicionar entrada nos 50% do Order Block para melhor R:R" },
    { key: "step6", emoji: "6️⃣", label: "Stop & Risk Management|Stop loss posicionado corretamente, risco controlado (máx 1-2% do capital)" },
    { key: "step7", emoji: "7️⃣", label: "Tempo Gráfico Operacional|Confirmação no timeframe operacional antes de executar" },
  ],
  goldenRule: [
    { key: "goldenRule", emoji: "⚡", label: "Regra de Ouro|Somente execute se todos os itens estiverem confirmados. Setup incompleto = sem entrada. Alvo mínimo de R:R 1:3." },
  ],
};

export function getDefaultItems(group: string): ChecklistItem[] {
  return DEFAULTS[group] || [];
}

export function useCustomChecklists(group: string) {
  const { user } = useAuth();
  const [items, setItems] = useState<ChecklistItem[]>(DEFAULTS[group] || []);
  const [isLoading, setIsLoading] = useState(true);
  const [isCustomized, setIsCustomized] = useState(false);

  useEffect(() => {
    if (!user) return;
    setIsLoading(true);
    supabase
      .from("custom_checklists" as any)
      .select("items")
      .eq("user_id", user.id)
      .eq("checklist_group", group)
      .maybeSingle()
      .then(({ data }: any) => {
        if (data?.items && Array.isArray(data.items) && data.items.length > 0) {
          setItems(data.items);
          setIsCustomized(true);
        } else {
          setItems(DEFAULTS[group] || []);
          setIsCustomized(false);
        }
        setIsLoading(false);
      });
  }, [user, group]);

  const saveItems = useCallback(async (newItems: ChecklistItem[]) => {
    if (!user) return;
    setItems(newItems);
    setIsCustomized(true);
    await supabase
      .from("custom_checklists" as any)
      .upsert({
        user_id: user.id,
        checklist_group: group,
        items: newItems,
      } as any, { onConflict: "user_id,checklist_group" });
  }, [user, group]);

  const resetToDefaults = useCallback(async () => {
    if (!user) return;
    const defaults = DEFAULTS[group] || [];
    setItems(defaults);
    setIsCustomized(false);
    await supabase
      .from("custom_checklists" as any)
      .delete()
      .eq("user_id", user.id)
      .eq("checklist_group", group);
  }, [user, group]);

  return { items, isLoading, isCustomized, saveItems, resetToDefaults };
}
