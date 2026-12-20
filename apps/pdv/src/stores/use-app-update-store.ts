import { create } from "zustand";

/**
 * A ponte entre o service worker, registrado no `main.tsx` antes do React, e o
 * hook que decide a hora de trocar de versão (`useAppUpdate`).
 */
interface AppUpdateState {
  /** A versão nova já está inteira na máquina; falta recarregar. */
  ready: boolean;
  /** O registro do service worker, por onde se pergunta se saiu versão nova. */
  registration: ServiceWorkerRegistration | null;
}

export const useAppUpdateStore = create<AppUpdateState>(() => ({ ready: false, registration: null }));
