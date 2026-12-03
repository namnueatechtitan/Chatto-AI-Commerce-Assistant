import type { Profile } from "@chatto/shared/ai-contract";

// Facts remain exact evidence spans. Style adds only bounded identity/formatting.
export function styleVerifiedReply(quotes: string[], profile: Profile): string {
  const thai = profile.language === "th",
    particle = profile.pronoun.includes("ครับ")
      ? "ครับ"
      : profile.pronoun.includes("ค่ะ") || profile.pronoun.includes("คะ")
        ? "ค่ะ"
        : "";
  const name = profile.assistantName;
  const introductions = thai
    ? {
        friendly: `${name} ยินดีช่วย${particle}${profile.useEmoji ? " 😊" : ""}`,
        polite: `${name} ขอแจ้งข้อมูลดังนี้${particle}`,
        professional: `${name} · ข้อมูลที่ตรวจสอบได้`,
        concise: name,
      }
    : {
        friendly: `${name}: Happy to help${profile.useEmoji ? " 😊" : "."}`,
        polite: `${name}: Here are the details.`,
        professional: `${name}: Verified information.`,
        concise: name,
      };
  return `${introductions[profile.tone]}\n${quotes.join(profile.responseLength === "short" ? "\n" : "\n\n")}`;
}
