import { useState } from "react";
import { MessageSquareText, Pencil } from "lucide-react";
import { Button, Textarea } from "@workspace/ui";

/** Mesmo teto do backend (`SaveDailyNoteRequest.TextMaxLength`). */
export const DAY_NOTE_MAX_LENGTH = 500;

type DayNoteEditorProps = {
  /** Observação já gravada para o dia; ausente quando não há. */
  note?: string;
  isSaving: boolean;
  /** Texto vazio apaga a observação. */
  onSave: (text: string) => Promise<unknown>;
};

/**
 * DayNoteEditor
 *
 * A observação do dono sobre o dia escolhido no calendário — "fomos a Maringá
 * repor estoque", "sábado fraco por mau tempo" —, para que daqui a meses o número
 * baixo (ou o dia sem venda) tenha explicação. Mostra o texto com "Editar", ou o
 * botão de adicionar quando não há. O componente é montado com `key` = a data: ao
 * trocar de dia o rascunho não vaza para o dia seguinte.
 */
export function DayNoteEditor({ note, isSaving, onSave }: DayNoteEditorProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note ?? "");

  const startEditing = () => {
    setDraft(note ?? "");
    setEditing(true);
  };

  const save = async (text: string) => {
    try {
      await onSave(text);
      setEditing(false);
    } catch {
      // O toast de erro vem do hook; o texto digitado fica na caixa para tentar de novo.
    }
  };

  if (!editing) {
    return (
      <div className="border-t border-border/40 pt-2">
        {note ? (
          <div className="flex items-start gap-2">
            <MessageSquareText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
            <p className="min-w-0 flex-1 whitespace-pre-line break-words text-xs text-foreground">{note}</p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 shrink-0 px-2 text-xs"
              onClick={startEditing}
            >
              <Pencil className="mr-1 h-3 w-3" /> Editar
            </Button>
          </div>
        ) : (
          <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={startEditing}>
            <MessageSquareText className="mr-1.5 h-3.5 w-3.5" /> Adicionar observação
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2 border-t border-border/40 pt-2">
      <label className="text-xs font-medium text-muted-foreground" htmlFor="day-note">
        Observação do dia
      </label>
      <Textarea
        id="day-note"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        maxLength={DAY_NOTE_MAX_LENGTH}
        rows={3}
        autoFocus
        placeholder="Ex.: fomos a Maringá repor estoque; mau tempo; feriado local"
        className="text-sm"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] tabular-nums text-muted-foreground">
          {draft.length}/{DAY_NOTE_MAX_LENGTH}
        </span>
        <div className="flex gap-2">
          {note && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive"
              disabled={isSaving}
              onClick={() => void save("")}
            >
              Excluir
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isSaving}
            onClick={() => setEditing(false)}
          >
            Cancelar
          </Button>
          <Button type="button" size="sm" disabled={isSaving} onClick={() => void save(draft)}>
            Salvar
          </Button>
        </div>
      </div>
    </div>
  );
}
