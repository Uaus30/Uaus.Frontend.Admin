import { useState } from "react";
import {
  Button,
  ChoiceChips,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  cn,
  filledFieldClass,
} from "@workspace/ui";
import { ChevronDown, Loader2, Users } from "lucide-react";
import {
  ageRangeFromBirthDate,
  checkCustomerIdentity,
  formatPhone,
  normalizePhone,
  parseDateBr,
  type CustomerIdentityErrors,
} from "@workspace/core";
import {
  CUSTOMER_AGE_RANGE_LABEL,
  CUSTOMER_GENDER_LABEL,
  type CreateCustomerPayload,
  type CustomerAcquisitionChannelCode,
  type CustomerAgeRangeCode,
  type CustomerGenderCode,
} from "@workspace/api-client-react";
import type { CustomerForm } from "../types";
import { CustomerFormField as Field } from "./CustomerFormField";
import { hasMoreData, type MoreFieldsValue } from "../lib/customer-form";
import { CustomerMoreFields } from "./CustomerMoreFields";

interface CustomerEditorModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** ID do cliente sendo editado, ou null se for novo cadastro. */
  editingId: number | null;
  initialForm: CustomerForm;
  /** DDD padrão da loja: o telefone digitado sem DDD ganha este. */
  defaultAreaCode: number;
  /** Cidade da loja, que o cadastro novo já traz preenchida. */
  defaultCity: string;
  isSaving: boolean;
  onSubmit: (payload: CreateCustomerPayload) => void;
}

type ProfileErrors = { gender?: string; ageRange?: string };

const GENDER_OPTIONS = [1, 2].map((value) => ({ value, label: CUSTOMER_GENDER_LABEL[value] }));
const AGE_RANGE_OPTIONS = [1, 2, 3, 4, 5, 6].map((value) => ({
  value,
  label: CUSTOMER_AGE_RANGE_LABEL[value],
}));

/**
 * Modal de cadastro e edição de cliente (01/10/2026: cadastro do programa de
 * fidelidade; enxuta como o cadastro rápido do PDV desde 07/12/2026, pedido do
 * dono).
 *
 * Em cima, só o que se pergunta em dez segundos: **nome** (apelido serve),
 * **telefone**, **sexo** e **faixa de idade**. O resto ("Mais dados": CPF,
 * email, cidade, como conheceu, nascimento, endereço, observações) fica
 * recolhido. O que foi preenchido fica verde.
 *
 * No cadastro NOVO, sexo e faixa são obrigatórios, como no PDV: o relatório
 * "Perfil dos clientes" compara quem se cadastra com quem só compra, e cadastro
 * sem perfil é o buraco dele. Na edição não: barraria corrigir o telefone de um
 * cliente antigo até alguém adivinhar a idade dele.
 *
 * O telefone é normalizado ao sair do campo — "99876-4321" vira "(44)
 * 99876-4321" na frente do operador, que vê o DDD padrão sendo aplicado. A
 * máscara não roda enquanto ele digita porque cortaria o "+55" de quem cola o
 * número com o código do país.
 */
export function CustomerEditorModal(props: CustomerEditorModalProps) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto border-border/50 bg-card sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-xl">
            <Users className="h-5 w-5 text-primary" /> {props.editingId ? "Editar cliente" : "Novo cliente"}
          </DialogTitle>
          <DialogDescription>
            {props.editingId
              ? "Nome e telefone ou CPF. O resto é opcional."
              : "Nome, telefone ou CPF, sexo e faixa de idade. O resto é opcional."}
          </DialogDescription>
        </DialogHeader>
        {/* A chave remonta o formulário a cada abertura: o estado nasce do cliente certo. */}
        {props.open && <CustomerFormBody key={props.editingId ?? "new"} {...props} />}
      </DialogContent>
    </Dialog>
  );
}

