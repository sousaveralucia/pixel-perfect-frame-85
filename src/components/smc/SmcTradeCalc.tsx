import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { OpApi } from "@/hooks/useOp";
import { Asset, Dir, riskUsd, maxStopPoints, maxLeg } from "@/lib/smc/engine";

export interface SmcCalcMeta {
  asset: Asset;
  dir: Dir;
  ltfLevel: 0.75 | 0.85;
  stopPts: number;
  riskUsd: number;
  reguaOk: boolean;
  bosConfirmed: boolean;
  beMoved: boolean;
}

interface Props {
  op: OpApi;
  bosConfirmed: boolean;
  beMoved: boolean;
  onBosChange: (v: boolean) => void;
  onBeChange: (v: boolean) => void;
  onApply: (fields: { asset: Asset; entryPrice: string; stopLoss: string; takeProfit: string }, meta: SmcCalcMeta) => void;
}

export default function SmcTradeCalc({ op, bosConfirmed, beMoved, onBosChange, onBeChange, onApply }: Props) {
  const s = op.settings;
  const [asset, setAsset] = useState<Asset>("NAS100");
  const [dir, setDir] = useState<Dir>("compra");
  const [level, setLevel] = useState<0.75 | 0.85>(0.75);
  const [start, setStart] = useState("");
  const [top, setTop] = useState("");

  const inst = s.instruments[asset];
  const st = Number(start);
  const tp = Number(top);
  const valid = start !== "" && top !== "" && st !== tp;
  const R = tp - st;
  const sign = Math.sign(R) || 1;
  const entry = tp - level * R;
  const stop = st - sign * inst.spread;
  const stopPts = Math.abs(entry - stop);
  const target = entry + sign * 3 * stopPts;
  const risk = riskUsd(stopPts, inst.contracts, inst.pointValue);
  const stopMax = maxStopPoints(s.riskCap, inst.contracts, inst.pointValue);
  const giant = valid && risk > s.riskCap;
  const dirOk = !valid || (dir === "compra" ? R > 0 : R < 0);
  const f = (n: number) => (valid ? n.toFixed(2) : "—");

  const handleApply = () => {
    if (!valid) return;
    onApply(
      { asset, entryPrice: entry.toFixed(2), stopLoss: stop.toFixed(2), takeProfit: target.toFixed(2) },
      { asset, dir, ltfLevel: level, stopPts, riskUsd: risk, reguaOk: !giant, bosConfirmed, beMoved },
    );
  };

  return (
    <Card className="border-primary/30">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Calculadora e Régua SMC (75% / 85%)</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {(["NAS100", "XAUUSD"] as Asset[]).map((a) => (
            <Button key={a} type="button" size="sm" variant={asset === a ? "default" : "outline"} onClick={() => setAsset(a)}>
              {a} ({s.instruments[a].contract})
            </Button>
          ))}
          {(["compra", "venda"] as Dir[]).map((d) => (
            <Button key={d} type="button" size="sm" variant={dir === d ? "default" : "outline"} onClick={() => setDir(d)}>
              {d}
            </Button>
          ))}
          {([0.75, 0.85] as const).map((l) => (
            <Button key={l} type="button" size="sm" variant={level === l ? "default" : "outline"} onClick={() => setLevel(l)}>
              {l * 100}%
            </Button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-xs">Começo da perna LTF (varredura)</Label>
            <Input inputMode="decimal" value={start} onChange={(e) => setStart(e.target.value)} placeholder="Ex: 20100" />
          </div>
          <div>
            <Label className="text-xs">Topo do CHoCH LTF</Label>
            <Input inputMode="decimal" value={top} onChange={(e) => setTop(e.target.value)} placeholder="Ex: 20180" />
          </div>
        </div>

        {!dirOk && <p className="text-xs text-destructive">A perna informada não bate com a direção ({dir}).</p>}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs">
          {[
            ["Entrada", f(entry)],
            ["Stop", f(stop)],
            ["Alvo 1:3", f(target)],
            ["Stop pts", f(stopPts)],
            ["Risco", valid ? `$${risk.toFixed(0)}` : "—"],
            ["Stop máx", stopMax.toFixed(2)],
            ["Perna máx", maxLeg(stopMax, level).toFixed(2)],
            ["Mão fixa", `${inst.contracts} ${inst.contract}`],
          ].map(([l, v]) => (
            <div key={l} className="rounded-md bg-secondary p-2">
              <p className="text-[10px] text-muted-foreground">{l}</p>
              <p className="text-foreground font-semibold">{v}</p>
            </div>
          ))}
        </div>

        {giant && (
          <div className="rounded-md bg-destructive p-2.5 text-center text-sm font-bold text-destructive-foreground">
            OB GIGANTE — NÃO ENTRO (passou do teto de ${s.riskCap})
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <Checkbox checked={bosConfirmed} onCheckedChange={(v) => onBosChange(!!v)} />
              BOS confirmado
            </label>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <Checkbox checked={beMoved} onCheckedChange={(v) => onBeChange(!!v)} />
              Stop movido para BE
            </label>
          </div>
          <Button type="button" size="sm" variant="secondary" disabled={!valid || !dirOk} onClick={handleApply}>
            Aplicar no trade
          </Button>
        </div>

        {beMoved && !bosConfirmed && (
          <p className="text-xs font-semibold text-destructive">
            PROCESSO QUEBRADO — Stop movido para BE sem BOS confirmado
          </p>
        )}
      </CardContent>
    </Card>
  );
}