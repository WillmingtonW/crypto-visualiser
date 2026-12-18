import type { ScreenPoint } from "../city/types";
import type { NightDistrictBuilding } from "../midnight/types";
import { formatCount, formatHeight, formatTimeAgo } from "../utils/format";

interface MidnightHoverCardProps {
  building: NightDistrictBuilding;
  /** True when rain is cleared (pinned uncover or hover preview). */
  rainCleared: boolean;
  /** True when the plot is pinned uncovered. */
  uncovered: boolean;
  anchor: ScreenPoint;
  stageWidth: number;
  stageHeight: number;
}

const CARD_WIDTH = 252;
const CARD_HEIGHT = 168;
const MARGIN = 14;

export function MidnightHoverCard({
  building,
  rainCleared,
  uncovered,
  anchor,
  stageWidth,
  stageHeight,
}: MidnightHoverCardProps) {
  let left = anchor.x + 32;
  if (left + CARD_WIDTH + MARGIN > stageWidth) left = anchor.x - CARD_WIDTH - 32;
  left = Math.max(MARGIN, Math.min(stageWidth - CARD_WIDTH - MARGIN, left));
  const top = Math.max(
    MARGIN,
    Math.min(stageHeight - CARD_HEIGHT - 56, anchor.y - CARD_HEIGHT * 0.45),
  );

  const dustPct = Math.round(building.block.dustLevel * 100);
  const disclosure =
    building.block.disclosure === "public" ? "Public (unshielded)" : "Shielded";

  return (
    <div
      className="bsc-hover-card is-midnight"
      style={{ transform: `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)` }}
      role="tooltip"
      data-building-id={building.id}
      data-uncovered={uncovered ? "true" : "false"}
    >
      <div className="bsc-hover-head">
        <div>
          <span className="bsc-hover-height is-midnight-tip">
            Block {formatHeight(building.block.height)}
          </span>
          <span className="bsc-hover-pool">{building.block.label}</span>
        </div>
        <span className="bsc-hover-age">{formatTimeAgo(building.block.timestamp)}</span>
      </div>

      <dl className="bsc-hover-grid">
        <div>
          <dt>NIGHT activity</dt>
          <dd>{formatCount(building.block.nightActivity)}</dd>
        </div>
        <div>
          <dt>DUST status</dt>
          <dd>{dustPct}%</dd>
        </div>
        <div>
          <dt>Disclosure</dt>
          <dd>{disclosure}</dd>
        </div>
        <div>
          <dt>Zone</dt>
          <dd>
            {uncovered ? "Uncovered" : rainCleared ? "Hover preview" : "Under rain"}
          </dd>
        </div>
      </dl>

      <div className="bsc-hover-foot">
        {building.isPlaza || building.holdsLogo
          ? uncovered
            ? "Night mark revealed on plaza"
            : "Click plaza to uncover Night mark"
          : "Click building to uncover / re-cover"}
      </div>
    </div>
  );
}
