import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "../../components/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "../../components/dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "../../components/sheet";
import { OverlayBackProvider } from "../use-overlay-back";

/** O "voltar" de quem ligou o provider: guarda o fechar de cada camada aberta. */
function createRegistry() {
  const open: (() => void)[] = [];
  const register = vi.fn((close: () => void) => {
    open.push(close);
    return () => {
      open.splice(open.indexOf(close), 1);
    };
  });
  return { open, register };
}

const LAYERS = {
  Dialog: (open: boolean, onOpenChange: (open: boolean) => void) => (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>Título</DialogTitle>
        <DialogDescription>Texto</DialogDescription>
      </DialogContent>
    </Dialog>
  ),
  AlertDialog: (open: boolean, onOpenChange: (open: boolean) => void) => (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogTitle>Título</AlertDialogTitle>
        <AlertDialogDescription>Texto</AlertDialogDescription>
      </AlertDialogContent>
    </AlertDialog>
  ),
  Sheet: (open: boolean, onOpenChange: (open: boolean) => void) => (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetTitle>Título</SheetTitle>
        <SheetDescription>Texto</SheetDescription>
      </SheetContent>
    </Sheet>
  ),
};

describe("OverlayBackProvider", () => {
  it.each(Object.entries(LAYERS))("%s avisa ao abrir e ao fechar, e obedece ao voltar", (_name, layer) => {
    const { open, register } = createRegistry();
    const onOpenChange = vi.fn();
    const tree = (isOpen: boolean) => (
      <OverlayBackProvider value={register}>{layer(isOpen, onOpenChange)}</OverlayBackProvider>
    );

    const { rerender } = render(tree(false));
    expect(open).toHaveLength(0);

    rerender(tree(true));
    expect(open).toHaveLength(1);

    open[0]!();
    expect(onOpenChange).toHaveBeenCalledWith(false);

    rerender(tree(false));
    expect(open).toHaveLength(0);
  });

  it("chama o onOpenChange do render ATUAL, e não o de quando abriu", () => {
    const { open, register } = createRegistry();
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(
      <OverlayBackProvider value={register}>{LAYERS.Dialog(true, first)}</OverlayBackProvider>,
    );
    rerender(<OverlayBackProvider value={register}>{LAYERS.Dialog(true, second)}</OverlayBackProvider>);

    open[0]!();

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith(false);
    expect(register).toHaveBeenCalledTimes(1);
  });

  it("sem o provider (PDV e loja), o diálogo aberto pelo gatilho abre e fecha como sempre", () => {
    render(
      <Dialog>
        <DialogTrigger>abrir</DialogTrigger>
        <DialogContent>
          <DialogTitle>Título</DialogTitle>
          <DialogDescription>Texto</DialogDescription>
        </DialogContent>
      </Dialog>,
    );

    fireEvent.click(screen.getByText("abrir"));
    expect(screen.getByRole("dialog")).toBeTruthy();

    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
