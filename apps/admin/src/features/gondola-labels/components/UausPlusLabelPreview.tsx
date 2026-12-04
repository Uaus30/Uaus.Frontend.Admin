import {
  UAUS_PLUS_COLORS,
  UAUS_PLUS_HEAD_HEIGHT_MM,
  UAUS_PLUS_LABEL_HEIGHT_MM,
  UAUS_PLUS_LABEL_WIDTH_MM,
  uausPlusNameFontSizePt,
  uausPlusPriceParts,
  uausPlusTitleFontSizePt,
} from "../uaus-plus-sheet";

/** Pixels por milímetro da prévia: a etiqueta de 40 × 30mm vira 160 × 120px. */
const PX_PER_MM = 4;
/** 1pt = 0,3528mm. */
const ptToPx = (pt: number) => pt * 0.3528 * PX_PER_MM;

interface UausPlusLabelPreviewProps {
  /** O título já resolvido (`uausPlusTitleOf`): o que sai na faixa. */
  title: string;
  /** O nome já cortado (`uausPlusNameOf`): o que sai acima do preço. */
  name: string;
  price: number;
}

/**
 * A etiqueta Uaus+ na tela, nas proporções e corpos do papel (as mesmas funções
 * de `uaus-plus-sheet.ts`), para conferir o título e o nome sem imprimir.
 * Decorativa para o leitor de tela: o título e o preço já estão nos campos.
 */
export function UausPlusLabelPreview({ title, name, price }: UausPlusLabelPreviewProps) {
  const { integer, cents, sizePt, centsSizePt } = uausPlusPriceParts(price);
  const partes = title.split("+");

  return (
    <div
      aria-hidden="true"
      className="flex shrink-0 flex-col overflow-hidden border border-black shadow-sm"
      style={{
        width: UAUS_PLUS_LABEL_WIDTH_MM * PX_PER_MM,
        height: UAUS_PLUS_LABEL_HEIGHT_MM * PX_PER_MM,
        fontFamily: '"Arial Black", Arial, Helvetica, sans-serif',
        fontWeight: 900,
      }}
    >
      <div
        className="flex items-center justify-center overflow-hidden whitespace-nowrap px-1.5"
        style={{
          height: UAUS_PLUS_HEAD_HEIGHT_MM * PX_PER_MM,
          background: UAUS_PLUS_COLORS.head,
          color: UAUS_PLUS_COLORS.headText,
          fontSize: ptToPx(uausPlusTitleFontSizePt(title)),
          lineHeight: 1,
          letterSpacing: "-0.01em",
        }}
      >
        {/* Um span só: partes soltas na faixa (flex) perdem o espaço do começo, como no papel. */}
        <span>
          {partes.map((parte, index) => (
            <span key={index}>
              {parte}
              {index < partes.length - 1 && <span style={{ color: UAUS_PLUS_COLORS.plus }}>+</span>}
            </span>
          ))}
        </span>
      </div>
      <div
        className="flex min-h-0 flex-1 flex-col items-center justify-center px-1.5"
        style={{ background: UAUS_PLUS_COLORS.body, color: UAUS_PLUS_COLORS.price, gap: 0.8 * PX_PER_MM }}
      >
        {name.trim() && (
          <div
            className="max-w-full overflow-hidden text-ellipsis whitespace-nowrap"
            style={{
              fontFamily: "Arial, Helvetica, sans-serif",
              fontWeight: 700,
              fontSize: ptToPx(uausPlusNameFontSizePt(name)),
              lineHeight: 1.15,
            }}
          >
            {name.trim()}
          </div>
        )}
        {/* A mesma caixa do papel: altura da tinta e a tinta subida 0,13 em. */}
        <div
          className="flex items-baseline whitespace-nowrap"
          style={{
            fontSize: ptToPx(sizePt),
            lineHeight: 0.95,
            letterSpacing: "-0.03em",
            transform: "translateY(-0.13em)",
          }}
        >
          <span>{integer},</span>
          <span style={{ fontSize: ptToPx(centsSizePt) }}>{cents}</span>
        </div>
      </div>
    </div>
  );
}
