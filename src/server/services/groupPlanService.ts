import crypto from 'node:crypto';
import {
  GroupPlan,
  PlanMember,
  PlanOption,
  PlanVote,
  PlanMessage,
  PlanConstraints,
  PlanStatus,
  VoteValue,
  PriceLevel,
  Restaurant
} from '../../types/index.js';
import { db } from '../db.js';
import { realtimeService } from './realtimeService.js';
import { notify } from './notificationDeliveryService.js';

export class GroupPlanService {
  private plans: Map<string, GroupPlan> = new Map();
  private codeToPlanId: Map<string, string> = new Map();

  constructor() {
    this.loadFromDatabase();
  }

  private loadFromDatabase(): void {
    // Load any persisted plans
    try {
      const persisted = (db as any).data?.groupPlans;
      if (Array.isArray(persisted)) {
        for (const p of persisted) {
          this.plans.set(p.id, p);
          this.codeToPlanId.set(p.shareCode, p.id);
        }
      }
    } catch {}
  }

  private saveToDatabase(): void {
    try {
      (db as any).data.groupPlans = Array.from(this.plans.values());
      (db as any).saveDatabase((db as any).data);
    } catch {}
  }

  // Generate 128-bit unguessable share code
  private generateShareCode(): string {
    return crypto.randomBytes(16).toString('hex');
  }

  public createPlan(params: {
    ownerId: string;
    ownerName: string;
    title: string;
    occasion?: string;
    dateTime: string;
    partySizeEstimate?: number;
    initialRestaurantId?: string;
    meetingPoint?: { lat: number; lng: number; label: string };
    budget?: PriceLevel;
    dietary?: string[];
  }): GroupPlan {
    const planId = `plan-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const shareCode = this.generateShareCode();
    const eventTime = new Date(params.dateTime).getTime() || Date.now() + 86400000;
    const expiresAt = new Date(eventTime + 7 * 86400000).toISOString(); // Event date + 7 days

    const ownerMember: PlanMember = {
      memberId: `mem-${params.ownerId}`,
      userId: params.ownerId,
      guestName: params.ownerName,
      dietary: params.dietary || [],
      budget: params.budget || 'moderate',
      joinedAt: new Date().toISOString()
    };

    const options: PlanOption[] = [];
    if (params.initialRestaurantId) {
      const r = db.getRestaurantById(params.initialRestaurantId);
      if (r) {
        options.push({
          optionId: `opt-${Date.now()}-0`,
          planId,
          restaurantId: r.id,
          restaurant: r,
          addedBy: params.ownerId,
          addedByName: params.ownerName,
          suggestedReason: 'Initial pick by plan organizer'
        });
      }
    }

    const plan: GroupPlan = {
      id: planId,
      ownerId: params.ownerId,
      ownerName: params.ownerName,
      title: params.title.trim() || 'Dining Out Together',
      occasion: params.occasion || 'Casual Dining',
      dateTime: params.dateTime || new Date(Date.now() + 86400000).toISOString(),
      partySizeEstimate: params.partySizeEstimate || 4,
      status: 'voting',
      shareCode,
      constraints: {
        budget: params.budget,
        dietaryNeeds: params.dietary || [],
        cuisines: [],
        meetingPoint: params.meetingPoint
      },
      members: [ownerMember],
      options,
      votes: [],
      messages: [
        {
          id: `msg-${Date.now()}-0`,
          planId,
          memberId: ownerMember.memberId,
          senderName: 'SmartDine Bot',
          text: `Welcome! Plan created by ${params.ownerName}. Vote for your favorite spot or add new options.`,
          createdAt: new Date().toISOString()
        }
      ],
      createdAt: new Date().toISOString(),
      expiresAt
    };

    this.plans.set(planId, plan);
    this.codeToPlanId.set(shareCode, planId);
    this.saveToDatabase();
    return plan;
  }

  public getPlanByCode(shareCode: string): GroupPlan | null {
    const planId = this.codeToPlanId.get(shareCode);
    if (!planId) return null;
    const plan = this.plans.get(planId);
    if (!plan) return null;

    // Check expiry
    if (new Date() > new Date(plan.expiresAt)) {
      plan.status = 'cancelled';
    }

    return this.enrichPlan(plan);
  }

  public getPlanById(planId: string): GroupPlan | null {
    const plan = this.plans.get(planId);
    if (!plan) return null;
    return this.enrichPlan(plan);
  }

  public getUserPlans(userId: string): GroupPlan[] {
    return Array.from(this.plans.values())
      .filter((p) => p.members.some((m) => m.userId === userId) || p.ownerId === userId)
      .map((p) => this.enrichPlan(p));
  }

  private enrichPlan(plan: GroupPlan): GroupPlan {
    const rawOptions = Array.isArray(plan.options) ? plan.options : [];
    const activeOptions = rawOptions
      .filter((opt) => !opt.removedAt)
      .map((opt) => ({
        ...opt,
        restaurant: db.getRestaurantById(opt.restaurantId) || opt.restaurant
      }));

    const removedOptions = rawOptions
      .filter((opt) => !!opt.removedAt)
      .map((opt) => ({
        ...opt,
        restaurant: db.getRestaurantById(opt.restaurantId) || opt.restaurant
      }));

    return {
      ...plan,
      options: activeOptions,
      removedOptions,
      hiddenOptions: plan.hiddenOptions || []
    };
  }

  public joinPlan(params: {
    shareCode: string;
    userId?: string;
    guestName?: string;
    dietary?: string[];
    budget?: PriceLevel;
  }): { plan: GroupPlan; member: PlanMember; guestToken?: string } {
    const plan = this.getPlanByCode(params.shareCode);
    if (!plan) {
      throw new Error('Plan not found or link has expired.');
    }

    // Check if user is already a member
    let member = plan.members.find((m) => params.userId && m.userId === params.userId);
    let isNew = false;

    if (!member) {
      isNew = true;
      const memberId = params.userId ? `mem-${params.userId}` : `guest-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      member = {
        memberId,
        userId: params.userId,
        guestName: params.guestName || (params.userId ? 'Friend' : 'Guest Diner'),
        dietary: params.dietary || [],
        budget: params.budget,
        rsvpStatus: 'going',
        joinedAt: new Date().toISOString()
      };
      plan.members.push(member);
    } else {
      if (params.dietary) member.dietary = params.dietary;
      if (params.budget) member.budget = params.budget;
      member.rsvpStatus = 'going';
    }

