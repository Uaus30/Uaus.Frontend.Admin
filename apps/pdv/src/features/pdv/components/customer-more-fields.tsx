import { CUSTOMER_ACQUISITION_CHANNEL_LABEL } from "@workspace/api-client-react";
import {
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  cn,
  filledFieldClass,
  formatDigitsKeepingCaret,
} from "@workspace/ui";
import { formatCpf, formatDateBr, type CustomerIdentityErrors } from "@workspace/core";
import { QuickFormField as Field } from "./quick-form-field";

const CHANNEL_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8].map((value) => ({
  value,
  label: CUSTOMER_ACQUISITION_CHANNEL_LABEL[value],
}));

export type MoreFieldsValue = {
  document: string;
  city: string;
  acquisitionChannel: number;
  birthDate: string;
  notes: string;
};

type CustomerMoreFieldsProps = {
  value: MoreFieldsValue;
  errors: CustomerIdentityErrors;
  onChange: <K extends keyof MoreFieldsValue>(field: K, value: MoreFieldsValue[K]) => void;
};

/**
 * "Mais dados" do cadastro rápido (06/12/2026): o que ajuda, mas não precisa
 * segurar o cliente no balcão — CPF, cidade, como conheceu, nascimento e
 * observações. Fica recolhido; abre sozinho quando já há CPF vindo da busca ou
 * um erro aqui dentro, para o operador não procurar o que reprovou o cadastro.
 */
export function CustomerMoreFields({ value, errors, onChange }: CustomerMoreFieldsProps) {
  const filled = (text: string) => filledFieldClass(text.trim().length > 0);
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
      <Field label="CPF" hint="Substitui o telefone para achar o cliente." error={errors.document}>
        <Input
          aria-label="CPF"
          inputMode="numeric"
          value={value.document}
          onChange={(event) => onChange("document", formatDigitsKeepingCaret(event.target, formatCpf))}
          placeholder="000.000.000-00"
          className={cn("h-9 font-mono", filled(value.document))}
        />
      </Field>
      <Field label="Cidade">
        <Input
          aria-label="Cidade"
          value={value.city}
          onChange={(event) => onChange("city", event.target.value)}
          maxLength={80}
          className={cn("h-9", filled(value.city))}
        />
      </Field>
      <Field label="Como conheceu a loja">
        <Select
          value={String(value.acquisitionChannel)}
          onValueChange={(next) => onChange("acquisitionChannel", Number(next))}
        >
          <SelectTrigger
            aria-label="Como conheceu a loja"
            className={cn("h-9", filledFieldClass(value.acquisitionChannel > 0))}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="0">Não informado</SelectItem>
            {CHANNEL_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={String(option.value)}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field label="Nascimento" hint="Para o brinde do aniversário." error={errors.birthDate}>
        <Input
          aria-label="Nascimento"
          inputMode="numeric"
          value={value.birthDate}
          onChange={(event) => onChange("birthDate", formatDigitsKeepingCaret(event.target, formatDateBr))}
          placeholder="dd/mm/aaaa"
          className={cn("h-9 font-mono", filled(value.birthDate))}
        />
      </Field>
      <Field label="Observações" hint="Não anote saúde, religião, política, senhas nem dados de cartão." wide>
        <Textarea
          aria-label="Observações"
          value={value.notes}
          onChange={(event) => onChange("notes", event.target.value)}
          maxLength={500}
          rows={2}
          placeholder="Preferências e pedidos. Ex.: gosta de maquiagem; quer aviso quando chegar o pote grande."
          className={filled(value.notes)}
        />
      </Field>
    </div>
  );
}
