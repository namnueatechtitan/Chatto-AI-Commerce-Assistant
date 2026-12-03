import Image from "next/image";
import styles from "./chatto-ai-avatar.module.css";

export function ChattoAIAvatar({
  size = 36,
  decorative = true,
}: {
  size?: number;
  decorative?: boolean;
}) {
  return (
    <span
      className={styles.avatar}
      style={{ width: size, height: size }}
      aria-hidden={decorative || undefined}
    >
      <Image
        src="/images/onboarding/hero.png"
        width={size}
        height={size}
        sizes={`${size}px`}
        alt={decorative ? "" : "Chatto"}
        className={styles.image}
      />
    </span>
  );
}
