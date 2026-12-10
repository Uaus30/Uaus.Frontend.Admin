import { AlertCircle } from "lucide-react";
import {
  CUSTOMER_GENDER,
  OBSERVED_AGE_RANGE,
  type CustomerGenderCode,
  type ObservedAgeRangeCode,
} from "@workspace/api-client-react";
import { Label, Textarea, cn } from "@workspace/ui";
import { PROFILE_ANCHOR } from "../lib/survey-rules";
import { SurveyChoiceButton } from "./SurveyChoiceButton";

/** Limite da observação: o da coluna `survey_responses.notes`. */
const NOTES_MAX_LENGTH = 500;

const GENDERS: ReadonlyArray<{ value: CustomerGenderCode; label: string }> = [
  { value: CUSTOMER_GENDER.Female, label: "Feminino" },
  { value: CUSTOMER_GENDER.Male, label: "Masculino" },
];

/** As quatro faixas do "Quem comprou?" do PDV: o relatório "Perfil dos clientes" fala as mesmas. */
const AGE_RANGES: ReadonlyArray<{ value: ObservedAgeRangeCode; label: string }> = [
  { value: OBSERVED_AGE_RANGE.UpTo17, label: "Até 17" },
  { value: OBSERVED_AGE_RANGE.From18To34, label: "18 a 34" },
  { value: OBSERVED_AGE_RANGE.From35To59, label: "35 a 59" },
  { value: OBSERVED_AGE_RANGE.From60, label: "60 ou mais" },
];

interface SurveyProfileFieldsProps {
  gender: CustomerGenderCode | null;
  ageRange: ObservedAgeRangeCode | null;
  notes: string;
  /** Pesquisa que anota perfil: gênero e faixa são obrigatórios. */
  collectsProfile: boolean;
  missingGender: boolean;
  missingAgeRange: boolean;
  onGender: (value: CustomerGenderCode | null) => void;
  onAgeRange: (value: ObservedAgeRangeCode | null) => void;
  onNotes: (value: string) => void;
}

function Missing({ children }: { children: string }) {
  return (
    <p className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-destructive">
      <AlertCircle className="h-4 w-4" aria-hidden />
      {children}
    </p>
  );
}

/**
 * Depois das perguntas, o perfil de quem respondeu, marcado DE OLHO — sem
 * perguntar idade a ninguém na rua. Tocar de novo no marcado desmarca.
 */
export function SurveyProfileFields({
  gender,
  ageRange,
  notes,
  collectsProfile,
  missingGender,
  missingAgeRange,
  onGender,
  onAgeRange,
  onNotes,
}: SurveyProfileFieldsProps) {
  const missing = missingGender || missingAgeRange;

  return (
    <section
      id={PROFILE_ANCHOR}
      aria-label="Perfil de quem respondeu"
      className={cn(
        "scroll-mt-4 rounded-xl border bg-card p-4 shadow-sm",
        missing ? "border-destructive ring-1 ring-destructive/40" : "border-border",
      )}
    >
      <h2 className="text-lg font-semibold text-foreground">Quem respondeu</h2>
      {collectsProfile && <p className="text-sm text-muted-foreground">Marque de olho, sem perguntar.</p>}

      {collectsProfile && (
        <>
          <p className="mt-4 text-sm font-semibold text-foreground" id="survey-gender-label">
            Gênero aparente
          </p>
          <div
            role="radiogroup"
            aria-labelledby="survey-gender-label"
            className="mt-2 grid grid-cols-2 gap-2"
          >
            {GENDERS.map((option) => (
              <SurveyChoiceButton
                key={option.value}
                role="radio"
                label={option.label}
                selected={gender === option.value}
                onClick={() => onGender(gender === option.value ? null : option.value)}
              />
            ))}
          </div>
          {missingGender && <Missing>Marque o gênero aparente.</Missing>}

          <p className="mt-4 text-sm font-semibold text-foreground" id="survey-age-label">
            Faixa etária aparente
          </p>
          <div
            role="radiogroup"
            aria-labelledby="survey-age-label"
            className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4"
          >
            {AGE_RANGES.map((option) => (
              <SurveyChoiceButton
                key={option.value}
                role="radio"
                label={option.label}
                selected={ageRange === option.value}
                onClick={() => onAgeRange(ageRange === option.value ? null : option.value)}
              />
            ))}
          </div>
          {missingAgeRange && <Missing>Marque a faixa etária aparente.</Missing>}
        </>
      )}

      <Label htmlFor="survey-notes" className="mt-4 block text-sm font-semibold">
        Observações <span className="font-normal text-muted-foreground">(opcional)</span>
      </Label>
      <Textarea
        id="survey-notes"
        className="mt-2 text-base"
        rows={3}
        maxLength={NOTES_MAX_LENGTH}
        placeholder="O que a pessoa disse e não coube nas opções"
        value={notes}
        onChange={(event) => onNotes(event.target.value)}
      />
    </section>
  );
}
