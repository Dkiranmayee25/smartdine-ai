import crypto from 'node:crypto';
import {
  GroupPlan,
  PlanMember,
  LiveShareMode,
  TravelMode,
  MemberLiveStatus,
  StartWhenMovingConfig,
  ConsentRecord,
  PlanLivePosition,
  PlanLiveSettings,
  GroupReadiness,
  DestinationVenue,
  LiveGroupMapSnapshot,
  RestaurantOwnerLiveSummary
} from '../../types/index.js';
import { db } from '../db.js';
import { realtimeService } from './realtimeService.js';
import { notify } from './notificationDeliveryService.js';
import { calculateHaversineDistanceKm } from './placesService.js';

interface PingRecord {
  senderId: string;
  recipientId: string;
  timestamp: number;
}

interface NotificationThrottleRecord {
  key: string;
  timestamp: number;
}

export class LiveGroupMapService {
  // In-memory position store: planId -> memberId -> PlanLivePosition
  private positions: Map<string, Map<string, PlanLivePosition>> = new Map();

  // In-memory consent records: planId -> memberId -> ConsentRecord
  private consents: Map<string, Map<string, ConsentRecord>> = new Map();

  // Rate limiting for position updates: `${planId}:${memberId}` -> lastUpdateTimestamp
  private lastPositionUpdates: Map<string, number> = new Map();

  // Pings tracking: planId -> PingRecord[]
  private pings: Map<string, PingRecord[]> = new Map();

  // Notification throttle: `${planId}:${eventType}:${targetId}` -> timestamp
  private notificationThrottles: Map<string, number> = new Map();

  // ETA cache: `${planId}:${memberId}` -> { etaMinutes: number; lat: number; lng: number; calculatedAt: number }
  private etaCache: Map<string, { etaMinutes: number; lat?: number; lng?: number; calculatedAt: number }> = new Map();

  // Settings cache: planId -> PlanLiveSettings
  private settingsMap: Map<string, PlanLiveSettings> = new Map();

