import type { ScreenPoint } from "../city/types";
import type { CardanoBlock } from "../cardano/types";
import { formatBytes, formatCount, formatHeight, formatTimeAgo, formatUtcTime } from "../utils/format";

interface CardanoHoverCardProps {
  block: CardanoBlock;
  isTip: boolean;
  anchor: ScreenPoint;
  stageWidth: number;
  stageHeight: number;
}

const CARD_WIDTH = 246;
const CARD_HEIGHT = 150;
const MARGIN = 14;

export function CardanoHoverCard({ block, isTip, anchor, stageWidth, stageHeight }: CardanoHoverCardProps) {
  let left = anchor.x + 32;
  if (left + CARD_WIDTH + MARGIN > stageWidth) left = anchor.x - CARD_WIDTH - 32;
  left = Math.max(MARGIN, Math.min(stageWidth - CARD_WIDTH - MARGIN, left));
  const top = Math.max(MARGIN, Math.min(stageHeight - CARD_HEIGHT - 56, anchor.y - CARD_HEIGHT * 0.45));

  return (
    <div
      className="bsc-hover-card is-ada"
      style={{ transform: `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)` }}
      role="tooltip"
    >
      <div className="bsc-hover-head">
        <div>
          <span className={isTip ? "bsc-hover-height is-ada-tip" : "bsc-hover-height"}>
            Block {formatHeight(block.height)}
          </span>
          <span className="bsc-hover-pool">
            Epoch {block.epoch} · slot {formatCount(block.epochSlot)}
          </span>
        </div>
        <span className="bsc-hover-age">{formatTimeAgo(block.timestamp)}</span>
      </div>

      <dl className="bsc-hover-grid">
        <div>
          <dt>Transactions</dt>
          <dd>{formatCount(block.txCount)}</dd>
        </div>
        <div>
          <dt>Block Size</dt>
          <dd>{formatBytes(block.size)}</dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd>{formatUtcTime(block.timestamp)}</dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>{isTip ? "Chain tip" : "Confirmed"}</dd>
        </div>
      </dl>

      <div className="bsc-hover-foot">Click building to pin in inspector</div>
    </div>
  );
}
