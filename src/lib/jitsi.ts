// Jitsi Meet link helper — no API key needed; rooms are created on first join.
// We use a long random slug so links are effectively unguessable.
export function generateJitsiMeetLink(prefix = "nutripro"): string {
  const rand = crypto.getRandomValues(new Uint8Array(12));
  const slug = Array.from(rand, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 18);
  return `https://meet.jit.si/${prefix}-${slug}`;
}
