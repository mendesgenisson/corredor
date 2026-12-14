const BIOMETRIC_ENABLED_KEY = 'pacerun_biometric_enabled_v1';
const BIOMETRIC_CRED_ID_KEY = 'pacerun_biometric_cred_id_v1';
const BIOMETRIC_SESSION_UNLOCKED_KEY = 'pacerun_biometric_unlocked_session_v1';

export interface BiometricResult {
  ok: boolean;
  error?: string;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const padded = base64Url.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(base64Url.length / 4) * 4, '=');
  const binary = atob(padded);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function randomChallenge(length = 32): Uint8Array<ArrayBuffer> {
  const buffer = new ArrayBuffer(length);
  const bytes = new Uint8Array(buffer);
  crypto.getRandomValues(bytes);
  return bytes;
}

/** Verifica se o aparelho/navegador suporta autenticador biométrico nativo da plataforma. */
export async function isBiometricSupported(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (
    typeof window.PublicKeyCredential === 'undefined' ||
    !navigator.credentials ||
    typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== 'function'
  ) {
    return false;
  }

  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

/** Retorna true se o desbloqueio biométrico já estiver configurado neste aparelho. */
export function isBiometricEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const enabled = localStorage.getItem(BIOMETRIC_ENABLED_KEY) === '1';
    const credId = localStorage.getItem(BIOMETRIC_CRED_ID_KEY);
    return enabled && Boolean(credId && credId.trim().length > 0);
  } catch {
    return false;
  }
}

/** Cadastra uma credencial biométrica local (WebAuthn platform authenticator) para desbloquear o app. */
export async function registerBiometricLock(userEmail?: string | null): Promise<BiometricResult> {
  if (typeof window === 'undefined') {
    return { ok: false, error: 'Disponível apenas no navegador ou app instalado.' };
  }

  const supported = await isBiometricSupported();
  if (!supported) {
    return {
      ok: false,
      error: 'Este aparelho ou navegador não suporta biometria local via WebAuthn.',
    };
  }

  try {
    const label = userEmail?.trim() || 'atleta@pacerun';
    const userIdBytes = new TextEncoder().encode(label);
    const userIdBuffer = new ArrayBuffer(userIdBytes.length);
    new Uint8Array(userIdBuffer).set(userIdBytes);

    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge: randomChallenge(),
        rp: {
          name: 'PassoLargo',
          id: window.location.hostname,
        },
        user: {
          id: new Uint8Array(userIdBuffer),
          name: label,
          displayName: 'PassoLargo • Acesso Biométrico',
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60000,
        attestation: 'none',
      },
    })) as PublicKeyCredential | null;

    if (!credential || !credential.rawId) {
      return { ok: false, error: 'Cadastro biométrico não foi concluído.' };
    }

    const credId = bytesToBase64Url(new Uint8Array(credential.rawId));
    localStorage.setItem(BIOMETRIC_CRED_ID_KEY, credId);
    localStorage.setItem(BIOMETRIC_ENABLED_KEY, '1');
    return { ok: true };
  } catch (err) {
    const name = err instanceof DOMException ? err.name : '';
    if (name === 'NotAllowedError') {
      return { ok: false, error: 'Cadastro cancelado ou tempo esgotado no leitor biométrico.' };
    }
    if (name === 'InvalidStateError') {
      return { ok: false, error: 'Já existe uma credencial biométrica registrada neste aparelho.' };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível ativar a biometria.',
    };
  }
}

/** Solicita a biometria do aparelho para desbloquear o aplicativo. */
export async function verifyBiometricUnlock(): Promise<BiometricResult> {
  if (typeof window === 'undefined') {
    return { ok: false, error: 'Ambiente inválido.' };
  }

  let credId: string | null = null;
  try {
    credId = localStorage.getItem(BIOMETRIC_CRED_ID_KEY);
  } catch {
    credId = null;
  }

  if (!credId) {
    return { ok: false, error: 'Nenhuma biometria configurada neste aparelho.' };
  }

  try {
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge: randomChallenge(),
        rpId: window.location.hostname,
        allowCredentials: [
          {
            id: base64UrlToBytes(credId),
            type: 'public-key',
            transports: ['internal'],
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    });

    if (!assertion) {
      return { ok: false, error: 'Verificação biométrica não confirmada.' };
    }

    return { ok: true };
  } catch (err) {
    const name = err instanceof DOMException ? err.name : '';
    if (name === 'NotAllowedError') {
      return { ok: false, error: 'Verificação cancelada ou digital não reconhecida.' };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Erro ao validar a biometria.',
    };
  }
}

/** Marca que o usuário já desbloqueou esta sessão (mantém liberado em pull-to-refresh/reload). */
export function markBiometricUnlockedInSession(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(BIOMETRIC_SESSION_UNLOCKED_KEY, '1');
  } catch {
    // ignora erro de storage
  }
}

/** Verifica se esta sessão já foi desbloqueada por biometria ou senha. */
export function isBiometricUnlockedInSession(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return sessionStorage.getItem(BIOMETRIC_SESSION_UNLOCKED_KEY) === '1';
  } catch {
    return false;
  }
}

/** Limpa o estado de desbloqueio da sessão atual (exige biometria novamente). */
export function clearBiometricUnlockedInSession(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(BIOMETRIC_SESSION_UNLOCKED_KEY);
  } catch {
    // ignora erro de storage
  }
}

/** Desativa o bloqueio biométrico salvo neste aparelho. */
export function disableBiometricLock(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(BIOMETRIC_ENABLED_KEY);
    localStorage.removeItem(BIOMETRIC_CRED_ID_KEY);
    sessionStorage.removeItem(BIOMETRIC_SESSION_UNLOCKED_KEY);
  } catch {
    // ignora erro de storage
  }
}
