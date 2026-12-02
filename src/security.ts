import * as LocalAuthentication from "expo-local-authentication";

/** O aparelho tem biometria ou senha/PIN/padrão de tela configurados? */
export async function lockAvailable(): Promise<boolean> {
  try {
    return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
  } catch {
    return false;
  }
}

/** Pede biometria; se falhar, o Android oferece a senha/PIN do aparelho. */
export async function authenticate(reason: string): Promise<boolean> {
  try {
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: reason, cancelLabel: "Cancelar" });
    return r.success;
  } catch {
    return false;
  }
}
