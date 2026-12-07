import { useState } from "react";
import { ChevronDown, Loader2, UserPlus } from "lucide-react";
import {
  CUSTOMER_AGE_RANGE_LABEL,
  CUSTOMER_GENDER_LABEL,
  CUSTOMER_REGISTRATION_SOURCE,
  type CreateCustomerPayload,
  type CustomerAcquisitionChannelCode,
  type CustomerAgeRangeCode,
  type CustomerGenderCode,
} from "@workspace/api-client-react";
import { Button, ChoiceChips, Input, cn, filledFieldClass } from "@workspace/ui";
import {
  ageRangeFromBirthDate,
  checkCustomerIdentity,
  formatCpf,
  formatPhone,
  normalizePhone,
  parseDateBr,
  type CustomerIdentityErrors,
} from "@workspace/core";
import { CustomerMoreFields, type MoreFieldsValue } from "./customer-more-fields";
import { QuickFormField as Field } from "./quick-form-field";

/** O que a busca já sabia quando o operador pediu para cadastrar. */
export type QuickFormPrefill = { name?: string; phone?: string; document?: string };

type CustomerQuickFormProps = {
  prefill: QuickFormPrefill;
  defaultAreaCode: number;
  defaultCity: string;
  isSaving: boolean;
  onSubmit: (payload: CreateCustomerPayload) => void;
  onBack: () => void;
};

type ProfileErrors = { gender?: string; ageRange?: string };

const GENDER_OPTIONS = [1, 2].map((value) => ({ value, label: CUSTOMER_GENDER_LABEL[value] }));
const AGE_RANGE_OPTIONS = [1, 2, 3, 4, 5, 6].map((value) => ({
  value,
  label: CUSTOMER_AGE_RANGE_LABEL[value],
}));

/**
 * Cadastro rápido do cliente no caixa (01/10/2026; quatro campos desde
 * 06/12/2026).
 *
 * Em cima, só o que se pergunta em dez segundos: **nome** (apelido serve),
 * **telefone**, **sexo** e **faixa de idade** — os três com asterisco são
 * obrigatórios, e o telefone pode dar lugar ao CPF. Sexo e idade passaram a
 * obrigatórios porque o relatório "Perfil dos clientes" compara quem se
 * cadastra com quem só compra, e cadastro sem perfil é o buraco do relatório;
 * o nascimento, quando informado, já dá a faixa.
 *
 * O resto ("Mais dados") fica recolhido. O que está preenchido fica verde, para
 * o operador ver de relance o que falta com o cliente esperando.
 *
 * Confere com as mesmas regras do servidor (`checkCustomerIdentity`) antes de
 * mandar: sem internet o cadastro vai junto com a venda, e um telefone que o
 * servidor recusasse faria o cliente sumir da venda na sincronização.
 */
