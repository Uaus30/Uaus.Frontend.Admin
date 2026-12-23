/** O cursor está num campo com algo escrito? No PDV ele mora na busca, quase sempre vazia. */
export function isFocusedFieldFilled(): boolean {
  const field = document.activeElement;
  return (
    (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) && field.value.trim() !== ""
  );
}
