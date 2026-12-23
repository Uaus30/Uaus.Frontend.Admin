import { useId, useState } from "react";
import { Input, Label, Switch } from "@workspace/ui";
import { SCREENSAVER_LIMITS, useScreensaverStore } from "@/stores/use-screensaver-store";

interface SecondsFieldProps {
  label: string;
  field: keyof typeof SCREENSAVER_LIMITS;
  disabled: boolean;
}

/**
 * Um tempo em segundos. Vale a cada tecla, já dentro dos limites — fechar a modal
 * pelo X ou pelo Esc não perde o que foi digitado. O texto do campo só é acertado
 * ao sair dele: corrigir o "1" de "120" para o mínimo atrapalharia a digitação.
 */
function SecondsField({ label, field, disabled }: SecondsFieldProps) {
  const id = useId();
  const saved = useScreensaverStore((state) => state.settings[field]);
  const update = useScreensaverStore((state) => state.update);
  const [draft, setDraft] = useState<string | null>(null);
  const { min, max } = SCREENSAVER_LIMITS[field];

  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <Label htmlFor={id}>{label}</Label>
        <p className="mt-1 text-xs text-muted-foreground">
          De {min} a {max} segundos
        </p>
      </div>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        disabled={disabled}
        className="w-24 shrink-0 text-right font-mono"
        value={draft ?? String(saved)}
        onChange={(event) => {
          const text = event.target.value;
          setDraft(text);
          if (text.trim() !== "") update({ [field]: Number(text) });
        }}
        onBlur={() => setDraft(null)}
      />
    </div>
  );
}

/** O descanso de tela nas Preferências: liga e desliga, e os dois tempos. */
export function ScreensaverPreferences() {
  const switchId = useId();
  const enabled = useScreensaverStore((state) => state.settings.enabled);
  const update = useScreensaverStore((state) => state.update);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <Label
          htmlFor={switchId}
          className="cursor-pointer text-sm font-bold uppercase tracking-wider text-muted-foreground"
        >
          Descanso de tela
        </Label>
        <Switch id={switchId} checked={enabled} onCheckedChange={(checked) => update({ enabled: checked })} />
      </div>
      <p className="text-xs text-muted-foreground">
        Mostra os banners da loja com o caixa parado, sem deixar o computador suspender. Mexer o mouse ou
        bipar um produto volta para a venda.
      </p>
      <SecondsField label="Começar depois de" field="idleSeconds" disabled={!enabled} />
      <SecondsField label="Tempo de cada banner" field="bannerSeconds" disabled={!enabled} />
    </div>
  );
}
