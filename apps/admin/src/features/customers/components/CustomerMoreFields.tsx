import {
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  filledFieldClass,
  formatDigitsKeepingCaret,
} from "@workspace/ui";
import { formatCpf, formatDateBr, type CustomerIdentityErrors } from "@workspace/core";
import { CUSTOMER_ACQUISITION_CHANNEL_LABEL } from "@workspace/api-client-react";
import type { MoreFieldsValue } from "../lib/customer-form";
import { CustomerFormField as Field } from "./CustomerFormField";

const CHANNEL_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8].map((value) => ({
  value,
  label: CUSTOMER_ACQUISITION_CHANNEL_LABEL[value],
}));

type CustomerMoreFieldsProps = {
  value: MoreFieldsValue;
  errors: CustomerIdentityErrors;
  onChange: <K extends keyof MoreFieldsValue>(field: K, value: MoreFieldsValue[K]) => void;
};

/**
 * "Mais dados" do cadastro de cliente no admin (07/12/2026, no molde do cadastro
 * rápido do PDV): CPF, email, cidade, como conheceu, nascimento, endereço e
 * observações. O que está preenchido fica verde.
 */
export function CustomerMoreFields({ value, errors, onChange }: CustomerMoreFieldsProps) {
  const filled = (text: string) => filledFieldClass(text.trim().length > 0);
  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
      <Field label="CPF" hint="Substitui o telefone para achar o cliente." error={errors.document}>
        <Input
          aria-label="CPF"
          inputMode="numeric"
          value={value.document}
          onChange={(event) => onChange("document", formatDigitsKeepingCaret(event.target, formatCpf))}
          placeholder="000.000.000-00"
          className={filled(value.document)}
        />
      </Field>
      <Field label="Email">
        <Input
          aria-label="Email"
          type="email"
          value={value.email}
          onChange={(event) => onChange("email", event.target.value)}
          className={filled(value.email)}
        />
      </Field>
      <Field label="Cidade">
        <Input
          aria-label="Cidade"
          value={value.city}
          onChange={(event) => onChange("city", event.target.value)}
          maxLength={80}
          className={filled(value.city)}
        />
      </Field>
      <Field label="Como conheceu a loja">
        <Select
          value={String(value.acquisitionChannel)}
          onValueChange={(next) => onChange("acquisitionChannel", Number(next))}
        >
          <SelectTrigger
            aria-label="Como conheceu a loja"
            className={filledFieldClass(value.acquisitionChannel > 0)}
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
          className={filled(value.birthDate)}
        />
      </Field>
      <Field label="Endereço">
        <Input
          aria-label="Endereço"
          value={value.address}
          onChange={(event) => onChange("address", event.target.value)}
          className={filled(value.address)}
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
