// Same shape as the server's maskDestination in verify-onboarding-application-contact.

export function maskDestination(channel: "email" | "phone", value: string) {
  const trimmed = value.trim();
  if (!trimmed || trimmed.includes("*"))
    return trimmed;
  if (channel === "phone") {
    const compact = trimmed.replace(/\s+/g, "");
    return compact.length > 9
      ? `${compact.slice(0, 7)}****${compact.slice(-2)}`
      : `****${compact.slice(-2)}`;
  }
  const at = trimmed.lastIndexOf("@");
  if (at < 1)
    return `${trimmed.slice(0, 2)}***`;
  const local = trimmed.slice(0, at);
  return `${local.slice(0, 2)}${"*".repeat(Math.max(local.length - 2, 1))}${trimmed.slice(at)}`;
}
