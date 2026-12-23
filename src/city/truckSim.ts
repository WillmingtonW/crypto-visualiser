import { pickTruckFeeClass } from "./mapping";
import { ROAD_WORLD } from "./projection";
import type { MempoolVisualProfile, TruckFeeClass } from "./types";

export interface CargoTruck {
  id: number;
  lane: 0 | 1;
  /** World X coordinate along the settlement approach road. */
  x: number;
  /** Current velocity in world units / second. */
  speed: number;
  /** Base cruising velocity. */
  maxSpeed: number;
  /** Visual length of the truck in world units. */
  length: number;
  feeClass: TruckFeeClass;
  /** True when the truck is decelerated/queued behind the Settlement Gate. */
  queued: boolean;
  /** True once cleared through the gate and dissolving into confirmed settlement. */
  clearing: boolean;
  /** Opacity [0..1] for smooth spawn-in and gate-inclusion fade-out. */
  alpha: number;
  /** True for the single user-watched transaction truck (Bright Copper, priority lane). */
  watched?: boolean;
  /** True for the donation truck that glows Bitcoin orange and drives through the city. */
  donation?: boolean;
}

const WATCHED_CRUISE_SPEED = 0.62;
const WATCHED_TRUCK_LENGTH = 0.46;
/** Hold clear of the gate pylons so the priority truck stays fully visible. */
const WATCHED_HOLD_OFFSET = 1.05;

/** World-space lateral offset of a truck from the road centre line. */
export function truckLaneOffset(truck: Pick<CargoTruck, "lane" | "watched" | "donation">): number {
  return truck.watched || truck.donation ? 0 : ROAD_WORLD.laneOffsets[truck.lane];
}

export class TruckTrafficSim {
  trucks: CargoTruck[] = [];
  gateFlash = 0;
  private nextId = 1;
  private ambientReleaseTimer = 0;
  private lastPulseSeq = 0;
  private watchedTruck: CargoTruck | null = null;
  private watchedId: string | null = null;
  private watchedReleaseRequested = false;
  private donationTruck: CargoTruck | null = null;

  constructor() {
    this.seedInitialFleet(12, {
      pressureLevel: "moderate",
      pressureRatio: 0.4,
      targetTruckCount: 12,
      queueRatio: 0.42,
      classWeights: { express: 0.28, standard: 0.44, economy: 0.28 },
      label: "Steady Flow",
    });
  }

  private createTruck(
    lane: 0 | 1,
    x: number,
    profile: MempoolVisualProfile,
  ): CargoTruck {
    const id = this.nextId++;
    const unit = ((id * 2654435761) >>> 0) / 0xffffffff;
    // Express trucks preferentially occupy lane 0 (closest to the city district / fast lane).
    let feeClass = pickTruckFeeClass(unit, profile.classWeights);
    if (lane === 0 && unit < 0.55) feeClass = "express";
    if (lane === 1 && feeClass === "express" && unit > 0.35) feeClass = "standard";

    const length = feeClass === "express" ? 0.34 : feeClass === "standard" ? 0.4 : 0.44;
    const maxSpeed = feeClass === "express" ? 0.46 : feeClass === "standard" ? 0.38 : 0.33;

    return {
      id,
      lane,
      x,
      speed: maxSpeed * 0.55,
      maxSpeed,
      length,
      feeClass,
      queued: false,
      clearing: false,
      alpha: x <= ROAD_WORLD.startX + 0.15 ? 0 : 1,
    };
  }

  /** Ambient fleet plus the optional watched truck, for rendering and hit-testing. */
  get renderTrucks(): CargoTruck[] {
    const extra: CargoTruck[] = [];
    if (this.watchedTruck) extra.push(this.watchedTruck);
    if (this.donationTruck) extra.push(this.donationTruck);
    return extra.length ? [...this.trucks, ...extra] : this.trucks;
  }

  get watchedTruckState(): CargoTruck | null {
    return this.watchedTruck;
  }

  /** Spawn a Bitcoin-orange donation truck that drives through the settlement gate. */
  startDonation(): void {
    this.donationTruck = {
      id: -2,
      lane: 0,
      x: ROAD_WORLD.startX + 0.05,
      speed: WATCHED_CRUISE_SPEED * 0.7,
      maxSpeed: WATCHED_CRUISE_SPEED,
      length: WATCHED_TRUCK_LENGTH,
      feeClass: "express",
      queued: false,
      clearing: true,
      alpha: 0,
      donation: true,
    };
  }

  /**
   * Sync the watched truck with the current watch session. A pending transaction drives up to
   * the gate and holds on the priority centre line; a confirmed one is released through the gate.
   */
  setWatched(txid: string | null, status: "pending" | "confirmed" = "pending"): void {
    if (txid === null) {
      this.watchedId = null;
      this.watchedReleaseRequested = false;
      if (this.watchedTruck) {
        this.watchedTruck.clearing = true;
        this.watchedTruck.queued = false;
      }
      return;
    }

    if (txid !== this.watchedId) {
      this.watchedId = txid;
      this.watchedReleaseRequested = false;
      this.watchedTruck = {
        id: -1,
        lane: 0,
        x: ROAD_WORLD.startX + 0.05,
        speed: WATCHED_CRUISE_SPEED * 0.6,
        maxSpeed: WATCHED_CRUISE_SPEED,
        length: WATCHED_TRUCK_LENGTH,
        feeClass: "express",
        queued: false,
        clearing: false,
        alpha: 0,
        watched: true,
      };
    }

    if (status === "confirmed") this.watchedReleaseRequested = true;
  }

