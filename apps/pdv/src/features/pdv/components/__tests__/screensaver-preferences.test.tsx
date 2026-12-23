import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_SCREENSAVER_SETTINGS,
  readScreensaverSettings,
  useScreensaverStore,
} from "@/stores/use-screensaver-store";
import { PreferencesDialog } from "../preferences-dialog";

const idleField = () => screen.getByLabelText<HTMLInputElement>("Começar depois de");

describe("descanso de tela nas Preferências", () => {
  beforeEach(() => {
    localStorage.clear();
    useScreensaverStore.setState({ settings: DEFAULT_SCREENSAVER_SETTINGS });
    window.innerWidth = 1366;
    window.innerHeight = 768;
  });

  it("mostra o padrão e guarda o tempo digitado sem precisar sair do campo", () => {
    render(<PreferencesDialog open onOpenChange={() => undefined} />);
    expect(idleField().value).toBe("60");

    for (const value of ["1", "12", "120"]) fireEvent.change(idleField(), { target: { value } });

    expect(idleField().value).toBe("120");
    expect(readScreensaverSettings().idleSeconds).toBe(120);
  });

  it("apagar o campo não grava zero, e sair dele mostra o que vale", () => {
    render(<PreferencesDialog open onOpenChange={() => undefined} />);
    fireEvent.change(idleField(), { target: { value: "" } });
    expect(readScreensaverSettings().idleSeconds).toBe(60);

    fireEvent.change(idleField(), { target: { value: "5" } });
    fireEvent.blur(idleField());
    expect(idleField().value).toBe("10");
  });

  it("desligar trava os tempos e fica guardado", () => {
    render(<PreferencesDialog open onOpenChange={() => undefined} />);
    fireEvent.click(screen.getByRole("switch", { name: "Descanso de tela" }));

    expect(idleField().disabled).toBe(true);
    expect(readScreensaverSettings().enabled).toBe(false);
  });

  it("no celular, onde o descanso não roda, a opção não aparece", () => {
    window.innerWidth = 390;
    window.innerHeight = 844;
    render(<PreferencesDialog open onOpenChange={() => undefined} />);
    expect(screen.queryByRole("switch")).toBeNull();
  });
});
