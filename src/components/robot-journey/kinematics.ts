import { type PathwayGeometry, type PathwayPoint, samplePathway } from './pathway';

export type RobotBehaviorState =
  | 'walking'
  | 'carrying'
  | 'preparing_handoff'
  | 'giving'
  | 'receiving';

export interface Vec2 {
  x: number;
  y: number;
}

export interface ArmPose {
  shoulder: Vec2;
  elbow: Vec2;
  hand: Vec2;
  shoulderZ: number;
  elbowZ: number;
  handZ: number;
  clawOpen: number; // 0 = closed grip, 1 = open reach
}

export interface LegPose {
  hip: Vec2;
  knee: Vec2;
  ankle: Vec2;
  footLift: number;
  footTilt: number;
  isFront: boolean;
}

export interface RobotPose {
  id: number;
  state: RobotBehaviorState;
  pathPoint: PathwayPoint;
  scale: number;
  worldX: number;
  worldY: number;
  walkPhase: number;
  bodyBobY: number;
  bodyTilt: number;
  legYaw: number;
  torsoYaw: number;
  headYaw: number;
  headTilt: number;
  headBobY: number;
  antennaTilt: number;
  antennaGlow: number;
  eyeLookX: number;
  eyeLookY: number;
  blinkAmount: number; // 0 = open, 1 = closed
  gaugeNeedle: number;
  leftLeg: LegPose;
  rightLeg: LegPose;
  leftArm: ArmPose;
  rightArm: ArmPose;
  carryHandWorld: Vec2;
  holdingSproutId: number | null;
  hoverInterest: number;
}

export interface SproutPose {
  id: number;
  worldX: number;
  worldY: number;
  scale: number;
  tilt: number;
  leafSway: number;
  leafBounce: number;
  depthY: number;
  inTransfer: boolean;
  transferProgress: number;
  variant: {
    leafRatio: number;
    hasThirdBud: boolean;
    stemCurve: number;
  };
}

export interface HandoffRipple {
  x: number;
  y: number;
  age: number; // 0..1
  scale: number;
}

export interface EcosystemFrame {
  robots: RobotPose[];
  sprouts: SproutPose[];
  ripples: HandoffRipple[];
}

export const ROBOT_COUNT = 11;
export const SPROUT_COUNT = 8;

