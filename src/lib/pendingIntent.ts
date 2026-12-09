/**
 * Intentions de parcours (et non état d'identité).
 *
 * Exemple : quelqu'un choisit « créer un compte pour mon enfant » sans être
 * connecté. On retient cette intention le temps de la connexion, puis on le
 * ramène au formulaire enfant.
 *
 * ⚠️ Stockage de session uniquement (`sessionStorage`), jamais le stockage
 *    local : une intention de parcours ne doit pas survivre à l'onglet, encore
 *    moins contaminer une session ultérieure.
 */
const CHILD_REGISTRATION = "folv2_intent_child_registration";

export function rememberChildRegistrationIntent(): void {
  try {
    sessionStorage.setItem(CHILD_REGISTRATION, "1");
  } catch {
    // Stockage indisponible : l'intention est simplement oubliée.
  }
}

export function hasChildRegistrationIntent(): boolean {
  try {
    return sessionStorage.getItem(CHILD_REGISTRATION) === "1";
  } catch {
    return false;
  }
}

/** Consomme l'intention (une seule fois). */
export function consumeChildRegistrationIntent(): boolean {
  const present = hasChildRegistrationIntent();
  try {
    sessionStorage.removeItem(CHILD_REGISTRATION);
  } catch {
    // sans conséquence
  }
  return present;
}

export function clearChildRegistrationIntent(): void {
  try {
    sessionStorage.removeItem(CHILD_REGISTRATION);
  } catch {
    // sans conséquence
  }
}