function CustomerFormBody({
  onOpenChange,
  editingId,
  initialForm,
  defaultAreaCode,
  defaultCity,
  isSaving,
  onSubmit,
}: CustomerEditorModalProps) {
  const isNew = editingId === null;
  const [form, setForm] = useState<CustomerForm>(initialForm);
  const [errors, setErrors] = useState<CustomerIdentityErrors & ProfileErrors>({});
  const [moreOpen, setMoreOpen] = useState(!isNew && hasMoreData(initialForm));
  // A configuração da loja pode chegar depois da modal aberta: até o operador
  // mexer na cidade, o cadastro novo mostra a da loja.
  const [cityEdited, setCityEdited] = useState(!isNew);
  const city = cityEdited ? form.city : form.city || defaultCity;

  const set = <K extends keyof CustomerForm>(field: K, value: CustomerForm[K]) =>
    setForm((current) => ({ ...current, [field]: value }));

  // Com o nascimento, a faixa sai dele e os chips só mostram o resultado.
  const birthDate = parseDateBr(form.birthDate);
  const ageFromBirth = birthDate ? ageRangeFromBirthDate(birthDate) : null;
  const ageRange = ageFromBirth ?? form.ageRange;

  const handlePhoneBlur = () => {
    const normalized = normalizePhone(form.phone, defaultAreaCode);
    if (normalized.ok && normalized.phone) set("phone", formatPhone(normalized.phone));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const check = checkCustomerIdentity(form, defaultAreaCode);
    const found: CustomerIdentityErrors & ProfileErrors = { ...check.errors };
    if (isNew && !form.gender) found.gender = "Marque o sexo.";
    if (isNew && !ageRange) found.ageRange = "Marque a faixa de idade.";
    setErrors(found);
    if (Object.keys(found).length > 0) {
      // O erro de CPF ou de nascimento mora em "Mais dados": abre para aparecer.
      if (found.document || found.birthDate) setMoreOpen(true);
      return;
    }

    onSubmit({
      name: form.name.trim(),
      email: form.email.trim() || null,
      phone: check.phone,
      document: check.document,
      address: form.address.trim() || null,
      gender: form.gender as CustomerGenderCode,
      ageRange: ageRange as CustomerAgeRangeCode,
      acquisitionChannel: form.acquisitionChannel as CustomerAcquisitionChannelCode,
      city: city.trim() || null,
      birthDate: check.birthDate,
      notes: form.notes.trim() || null,
    });
  };

  const more: MoreFieldsValue = { ...form, city };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 py-2" noValidate>
      <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
        <Field label="Nome *" error={errors.name}>
          <Input
            aria-label="Nome"
            value={form.name}
            onChange={(event) => set("name", event.target.value)}
            placeholder="Apelido ou primeiro nome serve"
            maxLength={150}
            className={filledFieldClass(form.name.trim().length > 0)}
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
            onBlur={handlePhoneBlur}
            placeholder="(44) 99876-4321"
            className={filledFieldClass(form.phone.trim().length > 0)}
          />
        </Field>
        <Field label={isNew ? "Sexo *" : "Sexo"} error={errors.gender} wide>
          <ChoiceChips
            label="Sexo"
            options={GENDER_OPTIONS}
            value={form.gender || null}
            onChange={(value) => set("gender", value ?? 0)}
          />
        </Field>
        <Field
          label={isNew ? "Faixa de idade *" : "Faixa de idade"}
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
          className="flex w-full cursor-pointer items-center justify-between py-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground"
        >
          Mais dados · CPF, email, cidade, nascimento
          <ChevronDown aria-hidden className={cn("h-4 w-4 transition-transform", moreOpen && "rotate-180")} />
        </button>
        {moreOpen && (
          <div className="pt-3">
            <CustomerMoreFields
              value={more}
              errors={errors}
              onChange={(field, value) => {
                if (field === "city") setCityEdited(true);
                setForm((current) => ({ ...current, [field]: value }));
              }}
            />
          </div>
        )}
      </div>

      <DialogFooter className="pt-2">
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isSaving} className="hover-elevate">
          {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Salvar cliente"}
        </Button>
      </DialogFooter>
    </form>
  );
}