const LOOP_PERIOD = 54; // seconds per full circuit
const WAVE_PERIOD = 15; // seconds per relay wave period
const WAVE_AMPLITUDE = 0.0265;
const THETA_HANDOFF = (Math.PI * SPROUT_COUNT) / ROBOT_COUNT; // ~2.2848 rad
const HANDOFF_HALF_WIDTH = 0.42; // rad -> ~2.0s active handoff window
const PREPARE_WIDTH = 0.28; // rad -> ~0.67s approach / anticipation

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function wrapAnglePi(rad: number): number {
  const twoPi = Math.PI * 2;
  let r = ((rad % twoPi) + twoPi) % twoPi;
  if (r > Math.PI) r -= twoPi;
  return r;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function projectYaw3D(pt: Vec3, yawAngleRad: number): Vec3 {
  const s = Math.sin(yawAngleRad);
  const c = Math.cos(yawAngleRad);
  return {
    x: pt.z * s + pt.x * c,
    y: pt.y,
    z: pt.z * c - pt.x * s
  };
}

function computeLegPose(
  hipX: number,
  hipY: number,
  phase: number,
  strideHalf: number,
  liftHeight: number,
  yaw: number,
  isFront: boolean
): LegPose {
  const p = ((phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  let footOffsetX = 0;
  let footLift = 0;
  let footTilt = 0;

  if (p < Math.PI) {
    const s = p / Math.PI;
    footOffsetX = lerp(strideHalf, -strideHalf, s);
    footLift = 0;
    footTilt = lerp(0.06, -0.1, s);
  } else {
    const s = (p - Math.PI) / Math.PI;
    const eased = s * s * (3 - 2 * s);
    footOffsetX = lerp(-strideHalf, strideHalf, eased);
    footLift = Math.sin(s * Math.PI) * liftHeight;
    footTilt = Math.sin(s * Math.PI) * 0.24;
  }

  const dirSign = Math.abs(yaw) < 0.08 ? 0 : Math.sign(yaw);
  const strideProject = Math.abs(yaw) * 0.88 + 0.14;
  const ankleX = hipX + footOffsetX * strideProject * (dirSign || 1);
  const ankleY = -3.2 - footLift;

  const midX = (hipX + ankleX) * 0.5 + (dirSign || 0.2) * (1.8 + footLift * 0.32);
  const midY = (hipY + ankleY) * 0.5 - footLift * 0.18;

  return {
    hip: { x: hipX, y: hipY },
    knee: { x: midX, y: midY },
    ankle: { x: ankleX, y: ankleY },
    footLift,
    footTilt: footTilt * (dirSign || 1),
    isFront
  };
}

export interface EcosystemController {
  step(
    animTime: number,
    geometry: PathwayGeometry,
    pointerWorld: { x: number; y: number; active: boolean }
  ): EcosystemFrame;
}

export function createEcosystemController(): EcosystemController {
  const walkPhases = new Float64Array(ROBOT_COUNT);
  for (let i = 0; i < ROBOT_COUNT; i++) {
    walkPhases[i] = i * 1.47;
  }
  let lastTime: number | null = null;

  return {
    step(animTime, geometry, pointerWorld) {
      const dt = lastTime === null ? 0 : clamp(animTime - lastTime, 0, 0.1);
      lastTime = animTime;

      const rawRobots: Array<{
        id: number;
        u: number;
        duDt: number;
        theta: number;
        pathPoint: PathwayPoint;
        scale: number;
      }> = [];

      for (let i = 0; i < ROBOT_COUNT; i++) {
        const thetaRaw = 2 * Math.PI * (animTime / WAVE_PERIOD - (SPROUT_COUNT * i) / ROBOT_COUNT);
        const theta = wrapAnglePi(thetaRaw);
        const u = animTime / LOOP_PERIOD + i / ROBOT_COUNT + WAVE_AMPLITUDE * Math.sin(thetaRaw);
        const duDt =
          1 / LOOP_PERIOD + ((2 * Math.PI * WAVE_AMPLITUDE) / WAVE_PERIOD) * Math.cos(thetaRaw);

        const pathPoint = samplePathway(geometry, u);
        const scale = geometry.baseScale * pathPoint.depthScale;

        const speedPx = duDt * geometry.totalLength;
        const strideLengthPx = Math.max(12, 23 * scale);
        walkPhases[i] += (speedPx / strideLengthPx) * Math.PI * dt;

        rawRobots.push({
          id: i,
          u,
          duDt,
          theta,
          pathPoint,
          scale
        });
      }

      const sproutStates: Array<{
        id: number;
        giverIdx: number;
        receiverIdx: number;
        inTransfer: boolean;
        xferU: number;
        holderIdx: number;
      }> = [];

      const activeGiveMap = new Map<number, { sproutId: number; partnerIdx: number; xferU: number }>();
      const activeRecvMap = new Map<number, { sproutId: number; partnerIdx: number; xferU: number }>();
      const holderToSprout = new Map<number, number>();

      for (let s = 0; s < SPROUT_COUNT; s++) {
        const stepProg = (ROBOT_COUNT / SPROUT_COUNT) * (animTime / WAVE_PERIOD + s) + 0.5;
        const nearestBoundary = Math.round(stepProg);
        const distToBoundary = stepProg - nearestBoundary;

        const giverIdx = ((nearestBoundary - 1) % ROBOT_COUNT + ROBOT_COUNT) % ROBOT_COUNT;
        const receiverIdx = ((nearestBoundary % ROBOT_COUNT) + ROBOT_COUNT) % ROBOT_COUNT;

        const stepWindowHalf = (HANDOFF_HALF_WIDTH / (2 * Math.PI)) * (ROBOT_COUNT / SPROUT_COUNT);
        const inTransfer = Math.abs(distToBoundary) <= stepWindowHalf;
        const xferU = inTransfer
          ? clamp((distToBoundary + stepWindowHalf) / (2 * stepWindowHalf), 0, 1)
          : 0;

        const currentIdx = ((Math.floor(stepProg) % ROBOT_COUNT) + ROBOT_COUNT) % ROBOT_COUNT;

        sproutStates.push({
          id: s,
          giverIdx,
          receiverIdx,
          inTransfer,
          xferU,
          holderIdx: currentIdx
        });

        if (inTransfer) {
          activeGiveMap.set(giverIdx, { sproutId: s, partnerIdx: receiverIdx, xferU });
          activeRecvMap.set(receiverIdx, { sproutId: s, partnerIdx: giverIdx, xferU });
        } else {
          holderToSprout.set(currentIdx, s);
        }
      }

      const robotPoses: RobotPose[] = [];
      const ripples: HandoffRipple[] = [];

      for (let i = 0; i < ROBOT_COUNT; i++) {
        const r = rawRobots[i];
        const nextR = rawRobots[(i + 1) % ROBOT_COUNT];
        const prevR = rawRobots[(i - 1 + ROBOT_COUNT) % ROBOT_COUNT];

        const giveInfo = activeGiveMap.get(i);
        const recvInfo = activeRecvMap.get(i);

        let state: RobotBehaviorState = 'walking';
        let holdingSproutId: number | null = holderToSprout.get(i) ?? null;

        if (giveInfo) {
          state = 'giving';
          if (giveInfo.xferU < 0.5) holdingSproutId = giveInfo.sproutId;
        } else if (recvInfo) {
          state = 'receiving';
          if (recvInfo.xferU >= 0.5) holdingSproutId = recvInfo.sproutId;
        } else {
          const distToGive = THETA_HANDOFF - r.theta;
          const distToRecv = -THETA_HANDOFF - r.theta;
          if (distToGive > HANDOFF_HALF_WIDTH && distToGive < HANDOFF_HALF_WIDTH + PREPARE_WIDTH) {
            state = 'preparing_handoff';
          } else if (
            distToRecv > HANDOFF_HALF_WIDTH &&
            distToRecv < HANDOFF_HALF_WIDTH + PREPARE_WIDTH
          ) {
            state = 'preparing_handoff';
          } else if (holdingSproutId !== null) {
            state = 'carrying';
          } else {
            state = 'walking';
          }
        }

        const baseYaw = Math.tanh(r.pathPoint.tx * 1.75);
        const legYaw = baseYaw;

        let torsoYaw = baseYaw;
        let headYaw = baseYaw;
        let reachExtend = 0;
        let reachTargetLift = 0;
        let clawOpen = 0.16;
        let catchDip = 0;
        let antennaGlow = 0;
        let eyeLookTargetX = r.pathPoint.tx * 0.6;
        let eyeLookTargetY = r.pathPoint.ty * 0.25;

        if (giveInfo) {
          const partner = rawRobots[giveInfo.partnerIdx];
          const dx = partner.pathPoint.x - r.pathPoint.x;
          const dy = partner.pathPoint.y - r.pathPoint.y;
          const dist = Math.max(1, Math.hypot(dx, dy));
          const partnerDirX = dx / dist;
          const partnerYaw = clamp(partnerDirX * 1.15, -0.96, 0.96);

          const engage =
            giveInfo.xferU < 0.72
              ? lerp(0.35, 1, smoothstep(0, 0.24, giveInfo.xferU))
              : 1 - smoothstep(0.72, 1, giveInfo.xferU);
          torsoYaw = lerp(baseYaw, partnerYaw, engage);
          headYaw = lerp(baseYaw, partnerYaw, clamp(engage * 1.15, 0, 1));
          reachExtend = engage;
          reachTargetLift = (-dy / dist) * 4.5 * engage;
          clawOpen = giveInfo.xferU < 0.22 ? 0.1 : 0.1 + smoothstep(0.22, 0.45, giveInfo.xferU) * 0.65;
          antennaGlow = Math.sin(giveInfo.xferU * Math.PI);
          eyeLookTargetX = lerp(r.pathPoint.tx * 0.6, partnerDirX * 0.95, engage);
          eyeLookTargetY = lerp(r.pathPoint.ty * 0.25, (dy / dist) * 0.35, engage);
        } else if (recvInfo) {
          const partner = rawRobots[recvInfo.partnerIdx];
          const dx = partner.pathPoint.x - r.pathPoint.x;
          const dy = partner.pathPoint.y - r.pathPoint.y;
          const dist = Math.max(1, Math.hypot(dx, dy));
          const partnerDirX = dx / dist;
          const partnerYaw = clamp(partnerDirX * 1.15, -0.96, 0.96);

          const engage =
            recvInfo.xferU < 0.76
              ? lerp(0.35, 1, smoothstep(0, 0.22, recvInfo.xferU))
              : 1 - smoothstep(0.76, 1, recvInfo.xferU);
          torsoYaw = lerp(baseYaw, partnerYaw, engage);
          headYaw = lerp(baseYaw, partnerYaw, clamp(engage * 1.2, 0, 1));
          reachExtend = engage;
          reachTargetLift = (-dy / dist) * 4.5 * engage;
          clawOpen =
            recvInfo.xferU < 0.7
              ? lerp(0.2, 0.85, engage)
              : lerp(0.85, 0.16, smoothstep(0.7, 0.88, recvInfo.xferU));
          if (recvInfo.xferU >= 0.72 && recvInfo.xferU <= 0.98) {
            catchDip = Math.sin(((recvInfo.xferU - 0.72) / 0.26) * Math.PI) * 3.4;
          }
          antennaGlow = Math.sin(recvInfo.xferU * Math.PI);
          eyeLookTargetX = lerp(r.pathPoint.tx * 0.6, partnerDirX * 0.95, engage);
          eyeLookTargetY = lerp(r.pathPoint.ty * 0.25, (dy / dist) * 0.35, engage);
        } else if (state === 'preparing_handoff') {
          const approachingGive =
            THETA_HANDOFF - r.theta > 0 && THETA_HANDOFF - r.theta < HANDOFF_HALF_WIDTH + PREPARE_WIDTH;
          if (approachingGive) {
            const p = smoothstep(
              HANDOFF_HALF_WIDTH + PREPARE_WIDTH,
              HANDOFF_HALF_WIDTH,
              THETA_HANDOFF - r.theta
            );
            const dx = nextR.pathPoint.x - r.pathPoint.x;
            const dy = nextR.pathPoint.y - r.pathPoint.y;
            const dist = Math.max(1, Math.hypot(dx, dy));
            const partnerDirX = dx / dist;
            const partnerYaw = clamp(partnerDirX * 1.15, -0.96, 0.96);
            const engage = p * 0.35;
            torsoYaw = lerp(baseYaw, partnerYaw, engage);
            headYaw = lerp(baseYaw, partnerYaw, clamp(engage * 1.15, 0, 1));
            reachExtend = engage;
            reachTargetLift = (-dy / dist) * 4.5 * engage;
            clawOpen = 0.1;
            eyeLookTargetX = lerp(r.pathPoint.tx * 0.6, partnerDirX * 0.95, engage);
            eyeLookTargetY = lerp(r.pathPoint.ty * 0.25, (dy / dist) * 0.35, engage);
          } else {
            const distToRecv = -THETA_HANDOFF - r.theta;
            const p = smoothstep(
              HANDOFF_HALF_WIDTH + PREPARE_WIDTH,
              HANDOFF_HALF_WIDTH,
              distToRecv
            );
            const dx = prevR.pathPoint.x - r.pathPoint.x;
            const dy = prevR.pathPoint.y - r.pathPoint.y;
            const dist = Math.max(1, Math.hypot(dx, dy));
            const partnerDirX = dx / dist;
            const partnerYaw = clamp(partnerDirX * 1.15, -0.96, 0.96);
            const engage = p * 0.35;
            torsoYaw = lerp(baseYaw, partnerYaw, engage);
            headYaw = lerp(baseYaw, partnerYaw, clamp(engage * 1.2, 0, 1));
            reachExtend = engage;
            reachTargetLift = (-dy / dist) * 4.5 * engage;
            clawOpen = lerp(0.2, 0.85, engage);
            eyeLookTargetX = lerp(r.pathPoint.tx * 0.6, partnerDirX * 0.95, engage);
            eyeLookTargetY = lerp(r.pathPoint.ty * 0.25, (dy / dist) * 0.35, engage);
          }
        }

        const distCursor = Math.hypot(
          pointerWorld.x - r.pathPoint.x,
          pointerWorld.y - (r.pathPoint.y - 36 * r.scale)
        );
        const hoverInterest = pointerWorld.active
          ? smoothstep(145 * r.scale, 32 * r.scale, distCursor)
          : 0;

        if (hoverInterest > 0.05 && !giveInfo && !recvInfo) {
          const lookDx = clamp((pointerWorld.x - r.pathPoint.x) / (90 * r.scale), -1, 1);
          const lookDy = clamp(
            (pointerWorld.y - (r.pathPoint.y - 48 * r.scale)) / (90 * r.scale),
            -0.6,
            0.6
          );
          headYaw = lerp(headYaw, clamp(lookDx * 0.9, -0.95, 0.95), hoverInterest * 0.48);
          eyeLookTargetX = lerp(eyeLookTargetX, lookDx, hoverInterest * 0.7);
          eyeLookTargetY = lerp(eyeLookTargetY, lookDy, hoverInterest * 0.7);
        }

        const wp = walkPhases[i];
        const bodyBobY = -Math.abs(Math.sin(wp)) * 2.1 + catchDip * 0.3;
        const headBobY = -Math.abs(Math.sin(wp - 0.35)) * 1.4 + catchDip * 0.2;
        const leanForward = (state === 'carrying' ? 0.035 : 0.015) * Math.sign(baseYaw || 1);
        const giveLean = giveInfo
          ? Math.sin(giveInfo.xferU * Math.PI) * 0.065 * Math.sign(torsoYaw || 1)
          : 0;
        const bodyTilt = leanForward + giveLean + Math.sin(wp) * 0.022;
        const headTilt =
          Math.sin(wp * 0.5 + i) * 0.045 +
          hoverInterest * 0.08 * Math.sign(eyeLookTargetX || 1) +
          (recvInfo
            ? Math.sin(recvInfo.xferU * Math.PI) * -0.06 * Math.sign(torsoYaw || 1)
            : 0);
        const antennaTilt =
          -Math.sin(wp - 0.55) * 0.09 -
          r.duDt * 2.5 * Math.sign(baseYaw || 1) +
          hoverInterest * 0.14;

        const blinkCycle = (animTime + i * 1.73) % (4.1 + (i % 3) * 0.65);
        let blinkAmount = 0;
        if (blinkCycle < 0.15) {
          blinkAmount = Math.sin((blinkCycle / 0.15) * Math.PI);
        }

        // Legs
        const hipCenterY = -17.5 + bodyBobY;
        const hipSpan = 4.8 * (1 - Math.abs(legYaw) * 0.42);
        const leftLeg = computeLegPose(-hipSpan, hipCenterY, wp, 5.6, 3.4, legYaw, legYaw <= 0);
        const rightLeg = computeLegPose(
          hipSpan,
          hipCenterY,
          wp + Math.PI,
          5.6,
          3.4,
          legYaw,
          legYaw >= 0
        );

        // 3D-projected Arms (continuous C-infinity across torso turns, zero side-flip jumps)
        const shoulderY = -38.0 + bodyBobY;
        const yawRad = torsoYaw * 1.18;
        const isCarryingOrInteracting =
          holdingSproutId !== null ||
          Boolean(giveInfo) ||
          Boolean(recvInfo) ||
          state === 'preparing_handoff';

        const carrySwing = Math.sin(wp + Math.PI) * (isCarryingOrInteracting ? 0.6 : 4.6);
        const carryZ = isCarryingOrInteracting ? lerp(18.6, 25.2, reachExtend) : 3.0 + carrySwing;
        const carryY = isCarryingOrInteracting
          ? lerp(
              -27.8 + bodyBobY * 0.72 + Math.sin(wp * 2) * 0.65,
              -31.5 + reachTargetLift + catchDip,
              reachExtend
            )
          : shoulderY + 16.5 - Math.abs(carrySwing) * 0.22;
        const carryX3D = isCarryingOrInteracting ? lerp(3.8, 1.4, reachExtend) : 11.4;
        const carryElbow3D: Vec3 = isCarryingOrInteracting
          ? {
              x: lerp(11.4, 7.6, reachExtend),
              y: lerp(shoulderY + 9.4, shoulderY + 7.2, reachExtend),
              z: lerp(9.0, 14.2, reachExtend)
            }
          : { x: 11.8, y: shoulderY + 8.6, z: 1.5 + carrySwing * 0.45 };

        const rSh = projectYaw3D({ x: 10.6, y: shoulderY, z: 0 }, yawRad);
        const rEl = projectYaw3D(carryElbow3D, yawRad);
        const rHa = projectYaw3D({ x: carryX3D, y: carryY, z: carryZ }, yawRad);

        const rightArm: ArmPose = {
          shoulder: { x: rSh.x, y: rSh.y },
          elbow: { x: rEl.x, y: rEl.y },
          hand: { x: rHa.x, y: rHa.y },
          shoulderZ: rSh.z,
          elbowZ: rEl.z,
          handZ: rHa.z,
          clawOpen: isCarryingOrInteracting ? clawOpen : 0.22
        };

        const freeSwing = Math.sin(wp) * 4.6;
        const lSh = projectYaw3D({ x: -10.6, y: shoulderY, z: 0 }, yawRad);
        const lEl = projectYaw3D(
          { x: -11.6, y: shoulderY + 8.6, z: 1.4 + freeSwing * 0.45 },
          yawRad
        );
        const lHa = projectYaw3D(
          { x: -11.4, y: shoulderY + 16.4 - Math.abs(freeSwing) * 0.2, z: 2.8 + freeSwing },
          yawRad
        );

        const leftArm: ArmPose = {
          shoulder: { x: lSh.x, y: lSh.y },
          elbow: { x: lEl.x, y: lEl.y },
          hand: { x: lHa.x, y: lHa.y },
          shoulderZ: lSh.z,
          elbowZ: lEl.z,
          handZ: lHa.z,
          clawOpen: 0.22
        };

        const carryHandWorld = {
          x: r.pathPoint.x + rightArm.hand.x * r.scale,
          y: r.pathPoint.y + rightArm.hand.y * r.scale
        };

        robotPoses.push({
          id: i,
          state,
          pathPoint: r.pathPoint,
          scale: r.scale,
          worldX: r.pathPoint.x,
          worldY: r.pathPoint.y,
          walkPhase: wp,
          bodyBobY,
          bodyTilt,
          legYaw,
          torsoYaw,
          headYaw,
          headTilt,
          headBobY,
          antennaTilt,
          antennaGlow,
          eyeLookX: eyeLookTargetX,
          eyeLookY: eyeLookTargetY,
          blinkAmount,
          gaugeNeedle:
            Math.sin(animTime * 1.4 + i * 0.9) * 0.55 + (giveInfo || recvInfo ? 0.35 : 0),
          leftLeg,
          rightLeg,
          leftArm,
          rightArm,
          carryHandWorld,
          holdingSproutId,
          hoverInterest
        });
      }

      const sprouts: SproutPose[] = [];

      for (const s of sproutStates) {
        const variant = {
          leafRatio: 0.92 + (s.id % 3) * 0.08,
          hasThirdBud: s.id % 2 === 0,
          stemCurve: ((s.id % 3) - 1) * 0.14
        };

        if (!s.inTransfer) {
          const holder = robotPoses[s.holderIdx];
          const carryBounce = Math.sin(holder.walkPhase * 2 - 0.5) * 0.06;
          sprouts.push({
            id: s.id,
            worldX: holder.carryHandWorld.x,
            worldY: holder.carryHandWorld.y,
            scale: holder.scale,
            tilt: holder.bodyTilt * 1.1 + carryBounce,
            leafSway: Math.sin(animTime * 2.4 + s.id * 1.1) * 0.12 + holder.bodyTilt * 0.8,
            leafBounce: 0,
            depthY: holder.worldY + 4,
            inTransfer: false,
            transferProgress: 0,
            variant
          });
        } else {
          const giver = robotPoses[s.giverIdx];
          const receiver = robotPoses[s.receiverIdx];
          const u = s.xferU;

          let worldX: number;
          let worldY: number;
          let scale: number;
          let tilt: number;
          let leafSway: number;
          let leafBounce = 0;

          if (u < 0.24) {
            worldX = giver.carryHandWorld.x;
            worldY = giver.carryHandWorld.y;
            scale = giver.scale;
            tilt = giver.bodyTilt * 1.2;
            leafSway = Math.sin(animTime * 3.0 + s.id) * 0.15;
          } else if (u <= 0.74) {
            const flightT = (u - 0.24) / 0.5;
            const eased = flightT * flightT * (3 - 2 * flightT);
            const avgScale = lerp(giver.scale, receiver.scale, eased);
            const arcLift = Math.sin(flightT * Math.PI) * 15 * avgScale;

            worldX = lerp(giver.carryHandWorld.x, receiver.carryHandWorld.x, eased);
            worldY = lerp(giver.carryHandWorld.y, receiver.carryHandWorld.y, eased) - arcLift;
            scale = avgScale;

            const dir = Math.sign(receiver.carryHandWorld.x - giver.carryHandWorld.x || 1);
            tilt = Math.sin(flightT * Math.PI) * 0.14 * dir;
            leafSway = -Math.sin(flightT * Math.PI) * 0.28 * dir;
            leafBounce = Math.sin(flightT * Math.PI) * 0.14;
          } else {
            const settleT = (u - 0.74) / 0.26;
            worldX = receiver.carryHandWorld.x;
            worldY = receiver.carryHandWorld.y;
            scale = receiver.scale;
            const damp = Math.exp(-settleT * 4.5) * Math.sin(settleT * Math.PI * 2.5);
            tilt = receiver.bodyTilt + damp * 0.14;
            leafSway = Math.sin(animTime * 2.8 + s.id) * 0.1 + damp * 0.24;
            leafBounce = Math.abs(damp) * 0.18;

            if (settleT < 0.95) {
              ripples.push({
                x: (giver.worldX + receiver.worldX) * 0.5,
                y: (giver.worldY + receiver.worldY) * 0.5,
                age: settleT,
                scale: lerp(giver.scale, receiver.scale, 0.5)
              });
            }
          }

          const depthY = lerp(giver.worldY, receiver.worldY, u) + 6;
          sprouts.push({
            id: s.id,
            worldX,
            worldY,
            scale,
            tilt,
            leafSway,
            leafBounce,
            depthY,
            inTransfer: true,
            transferProgress: u,
            variant
          });
        }
      }

      return { robots: robotPoses, sprouts, ripples };
    }
  };
}
