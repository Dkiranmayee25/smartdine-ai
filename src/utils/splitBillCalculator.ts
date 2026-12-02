import {
  SplitBillConfig,
  SplitBillResult,
  PersonShare,
  SettleTransfer,
  SplitPerson,
  SplitItem
} from '../types/index.js';

/**
 * Client-side pure split-bill calculator mirroring server calculation
 * with integer paise arithmetic and exact conservation.
 */
export function generateUpiDeepLink(params: {
  upiId: string;
  payeeName: string;
  amount: number;
  note?: string;
}): string {
  const pa = encodeURIComponent(params.upiId.trim());
  const pn = encodeURIComponent(params.payeeName.trim());
  const am = params.amount.toFixed(2);
  const cu = 'INR';
  const tn = encodeURIComponent(params.note || 'SmartDine Bill Share');
  return `upi://pay?pa=${pa}&pn=${pn}&am=${am}&cu=${cu}&tn=${tn}`;
}

export function calculateSplitBill(config: SplitBillConfig): SplitBillResult {
  const people = config.people || [];
  if (!people || people.length === 0) {
    throw new Error('At least one person is required to split a bill.');
  }

  const mode = config.mode || 'equal';
  const taxRate = Math.max(0, config.taxRate ?? 5.0);
  const serviceChargeRate = Math.max(0, config.serviceChargeRate ?? 0.0);
  const tipAmount = Math.max(0, config.tipAmount ?? 0);
  const tipPercent = Math.max(0, config.tipPercent ?? 0);
  const discountAmount = Math.max(0, config.discountAmount ?? 0);
  const discountPercent = Math.max(0, config.discountPercent ?? 0);

  let subtotalPaise = 0;
  const items = config.items || [];
  const hasItems = items.length > 0;

  if (hasItems) {
    for (const item of items) {
      const itemPaise = Math.round(Math.max(0, item.price) * Math.max(1, item.quantity) * 100);
      subtotalPaise += itemPaise;
    }
  } else {
    subtotalPaise = Math.round(Math.max(0, config.subtotal ?? 0) * 100);
  }

  const personItemSubtotals: Map<string, number> = new Map();
  for (const p of people) {
    personItemSubtotals.set(p.id, 0);
  }

  if (mode === 'treat') {
    const treatPerson = people.find((p) => p.isTreating) || people[0];
    for (const p of people) {
      personItemSubtotals.set(p.id, p.id === treatPerson.id ? subtotalPaise : 0);
    }
  } else if (mode === 'host_pays_remainder') {
    const host = people.find((p) => p.isHost) || people[0];
    const nonHosts = people.filter((p) => p.id !== host.id);
    let nonHostTotalPaise = 0;

    for (const p of nonHosts) {
      let pPaise = 0;
      if (p.customAmount !== undefined && p.customAmount >= 0) {
        pPaise = Math.min(subtotalPaise, Math.round(p.customAmount * 100));
      } else {
        const share = people.length > 0 ? Math.floor(subtotalPaise / people.length) : 0;
        pPaise = share;
      }
      personItemSubtotals.set(p.id, pPaise);
      nonHostTotalPaise += pPaise;
    }

    const hostRemainder = Math.max(0, subtotalPaise - nonHostTotalPaise);
    personItemSubtotals.set(host.id, hostRemainder);
  } else if (mode === 'custom') {
    let allocatedPaise = 0;
    const unassigned: SplitPerson[] = [];

    for (const p of people) {
      if (p.customAmount !== undefined && p.customAmount >= 0) {
        const paise = Math.round(p.customAmount * 100);
        personItemSubtotals.set(p.id, paise);
        allocatedPaise += paise;
      } else if (p.customPercent !== undefined && p.customPercent >= 0) {
        const paise = Math.round(subtotalPaise * (p.customPercent / 100));
        personItemSubtotals.set(p.id, paise);
        allocatedPaise += paise;
      } else {
        unassigned.push(p);
      }
    }

    if (unassigned.length > 0) {
      const remainingPaise = Math.max(0, subtotalPaise - allocatedPaise);
      const each = Math.floor(remainingPaise / unassigned.length);
      let rem = remainingPaise % unassigned.length;
      for (const p of unassigned) {
        const amt = each + (rem > 0 ? 1 : 0);
        if (rem > 0) rem--;
        personItemSubtotals.set(p.id, amt);
      }
    }
  } else if (mode === 'by_items' && hasItems) {
    for (const item of items) {
      const itemTotalPaise = Math.round(Math.max(0, item.price) * Math.max(1, item.quantity) * 100);
      let eligible = people;

      if (item.assignedTo && item.assignedTo.length > 0 && !item.assignedTo.includes('all')) {
        eligible = people.filter((p) => item.assignedTo.includes(p.id));
      }

      if (item.isAlcohol) {
        const alcoholDrinkers = eligible.filter((p) => !p.skipsAlcohol);
        if (alcoholDrinkers.length > 0) {
          eligible = alcoholDrinkers;
        }
      }

      if (eligible.length === 0) {
        eligible = people;
      }

      const eachPaise = Math.floor(itemTotalPaise / eligible.length);
      let remPaise = itemTotalPaise % eligible.length;

      for (const p of eligible) {
        const current = personItemSubtotals.get(p.id) || 0;
        const toAdd = eachPaise + (remPaise > 0 ? 1 : 0);
        if (remPaise > 0) remPaise--;
        personItemSubtotals.set(p.id, current + toAdd);
      }
    }
  } else {
    // Equal split with adjustments
    if (hasItems && items.some((i) => i.isAlcohol)) {
      let alcoholPaise = 0;
      let nonAlcoholPaise = 0;

      for (const item of items) {
        const paise = Math.round(Math.max(0, item.price) * Math.max(1, item.quantity) * 100);
        if (item.isAlcohol) alcoholPaise += paise;
        else nonAlcoholPaise += paise;
      }

      const totalNonAlcWeight = people.reduce((acc, p) => acc + (p.multiplier ?? 1.0), 0);
      for (const p of people) {
        const w = (p.multiplier ?? 1.0) / (totalNonAlcWeight || 1);
        personItemSubtotals.set(p.id, Math.round(nonAlcoholPaise * w));
      }

      const drinkers = people.filter((p) => !p.skipsAlcohol);
      if (drinkers.length > 0) {
        const totalAlcWeight = drinkers.reduce((acc, p) => acc + (p.multiplier ?? 1.0), 0);
        for (const p of drinkers) {
          const w = (p.multiplier ?? 1.0) / (totalAlcWeight || 1);
          const current = personItemSubtotals.get(p.id) || 0;
          personItemSubtotals.set(p.id, current + Math.round(alcoholPaise * w));
        }
      }
    } else {
      const totalWeight = people.reduce((acc, p) => acc + (p.multiplier ?? 1.0), 0);
      const baseFloor = Math.floor(subtotalPaise / (totalWeight || people.length));
      let runningAllocated = 0;

      for (let i = 0; i < people.length; i++) {
        const p = people[i];
        const w = p.multiplier ?? 1.0;
        let pPaise = Math.round(baseFloor * w);
        if (i === people.length - 1) {
          pPaise = Math.max(0, subtotalPaise - runningAllocated);
        }
        runningAllocated += pPaise;
        personItemSubtotals.set(p.id, pPaise);
      }
    }
  }

  let discountPaise = 0;
  if (discountPercent > 0) {
    discountPaise = Math.round(subtotalPaise * (discountPercent / 100));
  } else if (discountAmount > 0) {
    discountPaise = Math.round(discountAmount * 100);
  }
  discountPaise = Math.min(subtotalPaise, Math.max(0, discountPaise));

  const taxableSubtotalPaise = Math.max(0, subtotalPaise - discountPaise);
  const taxPaise = Math.round(taxableSubtotalPaise * (taxRate / 100));
  const serviceChargePaise = Math.round(taxableSubtotalPaise * (serviceChargeRate / 100));

  let tipPaise = 0;
  if (tipPercent > 0) {
    tipPaise = Math.round(subtotalPaise * (tipPercent / 100));
  } else if (tipAmount > 0) {
    tipPaise = Math.round(tipAmount * 100);
  }

  const grandTotalPaise = taxableSubtotalPaise + taxPaise + serviceChargePaise + tipPaise;

  const shares: PersonShare[] = [];
  let runningGrandTotalPaise = 0;
  const primaryPayer = people.find((p) => p.paidAmount && p.paidAmount > 0) || people[0];

  for (let i = 0; i < people.length; i++) {
    const p = people[i];
    const pItemPaise = personItemSubtotals.get(p.id) || 0;
    const ratio = subtotalPaise > 0 ? pItemPaise / subtotalPaise : 1 / people.length;

    const pDiscountPaise = Math.round(discountPaise * ratio);
    const pTaxablePaise = Math.max(0, pItemPaise - pDiscountPaise);
    const pTaxPaise = Math.round(taxPaise * ratio);
    const pServicePaise = Math.round(serviceChargePaise * ratio);
    const pTipPaise = Math.round(tipPaise * ratio);

    let pTotalPaise = pTaxablePaise + pTaxPaise + pServicePaise + pTipPaise;

    shares.push({
      personId: p.id,
      personName: p.name,
      itemSubtotal: pItemPaise / 100,
      discount: pDiscountPaise / 100,
      taxableSubtotal: pTaxablePaise / 100,
      tax: pTaxPaise / 100,
      serviceCharge: pServicePaise / 100,
      tip: pTipPaise / 100,
      totalShare: pTotalPaise / 100,
      totalSharePaise: pTotalPaise
    });

    runningGrandTotalPaise += pTotalPaise;
  }

  const diffPaise = grandTotalPaise - runningGrandTotalPaise;
  let roundingAdjustmentPaise = 0;
  if (diffPaise !== 0 && shares.length > 0) {
    const targetIdx = shares.findIndex((s) => s.personId === primaryPayer.id);
    const idx = targetIdx >= 0 ? targetIdx : 0;
    shares[idx].totalSharePaise += diffPaise;
    shares[idx].totalShare = Number((shares[idx].totalSharePaise / 100).toFixed(2));
    roundingAdjustmentPaise = diffPaise;
  }

  if (primaryPayer.upiId) {
    for (const share of shares) {
      if (share.personId !== primaryPayer.id && share.totalShare > 0) {
        share.upiLink = generateUpiDeepLink({
          upiId: primaryPayer.upiId,
          payeeName: primaryPayer.name,
          amount: share.totalShare,
          note: `${config.restaurantName || 'SmartDine'} Bill Split`
        });
      }
    }
  }

  const netBalances = new Map<string, number>();
  if (config.paidBy && config.paidBy.length > 0) {
    for (const p of people) {
      const payment = config.paidBy.find((pb) => pb.personId === p.id);
      const paidPaise = payment ? Math.round(payment.amount * 100) : 0;
      const share = shares.find((s) => s.personId === p.id);
      const sharePaise = share ? share.totalSharePaise : 0;
      netBalances.set(p.id, paidPaise - sharePaise);
    }
  } else {
    const anyPaid = people.some((p) => p.paidAmount !== undefined && p.paidAmount > 0);
    for (const p of people) {
      const share = shares.find((s) => s.personId === p.id);
      const sharePaise = share ? share.totalSharePaise : 0;
      const paidPaise = anyPaid
        ? Math.round((p.paidAmount || 0) * 100)
        : (p.id === primaryPayer.id ? grandTotalPaise : 0);
      netBalances.set(p.id, paidPaise - sharePaise);
    }
  }

  const transfers: SettleTransfer[] = [];
  const debtors: Array<{ id: string; name: string; amountPaise: number }> = [];
  const creditors: Array<{ id: string; name: string; amountPaise: number; upiId?: string }> = [];

  for (const p of people) {
    const net = netBalances.get(p.id) || 0;
    if (net < 0) {
      debtors.push({ id: p.id, name: p.name, amountPaise: -net });
    } else if (net > 0) {
      creditors.push({ id: p.id, name: p.name, amountPaise: net, upiId: p.upiId });
    }
  }

  debtors.sort((a, b) => b.amountPaise - a.amountPaise);
  creditors.sort((a, b) => b.amountPaise - a.amountPaise);

  let dIdx = 0;
  let cIdx = 0;

  while (dIdx < debtors.length && cIdx < creditors.length) {
    const debtor = debtors[dIdx];
    const creditor = creditors[cIdx];

    const settlePaise = Math.min(debtor.amountPaise, creditor.amountPaise);
    if (settlePaise > 0) {
      const transferAmount = settlePaise / 100;
      let upiLink: string | undefined = undefined;
      if (creditor.upiId) {
        upiLink = generateUpiDeepLink({
          upiId: creditor.upiId,
          payeeName: creditor.name,
          amount: transferAmount,
          note: `${config.restaurantName || 'SmartDine'} Settle Up`
        });
      }

      transfers.push({
        fromId: debtor.id,
        fromName: debtor.name,
        toId: creditor.id,
        toName: creditor.name,
        amount: transferAmount,
        amountPaise: settlePaise,
        upiLink
      });

      debtor.amountPaise -= settlePaise;
      creditor.amountPaise -= settlePaise;
    }

    if (debtor.amountPaise === 0) dIdx++;
    if (creditor.amountPaise === 0) cIdx++;
  }

  return {
    subtotal: subtotalPaise / 100,
    subtotalPaise,
    discount: discountPaise / 100,
    discountPaise,
    taxableSubtotal: taxableSubtotalPaise / 100,
    taxableSubtotalPaise,
    tax: taxPaise / 100,
    taxPaise,
    serviceCharge: serviceChargePaise / 100,
    serviceChargePaise,
    tip: tipPaise / 100,
    tipPaise,
    grandTotal: grandTotalPaise / 100,
    grandTotalPaise,
    shares,
    transfers,
    roundingAdjustmentPaise
  };
}
