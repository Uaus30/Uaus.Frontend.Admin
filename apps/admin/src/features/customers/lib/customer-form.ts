import type { CustomerForm } from "../types";

/** Os campos de "Mais dados": o que ajuda, mas não precisa ser perguntado na hora. */
export type MoreFieldsValue = Pick<
  CustomerForm,
  "document" | "email" | "city" | "acquisitionChannel" | "birthDate" | "address" | "notes"
>;

/**
 * Há algo gravado em "Mais dados"? Na edição, o bloco abre sozinho quando há:
 * recolher o CPF ou o email de quem já os tem esconderia o que o operador veio
 * conferir. A cidade não conta — quase todo cadastro tem a da loja.
 */
export function hasMoreData(form: MoreFieldsValue): boolean {
  return (
    [form.document, form.email, form.birthDate, form.address, form.notes].some(
      (text) => text.trim() !== "",
    ) || form.acquisitionChannel > 0
  );
}
