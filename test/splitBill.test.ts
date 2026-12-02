import assert from 'node:assert';
import { describe, it } from 'node:test';
import { splitBillService } from '../src/server/services/splitBillService.js';
import { calculateSplitBill, generateUpiDeepLink } from '../src/utils/splitBillCalculator.js';
import { SplitBillConfig } from '../src/server/types.js';

describe('Feature 2: Split-Bill Estimator Tests', () => {
  it('2.1 Equal Split: handles uneven paise with exact conservation invariant', () => {
    // ₹100.00 split among 3 people: should produce exactly ₹100.00 total
    const config: SplitBillConfig = {
      restaurantName: 'Chai Point',
      subtotal: 100,
      taxRate: 0,
      serviceChargeRate: 0,
      tipAmount: 0,
      discountAmount: 0,
      mode: 'equal',
      people: [
        { id: 'p1', name: 'Rahul' },
        { id: 'p2', name: 'Priya' },
        { id: 'p3', name: 'Amit' }
      ]
    };

    const serverResult = splitBillService.calculate(config);
    const clientResult = calculateSplitBill(config);

    // Verify server and client parity
    assert.deepStrictEqual(serverResult.shares.map(s => s.totalShare), clientResult.shares.map(s => s.totalShare));

    // Verify exact integer paise conservation: sum of shares must equal grand total
    const sumPaise = serverResult.shares.reduce((acc, s) => acc + s.totalSharePaise, 0);
    assert.strictEqual(sumPaise, serverResult.grandTotalPaise);
    assert.strictEqual(sumPaise, 10000); // 10000 paise = ₹100.00

    // Check individual shares: 33.34 + 33.33 + 33.33
    const values = serverResult.shares.map(s => s.totalShare).sort((a, b) => b - a);
    assert.strictEqual(values[0], 33.34);
    assert.strictEqual(values[1], 33.33);
    assert.strictEqual(values[2], 33.33);
  });

  it('2.2 By-Items Split: calculates individual and shared items with pro-rata taxes and discounts', () => {
    const config: SplitBillConfig = {
      restaurantName: 'Toit Brewpub',
      mode: 'by_items',
      taxRate: 5.0, // 5% GST
      serviceChargeRate: 10.0, // 10% Service Charge
      discountPercent: 10.0, // 10% food/bev discount
      people: [
        { id: 'p1', name: 'Aman', skipsAlcohol: false },
        { id: 'p2', name: 'Neha', skipsAlcohol: true }
      ],
      items: [
        { id: 'i1', name: 'Craft Beer', price: 400, quantity: 1, isAlcohol: true, assignedTo: ['all'] },
        { id: 'i2', name: 'Woodfired Pizza', price: 600, quantity: 1, isAlcohol: false, assignedTo: ['all'] }
      ]
    };

    const result = splitBillService.calculate(config);

    // Total subtotal = 400 + 600 = 1000
    assert.strictEqual(result.subtotal, 1000);
    // Discount 10% = 100 -> taxable subtotal = 900
    assert.strictEqual(result.discount, 100);
    assert.strictEqual(result.taxableSubtotal, 900);
    // Tax 5% of 900 = 45
    assert.strictEqual(result.tax, 45);
    // Service charge 10% of 900 = 90
    assert.strictEqual(result.serviceCharge, 90);
    // Grand Total = 900 + 45 + 90 = 1035
    assert.strictEqual(result.grandTotal, 1035);

    const aman = result.shares.find(s => s.personId === 'p1')!;
    const neha = result.shares.find(s => s.personId === 'p2')!;

    // Neha skips alcohol, so beer (400) is 100% Aman's; pizza (600) is shared 300 each.
    // Aman base = 400 + 300 = 700 (70%)
    // Neha base = 300 (30%)
    assert.strictEqual(aman.itemSubtotal, 700);
    assert.strictEqual(neha.itemSubtotal, 300);

    // Aman gets 70% of tax and service, Neha gets 30%
    assert.strictEqual(aman.totalShare + neha.totalShare, 1035);
    assert.ok(aman.totalShare > neha.totalShare, 'Drinker pays for alcohol plus their food share');
  });

  it('2.3 Custom Amounts and Percentages Mode', () => {
    const config: SplitBillConfig = {
      subtotal: 1000,
      mode: 'custom',
      taxRate: 0,
      people: [
        { id: 'p1', name: 'Arun', customAmount: 600 },
        { id: 'p2', name: 'Bala', customAmount: 400 }
      ]
    };

    const result = splitBillService.calculate(config);
    assert.strictEqual(result.grandTotal, 1000);
    assert.strictEqual(result.shares.find(s => s.personId === 'p1')!.totalShare, 600);
    assert.strictEqual(result.shares.find(s => s.personId === 'p2')!.totalShare, 400);
  });

  it('2.4 Treat Mode: treating person absorbs 100% of bill', () => {
    const config: SplitBillConfig = {
      subtotal: 1500,
      mode: 'treat',
      taxRate: 5.0,
      people: [
        { id: 'p1', name: 'Boss', isTreating: true },
        { id: 'p2', name: 'Intern 1' },
        { id: 'p3', name: 'Intern 2' }
      ]
    };

    const result = splitBillService.calculate(config);
    const boss = result.shares.find(s => s.personId === 'p1')!;
    const intern1 = result.shares.find(s => s.personId === 'p2')!;
    const intern2 = result.shares.find(s => s.personId === 'p3')!;

    assert.strictEqual(boss.totalShare, result.grandTotal);
    assert.strictEqual(intern1.totalShare, 0);
    assert.strictEqual(intern2.totalShare, 0);
  });

  it('2.5 Host Pays Remainder Mode', () => {
    const config: SplitBillConfig = {
      subtotal: 2000,
      mode: 'host_pays_remainder',
      taxRate: 0,
      people: [
        { id: 'p1', name: 'Host', isHost: true },
        { id: 'p2', name: 'Guest 1', customAmount: 400 },
        { id: 'p3', name: 'Guest 2', customAmount: 500 }
      ]
    };

    const result = splitBillService.calculate(config);
    assert.strictEqual(result.shares.find(s => s.personId === 'p2')!.totalShare, 400);
    assert.strictEqual(result.shares.find(s => s.personId === 'p3')!.totalShare, 500);
    // Host pays remainder: 2000 - 900 = 1100
    assert.strictEqual(result.shares.find(s => s.personId === 'p1')!.totalShare, 1100);
  });

  it('2.6 Settle-up helper: produces minimal transfers between people', () => {
    // 3 people, equal share of ₹300 each (total ₹900).
    // Rahul paid ₹900 at the counter.
    const config: SplitBillConfig = {
      subtotal: 900,
      taxRate: 0,
      mode: 'equal',
      people: [
        { id: 'p1', name: 'Rahul', paidAmount: 900, upiId: 'rahul@upi' },
        { id: 'p2', name: 'Priya', paidAmount: 0 },
        { id: 'p3', name: 'Amit', paidAmount: 0 }
      ]
    };

    const result = splitBillService.calculate(config);
    assert.strictEqual(result.transfers.length, 2, 'Priya and Amit each pay Rahul');

    const priyaTransfer = result.transfers.find(t => t.fromName === 'Priya')!;
    assert.strictEqual(priyaTransfer.toName, 'Rahul');
    assert.strictEqual(priyaTransfer.amount, 300);
    assert.ok(priyaTransfer.upiLink?.includes('pa=rahul%40upi'), 'Transfer has Rahul UPI link');

    const amitTransfer = result.transfers.find(t => t.fromName === 'Amit')!;
    assert.strictEqual(amitTransfer.toName, 'Rahul');
    assert.strictEqual(amitTransfer.amount, 300);
  });

  it('2.7 UPI Deep-Link generator formats valid UPI URL', () => {
    const url = generateUpiDeepLink({
      upiId: 'kiran@okaxis',
      payeeName: 'Kiran Mayee',
      amount: 450.50,
      note: 'Dinner at Meghana Foods'
    });

    assert.ok(url.startsWith('upi://pay?'), 'Must start with upi://pay?');
    assert.ok(url.includes('pa=kiran%40okaxis'));
    assert.ok(url.includes('pn=Kiran%20Mayee'));
    assert.ok(url.includes('am=450.50'));
    assert.ok(url.includes('cu=INR'));
    assert.ok(url.includes('tn=Dinner%20at%20Meghana%20Foods'));
  });

  it('2.8 Input validation: rejects empty people and clamps invalid inputs', () => {
    assert.throws(() => {
      splitBillService.calculate({ people: [] } as any);
    }, /At least one person is required/);

    // Negative discounts or tax clamped safely
    const config: SplitBillConfig = {
      subtotal: 500,
      mode: 'equal',
      taxRate: -10,
      discountAmount: -50,
      people: [{ id: 'p1', name: 'Solo' }]
    };

    const result = splitBillService.calculate(config);
    assert.strictEqual(result.tax, 0);
    assert.strictEqual(result.discount, 0);
    assert.strictEqual(result.grandTotal, 500);
  });

  it('2.9 Read-only share token creation and retrieval', () => {
    const config: SplitBillConfig = {
      restaurantName: 'Karavalli',
      mode: 'equal',
      subtotal: 1200,
      people: [
        { id: 'p1', name: 'John' },
        { id: 'p2', name: 'Jane' }
      ]
    };

    const record = splitBillService.createShareToken(config);
    assert.ok(record.token && record.token.length > 0);
    assert.strictEqual(record.result.grandTotal, 1260); // 1200 + 5% tax

    const retrieved = splitBillService.getShareToken(record.token);
    assert.ok(retrieved !== null);
    assert.strictEqual(retrieved?.config.restaurantName, 'Karavalli');

    const nonExistent = splitBillService.getShareToken('invalid-token-123');
    assert.strictEqual(nonExistent, null);
  });
});