  // Safety net interval
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.startSafetyNetCleanup();
  }

  // -------------------------------------------------------------
  // 1. ELIGIBILITY & WINDOW MANAGEMENT
  // -------------------------------------------------------------

  public isPlanEligible(plan: GroupPlan): { eligible: boolean; reason?: string } {
    if (!plan) {
      return { eligible: false, reason: 'Plan does not exist.' };
    }
    if (plan.status !== 'decided' && plan.status !== 'booked') {
      return { eligible: false, reason: 'Live group map is available only after a plan is decided or booked.' };
    }
    if (!plan.dateTime) {
      return { eligible: false, reason: 'Plan does not have a scheduled date and time.' };
    }
    const destination = this.getDestinationVenue(plan);
    if (!destination) {
      return { eligible: false, reason: 'Plan does not have a finalized destination restaurant.' };
    }
    return { eligible: true };
  }

  public getDestinationVenue(plan: GroupPlan): DestinationVenue | null {
    const decidedOption =
      plan.options.find((o) => o.optionId === plan.decidedOptionId) ||
      plan.options.find((o) => !o.removedAt) ||
      plan.options[0];

    if (!decidedOption) return null;
    const r = db.getRestaurantById(decidedOption.restaurantId) || decidedOption.restaurant;
    if (!r) return null;

    return {
      restaurantId: r.id,
      name: r.name,
      lat: r.latitude,
      lng: r.longitude,
      address: r.address || `${r.neighborhood}, ${r.city}`,
      cuisine: r.cuisines?.[0]
    };
  }

  public getLiveSettings(plan: GroupPlan): PlanLiveSettings {
    const defaultSettings: PlanLiveSettings = {
      windowMinutes: 120,
      liveMapEnabled: true,
      autoStopOnArrival: true,
      gracePeriodMinutes: 15
    };
    const cached = this.settingsMap.get(plan.id);
    return { ...defaultSettings, ...(plan.liveSettings || {}), ...(cached || {}) };
  }

  public getWindowStatus(plan: GroupPlan): {
    status: 'before_window' | 'active' | 'closed';
    message?: string;
    opensAt: string;
    windowEndsAt: string;
    windowMinutes: number;
    reservationTime: string;
  } {
    const settings = this.getLiveSettings(plan);
    const windowMinutes = Math.min(180, Math.max(30, settings.windowMinutes || 120));
    const reservationTime = new Date(plan.dateTime).toISOString();
    const resTimestamp = new Date(plan.dateTime).getTime();

    const opensAtDate = new Date(resTimestamp - windowMinutes * 60000);
    const opensAt = opensAtDate.toISOString();

    // Closes 60 minutes after reservation time, or when ended by owner / cancelled
    const closesAtDate = new Date(resTimestamp + 60 * 60000);
    const windowEndsAt = closesAtDate.toISOString();

    const now = Date.now();

    if (plan.status === 'cancelled') {
      return {
        status: 'closed',
        message: 'This plan has been cancelled.',
        opensAt,
        windowEndsAt,
        windowMinutes,
        reservationTime
      };
    }

    if (plan.status !== 'decided' && plan.status !== 'booked') {
      return {
        status: 'closed',
        message: 'Live map is available only after a plan decision is finalized or booked.',
        opensAt,
        windowEndsAt,
        windowMinutes,
        reservationTime
      };
    }

    if (!settings.liveMapEnabled) {
      return {
        status: 'closed',
        message: 'Live group map is currently disabled for this plan.',
        opensAt,
        windowEndsAt,
        windowMinutes,
        reservationTime
      };
    }

    if (settings.endedAt) {
      return {
        status: 'closed',
        message: "This plan's live map has ended.",
        opensAt,
        windowEndsAt,
        windowMinutes,
        reservationTime
      };
    }

    // Check if everyone has arrived (if there are going members)
    const goingMembers = plan.members.filter((m) => m.rsvpStatus !== 'cant_make_it');
    const planPositions = this.positions.get(plan.id);
    if (goingMembers.length > 0 && planPositions) {
      const arrivedCount = Array.from(planPositions.values()).filter((p) => p.status === 'arrived').length;
      if (arrivedCount >= goingMembers.length) {
        return {
          status: 'closed',
          message: "All members have arrived at the venue! Live map has closed.",
          opensAt,
          windowEndsAt,
          windowMinutes,
          reservationTime
        };
      }
    }

    if (now < opensAtDate.getTime()) {
      const timeStr = opensAtDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      return {
        status: 'before_window',
        message: `Live map opens at ${timeStr}.`,
        opensAt,
        windowEndsAt,
        windowMinutes,
        reservationTime
      };
    }

    if (now > closesAtDate.getTime()) {
      return {
        status: 'closed',
        message: "This plan's live map has ended.",
        opensAt,
        windowEndsAt,
        windowMinutes,
        reservationTime
      };
    }

    return {
      status: 'active',
      opensAt,
      windowEndsAt,
      windowMinutes,
      reservationTime
    };
  }

  // -------------------------------------------------------------
  // 2. CONSENT & PRIVACY MANAGEMENT
  // -------------------------------------------------------------

  public recordConsent(params: {
    plan: GroupPlan;
    memberId: string;
    userId?: string;
    mode: LiveShareMode;
    travelMode?: TravelMode;
    startWhenMoving?: StartWhenMovingConfig;
  }): ConsentRecord {
    const { plan, memberId, userId, mode, travelMode = 'driving', startWhenMoving } = params;

    let planConsents = this.consents.get(plan.id);
    if (!planConsents) {
      planConsents = new Map();
      this.consents.set(plan.id, planConsents);
    }

    const consent: ConsentRecord = {
      userId,
      memberId,
      planId: plan.id,
      mode,
      travelMode,
      startWhenMoving,
      grantedAt: new Date().toISOString()
    };

    planConsents.set(memberId, consent);

    // If mode is 'off', wipe position immediately
    if (mode === 'off') {
      this.clearMemberPosition(plan.id, memberId);
    }

    // Audit log (strictly without coordinates)
    db.logAudit({
      actorId: userId || memberId,
      actorEmail: userId ? (db.getUserById(userId)?.email || 'guest') : 'guest',
      action: 'LIVE_MAP_CONSENT_GRANTED',
      entityType: 'group_plan_live_consent',
      entityId: plan.id,
      after: { mode, travelMode, hasStartWhenMoving: Boolean(startWhenMoving?.enabled) },
      result: 'success'
    });

    return consent;
  }

  public revokeConsent(planId: string, memberId: string, userId?: string): void {
    const planConsents = this.consents.get(planId);
    if (planConsents && planConsents.has(memberId)) {
      const existing = planConsents.get(memberId)!;
      existing.revokedAt = new Date().toISOString();
      existing.mode = 'off';
    }

    // Immediately wipe stored position from memory & broadcast member stopped
    this.clearMemberPosition(planId, memberId);

    // Audit log
    db.logAudit({
      actorId: userId || memberId,
      actorEmail: userId ? (db.getUserById(userId)?.email || 'guest') : 'guest',
      action: 'LIVE_MAP_CONSENT_REVOKED',
      entityType: 'group_plan_live_consent',
      entityId: planId,
      result: 'success'
    });
  }

  public getConsent(planId: string, memberId: string): ConsentRecord | null {
    return this.consents.get(planId)?.get(memberId) || null;
  }

  // -------------------------------------------------------------
  // 3. POSITION STORAGE, SANITIZATION & BROADCAST
  // -------------------------------------------------------------

  public updatePosition(params: {
    plan: GroupPlan;
    member: PlanMember;
    lat: number;
    lng: number;
    accuracy: number;
    heading?: number;
    speed?: number;
  }): PlanLivePosition {
    const { plan, member, accuracy, heading, speed } = params;
    let { lat, lng } = params;

    // Check window
    const windowInfo = this.getWindowStatus(plan);
    if (windowInfo.status !== 'active') {
      throw new Error(`LIVE_MAP_OUTSIDE_WINDOW: ${windowInfo.message || 'Live map is not active.'}`);
    }

    // Check member RSVP
    if (member.rsvpStatus === 'cant_make_it') {
      throw new Error('LIVE_MAP_MEMBER_EXCLUDED: Members marked as "can\'t make it" cannot share location.');
    }

    // Validate inputs
    if (typeof lat !== 'number' || typeof lng !== 'number' || isNaN(lat) || isNaN(lng)) {
      throw new Error('INVALID_COORDINATES: Latitude and longitude must be valid numbers.');
    }
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      throw new Error('COORDINATES_OUT_OF_RANGE: Coordinates out of valid latitude/longitude bounds.');
    }
    if (typeof accuracy !== 'number' || accuracy < 0) {
      throw new Error('INVALID_ACCURACY: Accuracy must be a positive number.');
    }

    // Accuracy filter: ignore updates with accuracy worse than 500m
    if (accuracy > 500) {
      throw new Error('ACCURACY_TOO_LOW: Location update ignored because GPS accuracy is worse than 500 meters.');
    }

    // Get member's consent mode
    const consent = this.getConsent(plan.id, member.memberId);
    if (!consent || consent.mode === 'off' || consent.revokedAt) {
      throw new Error('CONSENT_REQUIRED: Live sharing is turned off. Explicit consent is required to share location.');
    }

    // Rate limiting: 1 update per 5 s per member
    const rateLimitKey = `${plan.id}:${member.memberId}`;
    const now = Date.now();
    const lastUpdate = this.lastPositionUpdates.get(rateLimitKey);
    if (lastUpdate && now - lastUpdate < 4800) {
      throw new Error('RATE_LIMIT_EXCEEDED: Position updates are limited to once every 5 seconds.');
    }
    this.lastPositionUpdates.set(rateLimitKey, now);

    // Previous position check for spoofed speed (> 300 km/h)
    let planPosMap = this.positions.get(plan.id);
    if (!planPosMap) {
      planPosMap = new Map();
      this.positions.set(plan.id, planPosMap);
    }
    const prevPos = planPosMap.get(member.memberId);
    if (prevPos && prevPos.lat !== undefined && prevPos.lng !== undefined) {
      const prevTime = new Date(prevPos.updatedAt).getTime();
      const elapsedHours = (now - prevTime) / 3600000;
      if (elapsedHours > 0) {
        const jumpDistKm = calculateHaversineDistanceKm(prevPos.lat, prevPos.lng, lat, lng);
        const speedKmH = jumpDistKm / elapsedHours;
        if (speedKmH > 300) {
          throw new Error('SPOOFED_JUMP_REJECTED: Impossible speed detected (> 300 km/h). Update rejected for group safety.');
        }
      }
    }

    // Destination venue calculation
    const destination = this.getDestinationVenue(plan);
    let distanceToVenueKm: number | undefined;
    if (destination) {
      distanceToVenueKm = calculateHaversineDistanceKm(lat, lng, destination.lat, destination.lng);
    }

    // Check Start When Moving
    if (consent.startWhenMoving?.enabled && !consent.startWhenMoving.hasStarted) {
      let started = false;
      if (consent.startWhenMoving.trigger === 'movement') {
        const oLat = consent.startWhenMoving.originLat ?? lat;
        const oLng = consent.startWhenMoving.originLng ?? lng;
        const distFromOriginKm = calculateHaversineDistanceKm(oLat, oLng, lat, lng);
        const thresholdKm = (consent.startWhenMoving.thresholdMeters || 300) / 1000;
        if (distFromOriginKm >= thresholdKm) {
          started = true;
          consent.startWhenMoving.hasStarted = true;
        }
      } else if (consent.startWhenMoving.trigger === 'distance_from_venue') {
        const thresholdKm = consent.startWhenMoving.thresholdDistanceKm || 2;
        if (distanceToVenueKm !== undefined && distanceToVenueKm <= thresholdKm) {
          started = true;
          consent.startWhenMoving.hasStarted = true;
        }
      }

      if (!started) {
        // While not started moving, do not store or broadcast position
        return {
          planId: plan.id,
          memberId: member.memberId,
          memberName: member.guestName,
          userId: member.userId,
          updatedAt: new Date().toISOString(),
          mode: consent.mode,
          travelMode: consent.travelMode || 'driving',
          status: 'not_started',
          statusNote: 'Sharing will begin when movement is detected'
        };
      }
    }

    // Compute ETA
    const travelMode = consent.travelMode || 'driving';
    const etaMinutes = distanceToVenueKm !== undefined ? this.calculateEtaMinutes(distanceToVenueKm, travelMode, plan.id, member.memberId, lat, lng) : undefined;

    // Check arrival (within 100 meters, taking accuracy into account)
    let status: MemberLiveStatus = prevPos?.status || 'on_the_way';
    let arrivedAt: string | undefined = prevPos?.arrivedAt;
    const settings = this.getLiveSettings(plan);

    if (distanceToVenueKm !== undefined && distanceToVenueKm <= 0.100) {
      status = 'arrived';
      arrivedAt = arrivedAt || new Date().toISOString();

      // Notify arrival
      this.sendNotificationThrottled(plan, 'member_arrived', member.memberId, {
        title: `${member.guestName} has arrived!`,
        body: `${member.guestName} reached ${destination?.name || 'the venue'}.`
      });

      this.broadcastToPlan(plan.id, 'plan.member_arrived', {
        planId: plan.id,
        memberId: member.memberId,
        memberName: member.guestName,
        arrivedAt
      });

      // Auto-stop sharing on arrival if configured
      if (settings.autoStopOnArrival) {
        this.clearMemberPosition(plan.id, member.memberId);
        this.broadcastToPlan(plan.id, 'plan.member_stopped', {
          planId: plan.id,
          memberId: member.memberId,
          memberName: member.guestName,
          reason: 'arrived'
        });

        return {
          planId: plan.id,
          memberId: member.memberId,
          memberName: member.guestName,
          userId: member.userId,
          updatedAt: new Date().toISOString(),
          mode: consent.mode,
          travelMode,
          status: 'arrived',
          arrivedAt
        };
      }
    } else if (status !== 'arrived') {
      // Check lateness (> 10 min past reservation time)
      const resTimestamp = new Date(plan.dateTime).getTime();
      const expectedArrival = now + (etaMinutes || 0) * 60000;
      if (expectedArrival > resTimestamp + 10 * 60000) {
        status = 'running_late';
        this.sendNotificationThrottled(plan, 'member_running_late', member.memberId, {
          title: `${member.guestName} is running late`,
          body: `ETA is ${etaMinutes} min, past reservation time.`
        });
      } else {
        status = 'on_the_way';
      }
    }

    // Apply Mode Sanitization on Server BEFORE Storing or Broadcasting
    let storedLat: number | undefined = lat;
    let storedLng: number | undefined = lng;
    let storedAccuracy: number | undefined = accuracy;
    let storedHeading: number | undefined = heading;
    let storedSpeed: number | undefined = speed;
    let approximateRadiusMeters: number | undefined = undefined;

    if (consent.mode === 'eta_only') {
      // Drop all coordinates completely!
      storedLat = undefined;
      storedLng = undefined;
      storedAccuracy = undefined;
      storedHeading = undefined;
      storedSpeed = undefined;
    } else if (consent.mode === 'approximate') {
      // Round to ~500m grid cell
      const stepLat = 500 / 111000;
      const stepLng = 500 / (111000 * Math.cos((lat * Math.PI) / 180) || 111000);
      storedLat = Number((Math.round(lat / stepLat) * stepLat).toFixed(4));
      storedLng = Number((Math.round(lng / stepLng) * stepLng).toFixed(4));
      storedAccuracy = 500;
      storedHeading = undefined;
      approximateRadiusMeters = 500;
    }

    const positionRecord: PlanLivePosition = {
      planId: plan.id,
      memberId: member.memberId,
      memberName: member.guestName,
      userId: member.userId,
      lat: storedLat,
      lng: storedLng,
      accuracy: storedAccuracy,
      heading: storedHeading,
      speed: storedSpeed,
      updatedAt: new Date().toISOString(),
      mode: consent.mode,
      travelMode,
      status,
      etaMinutes,
      isApproximateEta: true,
      distanceKm: distanceToVenueKm !== undefined ? Number(distanceToVenueKm.toFixed(2)) : undefined,
      approximateRadiusMeters,
      arrivedAt
    };

    planPosMap.set(member.memberId, positionRecord);

    // Broadcast position update over SSE (sanitized according to mode)
    this.broadcastToPlan(plan.id, 'plan.live_position', {
      planId: plan.id,
      memberId: member.memberId,
      memberName: member.guestName,
      lat: storedLat,
      lng: storedLng,
      heading: storedHeading,
      speed: storedSpeed,
      status,
      etaMinutes,
      travelMode,
      mode: consent.mode,
      approximateRadiusMeters,
      updatedAt: positionRecord.updatedAt
    });

    // Check group readiness and late alert for owner
    this.checkGroupReadinessAndOwnerAlert(plan);

    return positionRecord;
  }

  // -------------------------------------------------------------
  // 4. STATUS & PINGS
  // -------------------------------------------------------------

  public updateStatus(params: {
    plan: GroupPlan;
    member: PlanMember;
    status: MemberLiveStatus;
    note?: string;
  }): PlanLivePosition {
    const { plan, member, status, note } = params;

    const sanitizedNote = note ? note.trim().substring(0, 150) : undefined;

    if (status === 'cant_make_it') {
      member.rsvpStatus = 'cant_make_it';
      this.clearMemberPosition(plan.id, member.memberId);
      this.broadcastToPlan(plan.id, 'plan.live_status', {
        planId: plan.id,
        memberId: member.memberId,
        memberName: member.guestName,
        status: 'cant_make_it',
        note: sanitizedNote
      });
      return {
        planId: plan.id,
        memberId: member.memberId,
        memberName: member.guestName,
        userId: member.userId,
        updatedAt: new Date().toISOString(),
        mode: 'off',
        travelMode: 'driving',
        status: 'cant_make_it',
        statusNote: sanitizedNote
      };
    }

    member.rsvpStatus = 'going';

    let planPosMap = this.positions.get(plan.id);
    if (!planPosMap) {
      planPosMap = new Map();
      this.positions.set(plan.id, planPosMap);
    }

    const consent = this.getConsent(plan.id, member.memberId);
    let pos = planPosMap.get(member.memberId);
    if (!pos) {
      pos = {
        planId: plan.id,
        memberId: member.memberId,
        memberName: member.guestName,
        userId: member.userId,
        updatedAt: new Date().toISOString(),
        mode: consent?.mode || 'off',
        travelMode: consent?.travelMode || 'driving',
        status,
        statusNote: sanitizedNote
      };
      planPosMap.set(member.memberId, pos);
    } else {
      pos.status = status;
      pos.statusNote = sanitizedNote;
      pos.updatedAt = new Date().toISOString();
      if (status === 'arrived' && !pos.arrivedAt) {
        pos.arrivedAt = new Date().toISOString();
      }
    }

    this.broadcastToPlan(plan.id, 'plan.live_status', {
      planId: plan.id,
      memberId: member.memberId,
      memberName: member.guestName,
      status,
      note: sanitizedNote,
      updatedAt: pos.updatedAt
    });

    return pos;
  }

  public sendPing(params: {
    plan: GroupPlan;
    sender: PlanMember;
    recipientMemberId: string;
  }): { success: boolean; message: string } {
    const { plan, sender, recipientMemberId } = params;

    const recipient = plan.members.find((m) => m.memberId === recipientMemberId);
    if (!recipient) {
      throw new Error('RECIPIENT_NOT_FOUND: Recipient member not found in this plan.');
    }

    // Ping rate limits:
    // 1) max 1 ping per 5 min per sender per recipient
    // 2) max 3 pings per recipient per window
    let planPings = this.pings.get(plan.id);
    if (!planPings) {
      planPings = [];
      this.pings.set(plan.id, planPings);
    }

    const now = Date.now();
    const recentSenderPing = planPings.find(
      (p) => p.senderId === sender.memberId && p.recipientId === recipientMemberId && now - p.timestamp < 5 * 60000
    );
    if (recentSenderPing) {
      throw new Error('PING_RATE_LIMIT: You can nudge this member once every 5 minutes.');
    }

    const recipientWindowPings = planPings.filter((p) => p.recipientId === recipientMemberId);
    if (recipientWindowPings.length >= 3) {
      throw new Error('MAX_PINGS_REACHED: This member has already received the maximum 3 nudges for this plan.');
    }

    planPings.push({
      senderId: sender.memberId,
      recipientId: recipientMemberId,
      timestamp: now
    });

    // Deliver notification to recipient if registered
    if (recipient.userId) {
      notify(recipient.userId, {
        type: 'live_group_map',
        title: `${sender.guestName} pinged you!`,
        body: `Are you on the way to ${plan.title}? Let the group know your ETA.`,
        data: { planId: plan.id, type: 'live_map_ping', fromMemberId: sender.memberId }
      }).catch(() => {});
    }

    // Broadcast SSE ping event
    this.broadcastToPlan(plan.id, 'plan.ping', {
      planId: plan.id,
      fromMemberId: sender.memberId,
      fromName: sender.guestName,
      toMemberId: recipientMemberId
    });

    return { success: true, message: `Nudge sent to ${recipient.guestName}.` };
  }

  // -------------------------------------------------------------
  // 5. SNAPSHOT & READINESS
  // -------------------------------------------------------------

  public getSnapshot(params: {
    plan: GroupPlan;
    memberId?: string;
    userId?: string;
  }): LiveGroupMapSnapshot {
    const { plan, memberId, userId } = params;

    const windowInfo = this.getWindowStatus(plan);
    const destination = this.getDestinationVenue(plan) || undefined;
    const settings = this.getLiveSettings(plan);

    if (windowInfo.status !== 'active') {
      return {
        planId: plan.id,
        planTitle: plan.title,
        status: windowInfo.status,
        message: windowInfo.message,
        opensAt: windowInfo.opensAt,
        windowMinutes: windowInfo.windowMinutes,
        reservationTime: windowInfo.reservationTime,
        windowEndsAt: windowInfo.windowEndsAt,
        destination,
        settings,
        members: []
      };
    }

    const now = Date.now();
    const planPosMap = this.positions.get(plan.id) || new Map();
    const goingMembers = plan.members.filter((m) => m.rsvpStatus !== 'cant_make_it');

    const positions: PlanLivePosition[] = [];
    for (const member of goingMembers) {
      const pos = planPosMap.get(member.memberId);
      const consent = this.getConsent(plan.id, member.memberId);

      if (pos && consent && consent.mode !== 'off' && !consent.revokedAt) {
        const lastUpdated = new Date(pos.updatedAt).getTime();
        const minsAgo = Math.floor((now - lastUpdated) / 60000);
        const isStale = minsAgo >= 2;
        const isInactive = minsAgo >= 10;

        positions.push({
          ...pos,
          isStale,
          isInactive,
          lastSeenMinutesAgo: minsAgo
        });
      } else {
        // Not sharing or no position yet
        positions.push({
          planId: plan.id,
          memberId: member.memberId,
          memberName: member.guestName,
          userId: member.userId,
          updatedAt: member.joinedAt,
          mode: consent?.mode || 'off',
          travelMode: consent?.travelMode || 'driving',
          status: 'not_started'
        });
      }
    }

    // Sort by ETA (arrived first, then lowest ETA, then not started)
    positions.sort((a, b) => {
      if (a.status === 'arrived' && b.status !== 'arrived') return -1;
      if (b.status === 'arrived' && a.status !== 'arrived') return 1;
      const etaA = a.etaMinutes ?? 999;
      const etaB = b.etaMinutes ?? 999;
      return etaA - etaB;
    });

    const readiness = this.computeGroupReadiness(plan, positions);
    const myConsent = memberId ? this.getConsent(plan.id, memberId) || undefined : undefined;
    const myPosition = memberId ? positions.find((p) => p.memberId === memberId) : undefined;

    return {
      planId: plan.id,
      planTitle: plan.title,
      status: 'active',
      opensAt: windowInfo.opensAt,
      windowMinutes: windowInfo.windowMinutes,
      reservationTime: windowInfo.reservationTime,
      windowEndsAt: windowInfo.windowEndsAt,
      destination,
      settings,
      groupReadiness: readiness,
      members: positions,
      myPosition,
      myConsent
    };
  }

  public computeGroupReadiness(plan: GroupPlan, positions: PlanLivePosition[]): GroupReadiness {
    const totalGoingCount = plan.members.filter((m) => m.rsvpStatus !== 'cant_make_it').length;
    const arrivedCount = positions.filter((p) => p.status === 'arrived').length;
    const onTheWayCount = positions.filter((p) => p.status === 'on_the_way').length;
    const runningLateCount = positions.filter((p) => p.status === 'running_late').length;
    const notStartedCount = positions.filter((p) => p.status === 'not_started').length;

    let latestEtaMinutes: number | undefined;
    const activeEtas = positions
      .filter((p) => (p.status === 'on_the_way' || p.status === 'running_late') && typeof p.etaMinutes === 'number')
      .map((p) => p.etaMinutes!);

    if (activeEtas.length > 0) {
      latestEtaMinutes = Math.max(...activeEtas);
    }

    let groupEtaTime: string | undefined;
    if (latestEtaMinutes !== undefined) {
      const etaDate = new Date(Date.now() + latestEtaMinutes * 60000);
      groupEtaTime = etaDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    const resTimestamp = new Date(plan.dateTime).getTime();
    const settings = this.getLiveSettings(plan);
    const gracePeriodMs = (settings.gracePeriodMinutes || 15) * 60000;
    const isGroupRunningLate =
      latestEtaMinutes !== undefined && Date.now() + latestEtaMinutes * 60000 > resTimestamp + gracePeriodMs;

    return {
      totalGoingCount,
      arrivedCount,
      onTheWayCount,
      notStartedCount,
      runningLateCount,
      latestEtaMinutes,
      groupEtaTime,
      isGroupRunningLate,
      restaurantLateAlertPrompted: Boolean(settings.restaurantLateAlertPrompted)
    };
  }

  // -------------------------------------------------------------
  // 6. RESTAURANT OWNER SUMMARY (COUNTS ONLY, PRIVACY PRESERVED)
  // -------------------------------------------------------------

  public getRestaurantOwnerSummary(plan: GroupPlan, restaurantId: string): RestaurantOwnerLiveSummary {
    const destination = this.getDestinationVenue(plan);
    if (!destination || destination.restaurantId !== restaurantId) {
      throw new Error('FORBIDDEN: You do not have permission to view summary for this venue.');
    }

    const snapshot = this.getSnapshot({ plan });
    const readiness = snapshot.groupReadiness || {
      totalGoingCount: plan.members.length,
      arrivedCount: 0,
      onTheWayCount: 0,
      runningLateCount: 0,
      notStartedCount: 0,
      isGroupRunningLate: false
    };

    return {
      restaurantId,
      planId: plan.id,
      planTitle: plan.title,
      reservationTime: plan.dateTime,
      partySize: plan.partySizeEstimate || readiness.totalGoingCount,
      arrivedCount: readiness.arrivedCount,
      onTheWayCount: readiness.onTheWayCount + readiness.runningLateCount,
      latestEtaMinutes: readiness.latestEtaMinutes,
      expectedArrivalTime: readiness.groupEtaTime,
      isLate: readiness.isGroupRunningLate
    };
  }

  // -------------------------------------------------------------
  // 7. OWNER ACTIONS & LIFECYCLE
  // -------------------------------------------------------------

  public updateSettings(plan: GroupPlan, requesterUserId: string, newSettings: Partial<PlanLiveSettings>): PlanLiveSettings {
    if (plan.ownerId !== requesterUserId) {
      throw new Error('FORBIDDEN: Only the plan organizer can update live map settings.');
    }

    const current = this.getLiveSettings(plan);
    const windowMinutes = newSettings.windowMinutes !== undefined
      ? Math.min(180, Math.max(30, Number(newSettings.windowMinutes)))
      : current.windowMinutes;

    plan.liveSettings = {
      ...current,
      ...newSettings,
      windowMinutes
    };
    this.settingsMap.set(plan.id, plan.liveSettings);

    db.logAudit({
      actorId: requesterUserId,
      actorEmail: db.getUserById(requesterUserId)?.email || 'owner',
      action: 'LIVE_MAP_SETTINGS_UPDATED',
      entityType: 'group_plan_live_settings',
      entityId: plan.id,
      after: plan.liveSettings as unknown as Record<string, unknown>,
      result: 'success'
    });

    return plan.liveSettings;
  }

  public endLiveMap(plan: GroupPlan, requesterUserId: string): void {
    if (plan.ownerId !== requesterUserId) {
      throw new Error('FORBIDDEN: Only the plan organizer can end the live map session.');
    }

    const settings = this.getLiveSettings(plan);
    settings.endedAt = new Date().toISOString();
    settings.endedBy = requesterUserId;
    plan.liveSettings = settings;
    this.settingsMap.set(plan.id, settings);

    // Immediately clear all positions
    this.clearPlanPositions(plan.id);

    // Broadcast live ended event
    this.broadcastToPlan(plan.id, 'plan.live_ended', {
      planId: plan.id,
      reason: 'ended_by_organizer',
      endedAt: settings.endedAt
    });

    db.logAudit({
      actorId: requesterUserId,
      actorEmail: db.getUserById(requesterUserId)?.email || 'owner',
      action: 'LIVE_MAP_ENDED_BY_OWNER',
      entityType: 'group_plan_live',
      entityId: plan.id,
      result: 'success'
    });
  }

  public clearMemberPosition(planId: string, memberId: string): void {
    const planPosMap = this.positions.get(planId);
    if (planPosMap) {
      planPosMap.delete(memberId);
      if (planPosMap.size === 0) {
        this.positions.delete(planId);
      }
    }
    this.lastPositionUpdates.delete(`${planId}:${memberId}`);
    this.etaCache.delete(`${planId}:${memberId}`);
  }

  public clearPlanPositions(planId: string): void {
    this.positions.delete(planId);
    // Remove lastPositionUpdates & etaCache for this plan
    for (const key of Array.from(this.lastPositionUpdates.keys())) {
      if (key.startsWith(`${planId}:`)) {
        this.lastPositionUpdates.delete(key);
      }
    }
    for (const key of Array.from(this.etaCache.keys())) {
      if (key.startsWith(`${planId}:`)) {
        this.etaCache.delete(key);
      }
    }
  }

  public stopAllSharingForUser(userId: string): { stoppedCount: number } {
    let stoppedCount = 0;
    for (const [planId, consentsMap] of this.consents.entries()) {
      for (const [memberId, consent] of consentsMap.entries()) {
        if (consent.userId === userId && consent.mode !== 'off' && !consent.revokedAt) {
          consent.mode = 'off';
          consent.revokedAt = new Date().toISOString();
          this.clearMemberPosition(planId, memberId);
          stoppedCount++;
        }
      }
    }
    return { stoppedCount };
  }

  public getActiveSharingSessionsForUser(userId: string): Array<{ planId: string; memberId: string; mode: LiveShareMode; grantedAt: string }> {
    const sessions: Array<{ planId: string; memberId: string; mode: LiveShareMode; grantedAt: string }> = [];
    for (const [planId, consentsMap] of this.consents.entries()) {
      for (const [memberId, consent] of consentsMap.entries()) {
        if (consent.userId === userId && consent.mode !== 'off' && !consent.revokedAt) {
          sessions.push({
            planId,
            memberId,
            mode: consent.mode,
            grantedAt: consent.grantedAt
          });
        }
      }
    }
    return sessions;
  }

  public getAdminAggregateStats(): {
    totalSessions: number;
    activeSessions: number;
    shareModeDistribution: Record<LiveShareMode, number>;
    arrivalRatePercent: number;
    totalPingsSent: number;
  } {
    let totalPositions = 0;
    let arrivedCount = 0;
    let activeSessions = 0;
    const modeCounts: Record<LiveShareMode, number> = {
      live: 0,
      approximate: 0,
      eta_only: 0,
      off: 0
    };

    for (const planPosMap of this.positions.values()) {
      for (const pos of planPosMap.values()) {
        totalPositions++;
        if (pos.status === 'arrived') arrivedCount++;
        if (pos.mode in modeCounts) modeCounts[pos.mode]++;
      }
    }

    for (const consentsMap of this.consents.values()) {
      for (const c of consentsMap.values()) {
        if (c.mode !== 'off' && !c.revokedAt) {
          activeSessions++;
        }
      }
    }

    let totalPings = 0;
    for (const pList of this.pings.values()) {
      totalPings += pList.length;
    }

    return {
      totalSessions: totalPositions,
      activeSessions,
      shareModeDistribution: modeCounts,
      arrivalRatePercent: totalPositions > 0 ? Math.round((arrivedCount / totalPositions) * 100) : 0,
      totalPingsSent: totalPings
    };
  }

  // -------------------------------------------------------------
  // 8. HELPERS & SAFETY NET
  // -------------------------------------------------------------

  private calculateEtaMinutes(
    distanceKm: number,
    travelMode: TravelMode,
    planId: string,
    memberId: string,
    lat?: number,
    lng?: number
  ): number {
    const cacheKey = `${planId}:${memberId}`;
    const cached = this.etaCache.get(cacheKey);
    const now = Date.now();

    // Recompute if 60s elapsed or meaningful movement (> 50m change)
    if (cached && now - cached.calculatedAt < 60000 && lat !== undefined && lng !== undefined && cached.lat !== undefined && cached.lng !== undefined) {
      const movedKm = calculateHaversineDistanceKm(cached.lat, cached.lng, lat, lng);
      if (movedKm < 0.05) {
        return cached.etaMinutes;
      }
    }

    // Speeds in km/h: walking: 5, bicycling: 15, transit: 25, driving: 35
    const speeds: Record<TravelMode, number> = {
      walking: 5,
      bicycling: 15,
      transit: 25,
      driving: 35
    };
    const speed = speeds[travelMode] || 35;
    const etaMinutes = Math.max(1, Math.ceil((distanceKm / speed) * 60));

    this.etaCache.set(cacheKey, {
      etaMinutes,
      lat,
      lng,
      calculatedAt: now
    });

    return etaMinutes;
  }

  private checkGroupReadinessAndOwnerAlert(plan: GroupPlan): void {
    const snapshot = this.getSnapshot({ plan });
    const readiness = snapshot.groupReadiness;
    if (!readiness) return;

    const settings = this.getLiveSettings(plan);

    // If all arrived, celebrate and close
    if (readiness.arrivedCount >= readiness.totalGoingCount && readiness.totalGoingCount > 0) {
      this.sendNotificationThrottled(plan, 'all_arrived', plan.id, {
        title: `Everyone has arrived! 🎉`,
        body: `All ${readiness.totalGoingCount} diners reached ${snapshot.destination?.name || 'the venue'}. Enjoy your meal!`
      });
    }

    // If group running late beyond grace period, alert owner once
    if (readiness.isGroupRunningLate && !settings.restaurantLateAlertPrompted) {
      settings.restaurantLateAlertPrompted = true;
      plan.liveSettings = settings;

      if (plan.ownerId) {
        notify(plan.ownerId, {
          type: 'live_group_map',
          title: `${readiness.runningLateCount} of ${readiness.totalGoingCount} are running late`,
          body: `Group ETA is ${readiness.groupEtaTime || 'late'}. Let the restaurant know or adjust your reservation?`,
          data: {
            planId: plan.id,
            action: 'prompt_restaurant_late_alert',
            gracePeriodMinutes: settings.gracePeriodMinutes || 15
          }
        }).catch(() => {});
      }
    }
  }

  private sendNotificationThrottled(
    plan: GroupPlan,
    eventType: string,
    targetId: string,
    payload: { title: string; body: string }
  ): void {
    const key = `${plan.id}:${eventType}:${targetId}`;
    const now = Date.now();
    const last = this.notificationThrottles.get(key);

    // Max 1 notification per event type per 5 min
    if (last && now - last < 5 * 60000) {
      return;
    }
    this.notificationThrottles.set(key, now);

    // Notify all going members
    for (const member of plan.members) {
      if (member.userId && member.rsvpStatus !== 'cant_make_it') {
        notify(member.userId, {
          type: 'live_group_map',
          title: payload.title,
          body: payload.body,
          data: { planId: plan.id, eventType, targetId }
        }).catch(() => {});
      }
    }
  }

  private broadcastToPlan(planId: string, eventType: string, payload: any): void {
    // Send to plan via realtimeService
    (realtimeService as any).sendToPlan?.(planId, eventType, payload);

    // Also fallback to iterating through members with userId
    const plan = (db as any).data?.groupPlans?.find?.((p: any) => p.id === planId);
    if (plan && Array.isArray(plan.members)) {
      for (const m of plan.members) {
        if (m.userId) {
          realtimeService.sendToUser(m.userId, eventType as any, payload);
        }
      }
    }
  }

  private startSafetyNetCleanup(): void {
    if (this.cleanupInterval) return;
    this.cleanupInterval = setInterval(() => {
      this.safetyNetSweep();
    }, 15 * 60000); // Check every 15 min
    this.cleanupInterval.unref?.();
  }

  public safetyNetSweep(): void {
    const now = Date.now();
    const cutoff24h = now - 24 * 3600000;

    for (const [planId, planPosMap] of this.positions.entries()) {
      for (const [memberId, pos] of planPosMap.entries()) {
        const updatedTime = new Date(pos.updatedAt).getTime();
        if (updatedTime < cutoff24h) {
          planPosMap.delete(memberId);
        }
      }
      if (planPosMap.size === 0) {
        this.positions.delete(planId);
      }
    }
  }

  public destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.positions.clear();
    this.consents.clear();
    this.lastPositionUpdates.clear();
    this.pings.clear();
    this.notificationThrottles.clear();
    this.etaCache.clear();
  }
}

export const liveGroupMapService = new LiveGroupMapService();
