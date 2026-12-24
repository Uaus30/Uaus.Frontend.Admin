import loyaltyProgram from "@/assets/screensaver/loyalty-program.png";
import uausPlus from "@/assets/screensaver/uaus-plus.png";
import uopeccanDonation from "@/assets/screensaver/uopeccan-donation.png";

/**
 * Os banners do descanso de tela, na ordem em que aparecem.
 *
 * Moram no pacote do app, e não num endereço da internet: o service worker os
 * guarda na máquina, e o descanso funciona com a loja sem conexão. Para trocar ou
 * acrescentar, ponha o arquivo em `assets/screensaver/` (16:10, até 2 MB — acima
 * disso o service worker o deixa de fora) e liste aqui.
 */
export const SCREENSAVER_BANNERS: string[] = [uopeccanDonation, uausPlus, loyaltyProgram];

/** Baixa a imagem para o cache do navegador e diz se deu certo. */
export function preloadBanner(src: string): Promise<boolean> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(true);
    image.onerror = () => resolve(false);
    image.src = src;
  });
}