export function CustomerQuickForm({
  prefill,
  defaultAreaCode,
  defaultCity,
  isSaving,
  onSubmit,
  onBack,
}: CustomerQuickFormProps) {
  const [form, setForm] = useState({
    name: prefill.name ?? "",
    phone: prefill.phone ?? "",
    document: prefill.document ? formatCpf(prefill.document) : "",
    gender: 0,
    ageRange: 0,
    acquisitionChannel: 0,
    city: defaultCity,
    birthDate: "",
    notes: "",
  });
  const [errors, setErrors] = useState<CustomerIdentityErrors & ProfileErrors>({});
  // O CPF que veio da busca precisa estar à vista: foi ele que o operador digitou.
  const [moreOpen, setMoreOpen] = useState(Boolean(prefill.document));
  const set = <K extends keyof typeof form>(field: K, value: (typeof form)[K]) =>
    setForm((current) => ({ ...current, [field]: value }));

  const birthDate = parseDateBr(form.birthDate);
  const ageFromBirth = birthDate ? ageRangeFromBirthDate(birthDate) : null;
  const ageRange = ageFromBirth ?? form.ageRange;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const check = checkCustomerIdentity(form, defaultAreaCode);
    const found: CustomerIdentityErrors & ProfileErrors = { ...check.errors };
    if (!form.gender) found.gender = "Marque o sexo.";
    if (!ageRange) found.ageRange = "Marque a faixa de idade.";
    setErrors(found);
    if (Object.keys(found).length > 0) {
      // O erro de CPF ou de nascimento mora em "Mais dados": abre para aparecer.
      if (found.document || found.birthDate) setMoreOpen(true);
      return;
    }

    onSubmit({
      name: form.name.trim(),
      email: null,
      phone: check.phone,
      document: check.document,
      address: null,
      gender: form.gender as CustomerGenderCode,
      ageRange: ageRange as CustomerAgeRangeCode,
      acquisitionChannel: form.acquisitionChannel as CustomerAcquisitionChannelCode,
      city: form.city.trim() || null,
      birthDate: check.birthDate,
      notes: form.notes.trim() || null,
      registrationSource: CUSTOMER_REGISTRATION_SOURCE.Pdv,
    });
  };

  const more: MoreFieldsValue = {
    document: form.document,
    city: form.city,
    acquisitionChannel: form.acquisitionChannel,
    birthDate: form.birthDate,
    notes: form.notes,
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
        <Field label="Nome *" error={errors.name}>
          <Input
            aria-label="Nome"
            autoFocus={!prefill.name}
            value={form.name}
            onChange={(event) => set("name", event.target.value)}
            placeholder="Apelido ou primeiro nome serve"
            maxLength={150}
            className={cn("h-10", filledFieldClass(form.name.trim().length > 0))}
          />
        </Field>
        <Field
          label="Telefone"
          hint={`Sem DDD, vale o ${defaultAreaCode}. Sem telefone, o CPF em "Mais dados".`}
          error={errors.phone}
        >
          <Input
            aria-label="Telefone"
            inputMode="tel"
            value={form.phone}
            onChange={(event) => set("phone", event.target.value)}
            onBlur={() => {
              const normalized = normalizePhone(form.phone, defaultAreaCode);
              if (normalized.ok && normalized.phone) set("phone", formatPhone(normalized.phone));
            }}
            placeholder="(44) 99876-4321"
            className={cn("h-10 font-mono", filledFieldClass(form.phone.trim().length > 0))}
          />
        </Field>
        <Field label="Sexo *" error={errors.gender} wide>
          <ChoiceChips
            label="Sexo"
            options={GENDER_OPTIONS}
            value={form.gender || null}
            onChange={(value) => set("gender", value ?? 0)}
          />
        </Field>
        <Field
          label="Faixa de idade *"
          hint={ageFromBirth ? "Calculada pelo nascimento." : undefined}
          error={errors.ageRange}
          wide
        >
          <ChoiceChips
            label="Faixa de idade"
            options={AGE_RANGE_OPTIONS}
            value={ageRange || null}
            onChange={(value) => !ageFromBirth && set("ageRange", value ?? 0)}
          />
        </Field>
      </div>

      <div className="border-t border-border/60 pt-2">
        <button
          type="button"
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen((open) => !open)}
          className="flex w-full cursor-pointer items-center justify-between py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground"
        >
          Mais dados · CPF, cidade, nascimento
          <ChevronDown aria-hidden className={cn("h-4 w-4 transition-transform", moreOpen && "rotate-180")} />
        </button>
        {moreOpen && (
          <div className="pt-2">
            <CustomerMoreFields
              value={more}
              errors={errors}
              onChange={(field, value) => setForm((current) => ({ ...current, [field]: value }))}
            />
          </div>
        )}
      </div>

      <div className="flex justify-between gap-2">
        <Button type="button" variant="ghost" onClick={onBack}>
          Voltar para a busca
        </Button>
        <Button type="submit" disabled={isSaving} className="gap-2 font-bold">
          {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
          Cadastrar e usar na venda
        </Button>
      </div>
    </form>
  );
}
