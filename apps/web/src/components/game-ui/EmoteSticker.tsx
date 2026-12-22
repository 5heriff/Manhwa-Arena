import type { EmoteId } from '@manhwa-arena/shared';
import { AnimatedSticker } from './AnimatedSticker';

interface EmoteStickerProps {
  emoteId: EmoteId;
  className?: string;
}

/**
 * لایه سازگاری برای نمایش استیکر — از کامپوننت AnimatedSticker استفاده می‌کند
 */
export function EmoteSticker({ emoteId, className = 'h-9 w-9' }: EmoteStickerProps) {
  return <AnimatedSticker stickerId={emoteId} sizeClass={className} />;
}
