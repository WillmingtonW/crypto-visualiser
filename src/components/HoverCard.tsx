import type { ConfirmedBlock } from "../data/types";
import type { ScreenPoint } from "../city/types";
import {
  formatBtcFromSats,
  formatBytesMb,
  formatCount,
  formatHeight,
  formatSatVb,
  formatTimeAgo,
} from "../utils/format";

interface HoverCardProps {
  block: ConfirmedBlock;
  isTip: boolean;
  anchor: ScreenPoint;
  stageWidth: number;
  stageHeight: number;
}

const CARD_WIDTH = 246;
const CARD_HEIGHT = 164;
const MARGIN = 14;

export function HoverCard({
  block,
  isTip,
  anchor,
  stageWidth,
  stageHeight,
}: HoverCardProps) {
  // Place the floating card beside the hovered tower so the lifted building stays unobstructed.
  const sideGap = 32;
  let left = anchor.x + sideGap;
  if (left + CARD_WIDTH + MARGIN > stageWidth) {
    left = anchor.x - CARD_WIDTH - sideGap;
  }
  left = Math.max(MARGIN, Math.min(stageWidth - CARD_WIDTH - MARGIN, left));

  let top = anchor.y - CARD_HEIGHT * 0.45;
  top = Math.max(MARGIN, Math.min(stageHeight - CARD_HEIGHT - 56, top));

  return (
    <div
      className="bsc-hover-card"
      style={{
        transform: `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`,
      }}
      role="tooltip"
    >
      <div className="bsc-hover-head">
        <div>
          <span className={isTip ? "bsc-hover-height is-tip" : "bsc-hover-height"}>
            Block {formatHeight(block.height)}
          </span>
          <span className="bsc-hover-pool">{block.extras.poolName}</span>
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
          <dd>{formatBytesMb(block.size)}</dd>
        </div>
        <div>
          <dt>Total Fees</dt>
          <dd>{formatBtcFromSats(block.extras.totalFees)}</dd>
        </div>
        <div>
          <dt>Median Fee</dt>
          <dd>{formatSatVb(block.extras.medianFee)}</dd>
        </div>
      </dl>

      <div className="bsc-hover-foot">Click tower to pin in inspector</div>
    </div>
  );
}