  private stepDonationTruck(dt: number): void {
    const truck = this.donationTruck;
    if (!truck) return;
    const targetSpeed = truck.maxSpeed * 1.05;
    truck.speed += (targetSpeed - truck.speed) * Math.min(1, dt * 3);
    truck.x += truck.speed * dt;
    truck.alpha =
      truck.x < ROAD_WORLD.startX + 0.65
        ? Math.max(0, Math.min(1, (truck.x - ROAD_WORLD.startX) / 0.65))
        : Math.min(1, truck.alpha + dt * 2.5);
    if (truck.x > ROAD_WORLD.gateX + 0.08) {
      const fadeDist = Math.max(0.01, ROAD_WORLD.endX - (ROAD_WORLD.gateX + 0.08));
      truck.alpha = Math.max(0, 1 - ((truck.x - (ROAD_WORLD.gateX + 0.08)) / fadeDist) * 1.25);
    }
    if (truck.x >= ROAD_WORLD.endX || truck.alpha <= 0.02) this.donationTruck = null;
  }

  private stepWatchedTruck(dt: number): void {
    const truck = this.watchedTruck;
    if (!truck) return;

    if (truck.clearing) {
      const targetSpeed = truck.maxSpeed * 1.1;
      truck.speed += (targetSpeed - truck.speed) * Math.min(1, dt * 3);
      truck.x += truck.speed * dt;
      if (truck.x > ROAD_WORLD.gateX + 0.08) {
        const fadeDist = Math.max(0.01, ROAD_WORLD.endX - (ROAD_WORLD.gateX + 0.08));
        truck.alpha = Math.max(0, 1 - ((truck.x - (ROAD_WORLD.gateX + 0.08)) / fadeDist) * 1.25);
      }
      if (truck.x >= ROAD_WORLD.endX || truck.alpha <= 0.02) this.watchedTruck = null;
      return;
    }

    const stopX = ROAD_WORLD.gateX - WATCHED_HOLD_OFFSET - truck.length * 0.5;
    const gap = stopX - truck.x;
    if (gap <= 0.02) {
      truck.x = stopX;
      truck.speed = Math.max(0, truck.speed - dt * 1.6);
      truck.queued = true;
      if (this.watchedReleaseRequested) {
        truck.clearing = true;
        truck.queued = false;
        this.gateFlash = Math.max(this.gateFlash, 0.7);
      }
    } else {
      const desired = gap < 0.6 ? truck.maxSpeed * Math.max(0.2, gap / 0.6) : truck.maxSpeed;
      truck.speed += (desired - truck.speed) * Math.min(1, dt * 2.6);
      truck.x = Math.min(stopX, truck.x + truck.speed * dt);
      truck.queued = false;
    }
    truck.alpha =
      truck.x < ROAD_WORLD.startX + 0.65
        ? Math.max(0, Math.min(1, (truck.x - ROAD_WORLD.startX) / 0.65))
        : Math.min(1, truck.alpha + dt * 2.5);
  }

  private seedInitialFleet(count: number, profile: MempoolVisualProfile): void {
    this.trucks = [];
    const usableSpan = ROAD_WORLD.gateX - 0.35 - ROAD_WORLD.startX;
    for (let i = 0; i < count; i++) {
      const lane: 0 | 1 = i % 2 === 0 ? 0 : 1;
      const laneIndex = Math.floor(i / 2);
      const laneCount = Math.ceil(count / 2);
      const frac = laneCount > 1 ? laneIndex / laneCount : 0.5;
      // Bias slightly toward the gate so a realistic queue is visible immediately.
      const x = ROAD_WORLD.gateX - 0.45 - Math.pow(frac, 0.92) * usableSpan * 0.92;
      this.trucks.push(this.createTruck(lane, x, profile));
    }
  }

  /**
   * Release front queued trucks through the Settlement Gate when a new block confirms.
   */
  triggerSettlementClearance(count = 4): void {
    this.gateFlash = 1;
    for (const lane of [0, 1] as const) {
      const laneTrucks = this.trucks
        .filter((t) => t.lane === lane && !t.clearing)
        .sort((a, b) => b.x - a.x);
      const toRelease = Math.ceil(count / 2);
      for (let i = 0; i < Math.min(toRelease, laneTrucks.length); i++) {
        laneTrucks[i].clearing = true;
        laneTrucks[i].queued = false;
      }
    }
  }