    // Recompute intersected constraints
    this.recomputeConstraints(plan);

    // Save
    this.saveToDatabase();

    // Broadcast member joined
    if (isNew) {
      this.broadcastPlanEvent(plan.id, 'plan.member_joined', {
        planId: plan.id,
        member,
        totalMembers: plan.members.length
      });
    }

    let guestToken: string | undefined;
    if (!params.userId) {
      guestToken = `gtok_${member.memberId}_${params.shareCode}`;
    }

    return { plan: this.enrichPlan(plan), member, guestToken };
  }

  // Intersect dietary needs (strictest wins) and budget median
  private recomputeConstraints(plan: GroupPlan): void {
    const allDietary = new Set<string>();
    const budgets: PriceLevel[] = [];

    for (const m of plan.members) {
      for (const d of m.dietary) allDietary.add(d);
      if (m.budget) budgets.push(m.budget);
    }

    plan.constraints.dietaryNeeds = Array.from(allDietary);

    if (budgets.length > 0) {
      const budgetWeight: Record<PriceLevel, number> = {
        budget: 1,
        moderate: 2,
        expensive: 3,
        luxury: 4
      };
      budgets.sort((a, b) => budgetWeight[a] - budgetWeight[b]);
      const medianIdx = Math.floor(budgets.length / 2);
      plan.constraints.budget = budgets[medianIdx];
    }
  }

  public addOption(params: {
    planId: string;
    memberId: string;
    restaurantId: string;
    note?: string;
  }): PlanOption {
    const plan = this.plans.get(params.planId);
    if (!plan) throw new Error('Plan not found');
    if (plan.status !== 'voting') throw new Error('Cannot add options to a finalized plan');

    const activeOptions = plan.options.filter((o) => !o.removedAt);
    if (activeOptions.length >= 8) {
      throw new Error('Options limit reached. Maximum 8 restaurants allowed per plan.');
    }

    const existing = plan.options.find((o) => o.restaurantId === params.restaurantId);
    if (existing) {
      if (!existing.removedAt) {
        throw new Error('This restaurant is already an option in the plan.');
      }
      // Re-adding the same restaurant later restores the old option rather than creating a duplicate
      existing.removedAt = null;
      existing.removedBy = null;
      existing.removedByName = null;
      existing.removalReason = null;
      if (params.note) existing.note = params.note;
      this.saveToDatabase();
      this.broadcastPlanEvent(plan.id, 'plan.option_restored', {
        planId: plan.id,
        optionId: existing.optionId,
        option: existing
      });
      return existing;
    }

    const member = plan.members.find((m) => m.memberId === params.memberId);
    const adderName = member?.guestName || 'Friend';
    const restaurant = db.getRestaurantById(params.restaurantId);
    if (!restaurant) throw new Error('Restaurant not found in catalog');

    const option: PlanOption = {
      optionId: `opt-${Date.now()}-${plan.options.length}`,
      planId: plan.id,
      restaurantId: params.restaurantId,
      restaurant,
      addedBy: params.memberId,
      addedByName: adderName,
      note: params.note
    };

    plan.options.push(option);
    this.saveToDatabase();

    this.broadcastPlanEvent(plan.id, 'plan.option_added', {
      planId: plan.id,
      option
    });

    return option;
  }

  public castVote(params: {
    planId: string;
    optionId: string;
    memberId: string;
    value: VoteValue;
  }): PlanVote {
    const plan = this.plans.get(params.planId);
    if (!plan) throw new Error('Plan not found');
    if (plan.status !== 'voting') throw new Error('Voting is closed for this plan');

    const member = plan.members.find((m) => m.memberId === params.memberId);
    if (!member) throw new Error('You must join the plan before voting');

    // One vote per member per option (can be changed)
    const existingIdx = plan.votes.findIndex(
      (v) => v.optionId === params.optionId && v.memberId === params.memberId
    );

    const vote: PlanVote = {
      planId: plan.id,
      optionId: params.optionId,
      memberId: params.memberId,
      value: params.value,
      updatedAt: new Date().toISOString()
    };

    if (existingIdx !== -1) {
      plan.votes[existingIdx] = vote;
    } else {
      plan.votes.push(vote);
    }

    this.saveToDatabase();

    this.broadcastPlanEvent(plan.id, 'plan.vote_changed', {
      planId: plan.id,
      vote,
      tally: this.getVotesTally(plan)
    });

    return vote;
  }

  public getVotesTally(plan: GroupPlan): Record<string, { yes: number; maybe: number; no: number; score: number }> {
    const tally: Record<string, { yes: number; maybe: number; no: number; score: number }> = {};

    for (const opt of plan.options) {
      if (!opt.removedAt) {
        tally[opt.optionId] = { yes: 0, maybe: 0, no: 0, score: 0 };
      }
    }

    for (const v of plan.votes) {
      if (tally[v.optionId]) {
        tally[v.optionId][v.value]++;
        // Score: yes = +2, maybe = +1, no = -1
        tally[v.optionId].score += v.value === 'yes' ? 2 : v.value === 'maybe' ? 1 : -1;
      }
    }

    return tally;
  }

  public removeOption(params: {
    planId: string;
    optionId: string;
    requester: {
      userId?: string;
      memberId: string;
      role?: string;
      name: string;
      email?: string;
    };
    confirmResetDecided?: boolean;
    confirmLastOption?: boolean;
    removalReason?: string;
    ip?: string;
    userAgent?: string;
  }): { plan: GroupPlan; removedOption: PlanOption; decisionReset: boolean } {
    const plan = this.plans.get(params.planId);
    if (!plan) throw new Error('Plan not found');

    if (new Date() > new Date(plan.expiresAt) || plan.status === 'cancelled') {
      throw new Error('Cannot modify a cancelled or expired plan.');
    }

    const option = plan.options.find((o) => o.optionId === params.optionId && !o.removedAt);
    if (!option) {
      throw new Error('Option not found in plan or already removed.');
    }

    // Authorization & Membership check
    const isOwner = Boolean(params.requester.userId && plan.ownerId === params.requester.userId);
    const isAdmin = params.requester.role === 'admin';
    const isAdder = option.addedBy === params.requester.memberId ||
      (params.requester.userId && (option.addedBy === `mem-${params.requester.userId}` || option.addedBy === params.requester.userId));
    const isMember = plan.members.some((m) =>
      m.memberId === params.requester.memberId || (params.requester.userId && m.userId === params.requester.userId)
    ) || isOwner;

    if (!isMember && !isAdmin) {
      throw new Error('PLAN_ACCESS_DENIED: Plan not found or access denied.');
    }

    if (!isOwner && !isAdmin && !isAdder) {
      throw new Error('PERMISSION_DENIED: You can only remove options that you added yourself.');
    }

    // Non-owner / member can only remove their own options while in 'voting' status
    if (!isOwner && !isAdmin && isAdder && plan.status !== 'voting') {
      throw new Error('PERMISSION_DENIED: Members can only remove options while voting is in progress.');
    }

    // Status checks
    let decisionReset = false;
    if (plan.status === 'booked') {
      if (option.optionId === plan.decidedOptionId) {
        throw new Error('BOOKED_OPTION_LOCKED: Cannot remove the booked restaurant. Please cancel your table reservation first.');
      }
    }

    if (plan.status === 'decided') {
      if (option.optionId === plan.decidedOptionId) {
        if (!params.confirmResetDecided) {
          throw new Error('CONFIRM_RESET_DECIDED: Removing the chosen restaurant will reset the plan back to voting. Please confirm.');
        }
        plan.status = 'voting';
        plan.decidedOptionId = undefined;
        decisionReset = true;
      }
    }

    const activeOptions = plan.options.filter((o) => !o.removedAt && o.optionId !== params.optionId);
    if (activeOptions.length === 0 && plan.status === 'decided' && !params.confirmLastOption && !params.confirmResetDecided) {
      throw new Error('CONFIRM_LAST_OPTION: Removing the last remaining option will leave the plan empty. Please confirm.');
    }

    // Soft-delete
    option.removedAt = new Date().toISOString();
    option.removedBy = params.requester.memberId;
    option.removedByName = params.requester.name;
    option.removalReason = params.removalReason || null;

    // Add activity message to chat
    const venueName = option.restaurant?.name || db.getRestaurantById(option.restaurantId)?.name || 'Restaurant';
    plan.messages.push({
      id: `msg-${Date.now()}-${plan.messages.length}`,
      planId: plan.id,
      memberId: params.requester.memberId,
      senderName: 'SmartDine Bot',
      text: `${params.requester.name} removed ${venueName}`,
      createdAt: new Date().toISOString()
    });

    this.saveToDatabase();

    // SSE Event
    this.broadcastPlanEvent(plan.id, 'plan.option_removed', {
      planId: plan.id,
      optionId: option.optionId,
      restaurantName: venueName,
      removedBy: params.requester.name,
      decisionReset
    });

    // Audit logging
    try {
      db.logAudit({
        actorId: params.requester.userId || params.requester.memberId,
        actorEmail: params.requester.email || `${params.requester.name.toLowerCase().replace(/\s+/g, '_')}@guest.smartdine.ai`,
        action: 'group_plan_option_removed',
        entityType: 'group_plan_option',
        entityId: option.optionId,
        before: { restaurantId: option.restaurantId, addedBy: option.addedBy },
        after: { removedAt: option.removedAt, removedBy: option.removedBy, removalReason: option.removalReason },
        ip: params.ip,
        userAgent: params.userAgent,
        result: 'success'
      });
    } catch {}

    // Meaningful notifications: notify members who voted for this option, or if decision was reset
    const voters = new Set(plan.votes.filter((v) => v.optionId === option.optionId).map((v) => v.memberId));
    for (const m of plan.members) {
      if (m.userId && m.userId !== params.requester.userId) {
        if (decisionReset) {
          notify(m.userId, {
            type: 'reservation_update',
            title: `Plan update for "${plan.title}"`,
            body: `${params.requester.name} removed ${venueName}. Spot decision was reset back to voting.`,
            data: { planId: plan.id, optionId: option.optionId }
          });
        } else if (voters.has(m.memberId)) {
          notify(m.userId, {
            type: 'reservation_update',
            title: `Option removed in "${plan.title}"`,
            body: `${params.requester.name} removed ${venueName}. Your vote on it was cleared.`,
            data: { planId: plan.id, optionId: option.optionId }
          });
        } else if (isOwner) {
          notify(m.userId, {
            type: 'reservation_update',
            title: `Plan update for "${plan.title}"`,
            body: `${params.requester.name} removed ${venueName} from the group options.`,
            data: { planId: plan.id, optionId: option.optionId }
          });
        }
      }
    }

    return { plan: this.enrichPlan(plan), removedOption: option, decisionReset };
  }

  public restoreOption(params: {
    planId: string;
    optionId: string;
    requester: {
      userId?: string;
      memberId: string;
      role?: string;
      name: string;
      email?: string;
    };
    ip?: string;
    userAgent?: string;
  }): { plan: GroupPlan; restoredOption: PlanOption } {
    const plan = this.plans.get(params.planId);
    if (!plan) throw new Error('Plan not found');

    if (new Date() > new Date(plan.expiresAt) || plan.status === 'cancelled') {
      throw new Error('Cannot modify a cancelled or expired plan.');
    }

    const option = plan.options.find((o) => o.optionId === params.optionId);
    if (!option || !option.removedAt) {
      throw new Error('Option not found or not currently removed.');
    }

    const isOwner = Boolean(params.requester.userId && plan.ownerId === params.requester.userId);
    const isAdmin = params.requester.role === 'admin';
    const isRemover = option.removedBy === params.requester.memberId ||
      (params.requester.userId && (option.removedBy === `mem-${params.requester.userId}` || option.removedBy === params.requester.userId));

    if (!isOwner && !isAdmin && !isRemover) {
      throw new Error('PERMISSION_DENIED: Only the person who removed this option or the organizer can restore it.');
    }

    // 30-second window check
    const elapsedMs = Date.now() - new Date(option.removedAt).getTime();
    if (elapsedMs > 30000) {
      throw new Error('UNDO_EXPIRED: Undo window has expired (30 seconds limit).');
    }

    // Plan must be in 'voting' or 'decided'
    if (plan.status !== 'voting' && plan.status !== 'decided') {
      throw new Error('Cannot restore options to a finalized or booked plan.');
    }

    // Check 8 active options cap
    const activeOptions = plan.options.filter((o) => !o.removedAt);
    if (activeOptions.length >= 8) {
      throw new Error('Options limit reached. Maximum 8 restaurants allowed per plan.');
    }

    // Restore
    option.removedAt = null;
    option.removedBy = null;
    option.removedByName = null;
    option.removalReason = null;

    const venueName = option.restaurant?.name || db.getRestaurantById(option.restaurantId)?.name || 'Restaurant';
    plan.messages.push({
      id: `msg-${Date.now()}-${plan.messages.length}`,
      planId: plan.id,
      memberId: params.requester.memberId,
      senderName: 'SmartDine Bot',
      text: `${params.requester.name} restored ${venueName}`,
      createdAt: new Date().toISOString()
    });

    this.saveToDatabase();

    // SSE Event
    this.broadcastPlanEvent(plan.id, 'plan.option_restored', {
      planId: plan.id,
      optionId: option.optionId,
      option,
      restoredBy: params.requester.name
    });

    // Audit logging
    try {
      db.logAudit({
        actorId: params.requester.userId || params.requester.memberId,
        actorEmail: params.requester.email || `${params.requester.name.toLowerCase().replace(/\s+/g, '_')}@guest.smartdine.ai`,
        action: 'group_plan_option_restored',
        entityType: 'group_plan_option',
        entityId: option.optionId,
        before: { removedAt: option.removedAt },
        after: { removedAt: null },
        ip: params.ip,
        userAgent: params.userAgent,
        result: 'success'
      });
    } catch {}

    return { plan: this.enrichPlan(plan), restoredOption: option };
  }

  public hideOption(params: {
    planId: string;
    optionId: string;
    memberId: string;
  }): { hiddenOptionIds: string[] } {
    const plan = this.plans.get(params.planId);
    if (!plan) throw new Error('Plan not found');
    if (!plan.hiddenOptions) plan.hiddenOptions = [];

    const existing = plan.hiddenOptions.find(
      (h) => h.optionId === params.optionId && h.memberId === params.memberId
    );
    if (!existing) {
      plan.hiddenOptions.push({
        planId: plan.id,
        optionId: params.optionId,
        memberId: params.memberId,
        hiddenAt: new Date().toISOString()
      });
      this.saveToDatabase();
    }

    const hiddenIds = plan.hiddenOptions
      .filter((h) => h.memberId === params.memberId)
      .map((h) => h.optionId);
    return { hiddenOptionIds: hiddenIds };
  }

  public unhideOption(params: {
    planId: string;
    optionId: string;
    memberId: string;
  }): { hiddenOptionIds: string[] } {
    const plan = this.plans.get(params.planId);
    if (!plan) throw new Error('Plan not found');
    if (!plan.hiddenOptions) plan.hiddenOptions = [];

    plan.hiddenOptions = plan.hiddenOptions.filter(
      (h) => !(h.optionId === params.optionId && h.memberId === params.memberId)
    );
    this.saveToDatabase();

    const hiddenIds = plan.hiddenOptions
      .filter((h) => h.memberId === params.memberId)
      .map((h) => h.optionId);
    return { hiddenOptionIds: hiddenIds };
  }

  public addMessage(params: {
    planId: string;
    memberId: string;
    text: string;
  }): PlanMessage {
    const plan = this.plans.get(params.planId);
    if (!plan) throw new Error('Plan not found');

    const member = plan.members.find((m) => m.memberId === params.memberId);
    if (!member) throw new Error('Only plan members can send messages');

    const cleanText = params.text.trim();
    if (!cleanText) throw new Error('Message cannot be empty');
    if (cleanText.length > 500) throw new Error('Message too long (max 500 characters)');

    const msg: PlanMessage = {
      id: `msg-${Date.now()}-${plan.messages.length}`,
      planId: plan.id,
      memberId: params.memberId,
      senderName: member.guestName || 'Friend',
      text: cleanText,
      createdAt: new Date().toISOString()
    };

    plan.messages.push(msg);
    this.saveToDatabase();

    this.broadcastPlanEvent(plan.id, 'plan.message', {
      planId: plan.id,
      message: msg
    });

    return msg;
  }

  public finalizeDecision(params: {
    planId: string;
    userId: string;
    optionId: string;
  }): GroupPlan {
    const plan = this.plans.get(params.planId);
    if (!plan) throw new Error('Plan not found');
    if (plan.ownerId !== params.userId) {
      throw new Error('Only the plan organizer can finalize the decision');
    }

    const chosenOption = plan.options.find((o) => o.optionId === params.optionId);
    if (!chosenOption) throw new Error('Option not found in plan');

    plan.status = 'decided';
    plan.decidedOptionId = params.optionId;
    this.saveToDatabase();

    const restaurant = db.getRestaurantById(chosenOption.restaurantId);
    const venueName = restaurant?.name || 'Selected Restaurant';

    // Broadcast decided event
    this.broadcastPlanEvent(plan.id, 'plan.decided', {
      planId: plan.id,
      decidedOption: chosenOption,
      venueName
    });

    // Notify registered members
    for (const m of plan.members) {
      if (m.userId && m.userId !== params.userId) {
        notify(m.userId, {
          type: 'reservation_update',
          title: `Dining spot decided for "${plan.title}"!`,
          body: `${plan.ownerName} locked in ${venueName}. Get ready to dine!`,
          data: { planId: plan.id, restaurantId: chosenOption.restaurantId }
        });
      }
    }

    return this.enrichPlan(plan);
  }

  public recordBooking(params: {
    planId: string;
    userId: string;
    reservationId: string;
  }): GroupPlan {
    const plan = this.plans.get(params.planId);
    if (!plan) throw new Error('Plan not found');
    if (plan.ownerId !== params.userId) {
      throw new Error('Only the organizer can record a table reservation');
    }

    plan.status = 'booked';
    plan.reservationId = params.reservationId;
    this.saveToDatabase();

    this.broadcastPlanEvent(plan.id, 'plan.booked', {
      planId: plan.id,
      reservationId: params.reservationId,
      status: 'booked'
    });

    for (const m of plan.members) {
      if (m.userId) {
        notify(m.userId, {
          type: 'reservation_update',
          title: `Table Confirmed for "${plan.title}"`,
          body: `Table has been successfully booked! Download your calendar invite now.`,
          data: { planId: plan.id, reservationId: params.reservationId }
        });
      }
    }

    return this.enrichPlan(plan);
  }

  public suggestOptions(planId: string): PlanOption[] {
    const plan = this.plans.get(planId);
    if (!plan) return [];

    const constraints = plan.constraints;
    const allRestaurants = db.getRestaurants();

    const candidates = allRestaurants.filter((r) => {
      // 1. Dietary Intersection (pure vegetarian food is inherently permissible / halal)
      if (constraints.dietaryNeeds.includes('pureVeg') && !r.dietary.pureVeg) return false;
      if (constraints.dietaryNeeds.includes('jain') && !r.dietary.jain) return false;
      if (constraints.dietaryNeeds.includes('halal') && !r.dietary.halal && !r.dietary.pureVeg) return false;

      // 2. Budget fit
      if (constraints.budget && r.priceLevel === 'luxury' && constraints.budget === 'budget') return false;

      // 3. Not already added
      if (plan.options.some((o) => o.restaurantId === r.id)) return false;

      return true;
    });

    // Score by Bayesian rating & popularity
    candidates.sort((a, b) => b.rating * b.reviewCount - a.rating * a.reviewCount);

    const suggestions: PlanOption[] = [];
    const needed = Math.min(3, 8 - plan.options.length);

    for (let i = 0; i < needed && i < candidates.length; i++) {
      const r = candidates[i];
      const dietaryText = constraints.dietaryNeeds.length > 0 ? `Satisfies ${constraints.dietaryNeeds.join(' & ')} needs.` : '';
      const budgetText = constraints.budget ? `Fits the group's ${constraints.budget} budget.` : '';
      const reason = `${dietaryText} ${budgetText} Top-rated (${r.rating} ★) dining atmosphere.`.trim();

      const option: PlanOption = {
        optionId: `sugg-${Date.now()}-${i}`,
        planId: plan.id,
        restaurantId: r.id,
        restaurant: r,
        addedBy: 'smartdine_ai',
        addedByName: 'SmartDine AI Suggestion',
        suggestedReason: reason
      };
      plan.options.push(option);
      suggestions.push(option);
    }

    if (suggestions.length > 0) {
      this.saveToDatabase();
      this.broadcastPlanEvent(plan.id, 'plan.option_added', {
        planId: plan.id,
        suggestions
      });
    }

    return suggestions;
  }

  // Generate iCalendar standard format
  public generateIcsCalendar(planId: string): string {
    const plan = this.getPlanById(planId);
    if (!plan) throw new Error('Plan not found');

    const decidedOpt = plan.options.find((o) => o.optionId === plan.decidedOptionId) || plan.options[0];
    const r = decidedOpt?.restaurant;
    const venueName = r?.name || 'Selected Restaurant';
    const address = r?.address || 'City Center';

    const startTime = new Date(plan.dateTime);
    const endTime = new Date(startTime.getTime() + 2 * 3600000); // 2 hours

    const formatIcsDate = (d: Date) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

    return [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//SmartDine AI//Group Plan Invite//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:${plan.id}@smartdine.ai`,
      `DTSTAMP:${formatIcsDate(new Date())}`,
      `DTSTART:${formatIcsDate(startTime)}`,
      `DTEND:${formatIcsDate(endTime)}`,
      `SUMMARY:${plan.title} at ${venueName}`,
      `LOCATION:${address}`,
      `DESCRIPTION:Join friends for dining out at ${venueName}! Organized via SmartDine AI group plan.`,
      `STATUS:CONFIRMED`,
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');
  }

  private broadcastPlanEvent(planId: string, eventType: string, payload: any): void {
    const plan = this.plans.get(planId);
    if (!plan) return;

    for (const member of plan.members) {
      if (member.userId) {
        realtimeService.sendToUser(member.userId, eventType as any, payload);
      }
    }
  }
}

export const groupPlanService = new GroupPlanService();
