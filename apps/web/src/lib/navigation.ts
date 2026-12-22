/** Only return to pages where signing in is part of the flow. */
export function accountReturn(raw: string | null) {
  if (
    !raw ||
    !/^\/(admin|invitations|onboarding|platform)(?:[/?#]|$)/.test(raw) ||
    /[\\\u0000-\u001f]/.test(raw)
  )
    return null;
  try {
    const target = new URL(raw, "https://local.invalid");
    if (
      target.origin !== "https://local.invalid" ||
      !/^\/(admin|invitations|onboarding|platform)(?:\/|$)/.test(
        target.pathname,
      )
    )
      return null;
    return target.pathname + target.search + target.hash;
  } catch {
    return null;
  }
}