  step(
    dtSec: number,
    profile: MempoolVisualProfile,
    settlementPulseSeq: number,
  ): void {
    const dt = Math.min(0.05, Math.max(0.001, dtSec));
    this.stepWatchedTruck(dt);
    this.stepDonationTruck(dt);

    if (settlementPulseSeq > this.lastPulseSeq) {
      this.lastPulseSeq = settlementPulseSeq;
      this.triggerSettlementClearance(6);
    }

    this.gateFlash = Math.max(0, this.gateFlash - dt * 1.15);

    // Gentle ambient release: a single front truck clears every ~5.5–9s depending on pressure
    // so the highway feels alive even between ~10 minute Bitcoin blocks.
    this.ambientReleaseTimer += dt;
    const releaseInterval = 5.2 + profile.pressureRatio * 4.2;
    if (this.ambientReleaseTimer >= releaseInterval) {
      this.ambientReleaseTimer = 0;
      const frontCandidate = this.trucks
        .filter((t) => !t.clearing && t.x > ROAD_WORLD.gateX - 1.2)
        .sort((a, b) => b.x - a.x)[0];
      if (frontCandidate) {
        frontCandidate.clearing = true;
        frontCandidate.queued = false;
        this.gateFlash = Math.max(this.gateFlash, 0.55);
      }
    }

    // Stop-line before the gate: under heavier mempool pressure, the queue stays tighter at the gate.
    const gateStopX = ROAD_WORLD.gateX - 0.34;
    const minSpacingBase = 0.24 - profile.pressureRatio * 0.06;

    // Update each lane independently from front-most to rear-most for clean car-following.
    for (const lane of [0, 1] as const) {
      const laneTrucks = this.trucks
        .filter((t) => t.lane === lane)
        .sort((a, b) => b.x - a.x);

      let leaderTailX: number | null = null;

      for (const truck of laneTrucks) {
        if (truck.clearing) {
          // Accelerate calmly through the Settlement Gate and fade out on inclusion.
          const targetSpeed = truck.maxSpeed * 1.25;
          truck.speed += (targetSpeed - truck.speed) * Math.min(1, dt * 3.5);
          truck.x += truck.speed * dt;
          if (truck.x > ROAD_WORLD.gateX + 0.08) {
            const fadeDist = Math.max(0.01, ROAD_WORLD.endX - (ROAD_WORLD.gateX + 0.08));
            const progress = (truck.x - (ROAD_WORLD.gateX + 0.08)) / fadeDist;
            truck.alpha = Math.max(0, 1 - progress * 1.25);
          }
          continue;
        }

        const obstacleX =
          leaderTailX !== null ? Math.min(gateStopX, leaderTailX - minSpacingBase) : gateStopX;
        const gap = obstacleX - (truck.x + truck.length * 0.5);

        if (gap <= 0.04) {
          // Gently decelerate to a hold in the settlement queue.
          truck.speed = Math.max(0, truck.speed - dt * 1.4);
          truck.queued = truck.speed < 0.06;
        } else {
          const desiredSpeed =
            gap < 0.7 ? truck.maxSpeed * Math.max(0.14, gap / 0.7) : truck.maxSpeed;
          truck.speed += (desiredSpeed - truck.speed) * Math.min(1, dt * 2.6);
          truck.queued = truck.speed < 0.08 && truck.x > ROAD_WORLD.gateX - 2.6;
        }

        truck.x += truck.speed * dt;
        // Clamp so trucks never overlap the leader or pass the stop line without clearance.
        const maxCenterX = obstacleX - truck.length * 0.5;
        if (truck.x > maxCenterX) {
          truck.x = maxCenterX;
          truck.speed = 0;
          truck.queued = true;
        }

        // Smooth fade-in as trucks enter from the left approach edge.
        if (truck.x < ROAD_WORLD.startX + 0.65) {
          truck.alpha = Math.max(
            0,
            Math.min(1, (truck.x - ROAD_WORLD.startX) / 0.65),
          );
        } else {
          truck.alpha = Math.min(1, truck.alpha + dt * 2.5);
        }

        leaderTailX = truck.x - truck.length * 0.5;
      }
    }

    // Remove trucks that have completely entered the city through the gate.
    this.trucks = this.trucks.filter(
      (t) => !(t.clearing && (t.x >= ROAD_WORLD.endX || t.alpha <= 0.02)),
    );

    // Spawn new incoming mempool trucks up to `profile.targetTruckCount` when entry is clear.
    const activeNonClearing = this.trucks.filter((t) => !t.clearing).length;
    if (activeNonClearing < profile.targetTruckCount) {
      for (const lane of [0, 1] as const) {
        if (this.trucks.filter((t) => !t.clearing).length >= profile.targetTruckCount) break;
        const laneTrucks = this.trucks.filter((t) => t.lane === lane && !t.clearing);
        const rearMost = laneTrucks.reduce<CargoTruck | null>(
          (acc, t) => (!acc || t.x < acc.x ? t : acc),
          null,
        );
        const spawnX = ROAD_WORLD.startX + 0.05;
        if (!rearMost || rearMost.x - rearMost.length * 0.5 > spawnX + 0.55) {
          this.trucks.push(this.createTruck(lane, spawnX, profile));
        }
      }
    }
  }
}
