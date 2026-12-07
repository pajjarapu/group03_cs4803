export async function readSessionToken(): Promise<string | undefined> {
  return undefined;
}

export async function storeSessionToken(_token?: string) {
  // The browser stores its session in an HttpOnly cookie.
}
