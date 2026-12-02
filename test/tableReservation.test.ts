import http from 'node:http';
import { AddressInfo } from 'node:net';
import { app } from '../server.js';
import { api } from '../src/api/client.js';
import { db } from '../src/server/db.js';

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string) {
  if (condition) {
    console.log(`  ✓ ${testName}`);
    passed++;
  } else {
    console.error(`  ✕ FAIL: ${testName}`);
    failed++;
  }
}

async function runReservationTests() {
  console.log('\n======================================================');
  console.log('  SmartDine AI: Table Reservation & Booking Tests    ');
  console.log('======================================================\n');

  // Start test server on ephemeral port (port 0)
  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;
  process.env.TEST_API_BASE = `${baseUrl}/api`;

  try {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 2);
    const futureDateStr = futureDate.toISOString().split('T')[0];

    // 0. Unauthenticated reservation is rejected with HTTP 401
    console.log('0. Unauthenticated Reservation Rejection:');
    const unauthRes = await fetch(`${baseUrl}/api/restaurants/rest-blr-01/reservations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        restaurantName: 'Truffles & Herbs Bistro',
        date: futureDateStr,
        timeSlot: '7:30 PM',
        partySize: 4
      })
    });
    assert(unauthRes.status === 401, 'Rejects unauthenticated reservation request with HTTP 401 Unauthorized');
    const unauthData = await unauthRes.json();
    assert(unauthData.error.includes('Authentication required') || unauthData.error.includes('Unauthorized'), 'Returns clear unauthorized error message');

    // Authenticate demo user to get valid token for subsequent booking tests
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'kiran413kiranmayee@gmail.com', password: 'password123' })
    });
    const loginData = await loginRes.json();
    const token = loginData.token;
    process.env.TEST_AUTH_TOKEN = token;
    const authHeaders = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    };

    // 1. Successful table reservation with authentication
    console.log('\n1. Successful Authenticated Table Reservation:');
    const res = await fetch(`${baseUrl}/api/restaurants/rest-blr-01/reservations`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        restaurantName: 'Truffles & Herbs Bistro',
        date: futureDateStr,
        timeSlot: '7:30 PM',
        partySize: 4,
        guestName: 'Kiran Mayee',
        guestEmail: 'kiran413kiranmayee@gmail.com',
        guestPhone: '+91 98765 43210',
        seatingPreference: 'window',
        specialRequests: 'Window booth preferred'
      })
    });

    assert(res.status === 201, 'Endpoint returns HTTP 201 Created for valid reservation');
    const data = await res.json();
    assert(data.success === true, 'Response contains success: true');
    assert(typeof data.reservation === 'object', 'Response contains reservation object');
    assert(data.reservation.confirmationCode.startsWith('SD-'), 'Confirmation code starts with SD- prefix');
    assert(data.reservation.partySize === 4, 'Party size correctly saved as 4 guests');
    assert(data.reservation.guestName === 'Kiran Mayee', 'Guest name saved correctly');
    assert(data.reservation.timeSlot === '7:30 PM', 'Time slot saved correctly');
    assert(data.reservation.tableNumber.includes('City View Window'), 'Table placement matches seating preference');

    // 2. Error handling: missing guest name
    console.log('\n2. Validation Error Handling:');
    const missingNameRes = await fetch(`${baseUrl}/api/restaurants/rest-blr-01/reservations`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        date: futureDateStr,
        timeSlot: '8:00 PM',
        partySize: 2,
        guestName: ''
      })
    });
    assert(missingNameRes.status === 400, 'Rejects reservation with missing guest name (HTTP 400)');
    const missingNameData = await missingNameRes.json();
    assert(missingNameData.error.includes('Guest name is required'), 'Returns user-friendly error message for missing name');

    // 3. Error handling: past date rejection
    const pastDateRes = await fetch(`${baseUrl}/api/restaurants/rest-blr-01/reservations`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        date: '2020-01-01',
        timeSlot: '8:00 PM',
        partySize: 2,
        guestName: 'Test Diner'
      })
    });
    assert(pastDateRes.status === 400, 'Rejects reservation with past date (HTTP 400)');
    const pastDateData = await pastDateRes.json();
    assert(pastDateData.error.includes('cannot be in the past'), 'Returns user-friendly error for past date');

    // 3.b Error handling: invalid party size (0 or less)
    const zeroPartyRes = await fetch(`${baseUrl}/api/restaurants/rest-blr-01/reservations`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        date: futureDateStr,
        timeSlot: '8:00 PM',
        partySize: 0,
        guestName: 'Test Diner'
      })
    });
    assert(zeroPartyRes.status === 400, 'Rejects reservation with party size 0 (HTTP 400)');
    const zeroPartyData = await zeroPartyRes.json();
    assert(zeroPartyData.error.includes('Party size must be at least 1 guest'), 'Returns user-friendly alert for party size 0');

    // 3.c Error handling: party size > 10
    const overPartyRes = await fetch(`${baseUrl}/api/restaurants/rest-blr-01/reservations`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        date: futureDateStr,
        timeSlot: '8:00 PM',
        partySize: 12,
        guestName: 'Test Diner'
      })
    });
    assert(overPartyRes.status === 400, 'Rejects reservation with party size > 10 (HTTP 400)');
    const overPartyData = await overPartyRes.json();
    assert(overPartyData.error.includes('Maximum online reservation size is 10 guests'), 'Returns user-friendly alert for party size > 10');

    // 4. Simulated capacity error handling
    console.log('\n3. Simulated Capacity & Graceful Error Handling:');
    const errorSimRes = await fetch(`${baseUrl}/api/restaurants/rest-blr-01/reservations`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        date: futureDateStr,
        timeSlot: '8:00 PM',
        partySize: 2,
        guestName: 'Test Diner',
        simulateError: true
      })
    });
    assert(errorSimRes.status === 503, 'Simulated capacity error returns HTTP 503');
    const errorSimData = await errorSimRes.json();
    assert(errorSimData.error.includes('peak capacity'), 'Returns clear, user-friendly explanation of peak capacity error');

    // 4.b Verify user reservation persistence
    const myReservationsRes = await fetch(`${baseUrl}/api/reservations`, {
      headers: authHeaders
    });
    assert(myReservationsRes.status === 200, 'GET /api/reservations returns HTTP 200 for authenticated user');
    const myReservations = await myReservationsRes.json();
    assert(Array.isArray(myReservations) && myReservations.length >= 1, 'Persisted reservation found in user account');
    assert(myReservations[0].restaurantId === 'rest-blr-01', 'Persisted reservation matches booked restaurant');

    // 5. Client API bookTable simulated fallback
    console.log('\n4. Client API bookTable Simulation:');
    const clientConfirmation = await api.bookTable({
      restaurantId: 'rest-blr-02',
      restaurantName: 'Sattvam Pure Vegetarian Fine Dining',
      date: futureDateStr,
      timeSlot: '8:30 PM',
      partySize: 2,
      guestName: 'Scholar Reviewer',
      guestEmail: 'scholar@example.com',
      guestPhone: '+91 99999 88888',
      seatingPreference: 'quiet'
    });
    assert(typeof clientConfirmation.confirmationCode === 'string', 'api.bookTable returns confirmation with valid code');
    assert(clientConfirmation.status === 'confirmed', 'api.bookTable returns status confirmed');
    assert(clientConfirmation.date === futureDateStr, 'api.bookTable includes selected date in confirmation');
    assert(clientConfirmation.timeSlot === '8:30 PM', 'api.bookTable includes selected time in confirmation');
    assert(clientConfirmation.partySize === 2, 'api.bookTable includes selected partySize in confirmation');
    assert(clientConfirmation.tableNumber.includes('Intimate Corner Booth'), 'Seating preference reflected in assigned table');

    // 5.b Client API party size validation error
    let zeroPartyClientCaught = false;
    try {
      await api.bookTable({
        restaurantId: 'rest-blr-02',
        restaurantName: 'Sattvam',
        date: futureDateStr,
        timeSlot: '8:30 PM',
        partySize: 0,
        guestName: 'Scholar Reviewer',
        guestEmail: 'scholar@example.com',
        guestPhone: '+91 99999 88888'
      });
    } catch (err: unknown) {
      zeroPartyClientCaught = true;
      assert((err as Error).message.includes('Party size must be at least 1 guest'), 'Client API rejects party size 0 with user-friendly error');
    }
    assert(zeroPartyClientCaught, 'api.bookTable throws error on partySize 0');

    // 6. Client API simulated error handling
    let clientErrorCaught = false;
    try {
      await api.bookTable({
        restaurantId: 'rest-blr-02',
        restaurantName: 'Sattvam Pure Vegetarian Fine Dining',
        date: futureDateStr,
        timeSlot: '8:30 PM',
        partySize: 2,
        guestName: 'Scholar Reviewer',
        guestEmail: 'scholar@example.com',
        guestPhone: '+91 99999 88888',
        simulateError: true
      });
    } catch (err: unknown) {
      clientErrorCaught = true;
      assert(
        (err as Error).message.includes('peak capacity') || (err as Error).message.includes('Unable to complete reservation'),
        'Client error captures user-friendly error message'
      );
    }
    assert(clientErrorCaught, 'api.bookTable throws error on simulated failure');

    // 7. Cancellation via api.cancelReservation
    console.log('\n7. Table Reservation Cancellation:');
    const cancelTarget = await api.bookTable({
      restaurantId: 'rest-blr-01',
      restaurantName: 'Truffles & Herbs Bistro',
      date: futureDateStr,
      timeSlot: '6:30 PM',
      partySize: 2,
      guestName: 'Cancel Test User',
      guestEmail: 'kiran413kiranmayee@gmail.com',
      guestPhone: '+91 98765 43210'
    });
    assert(!!cancelTarget.reservationId, 'Successfully booked reservation for cancellation test');

    const cancelResult = await api.cancelReservation(cancelTarget.reservationId);
    assert(cancelResult.success === true, 'api.cancelReservation returns success: true');

    const remainingReservations = await api.getUserReservations();
    const stillPresent = remainingReservations.some((r) => r.reservationId === cancelTarget.reservationId);
    assert(!stillPresent, 'Cancelled reservation is removed from user reservations list');

    // 8. Cancellation via confirmationCode fallback
    const cancelTarget2 = await api.bookTable({
      restaurantId: 'rest-blr-02',
      restaurantName: 'Sattvam',
      date: futureDateStr,
      timeSlot: '7:00 PM',
      partySize: 2,
      guestName: 'Cancel Test User 2',
      guestEmail: 'kiran413kiranmayee@gmail.com',
      guestPhone: '+91 98765 43210'
    });
    const cancelResult2 = await api.cancelReservation(cancelTarget2.confirmationCode);
    assert(cancelResult2.success === true, 'api.cancelReservation succeeds when passing confirmation code');

    console.log('\n======================================================');
    console.log(`  Table Reservation Tests: ${passed} Passed, ${failed} Failed`);
    console.log('======================================================\n');

    if (failed > 0) process.exit(1);
    process.exit(0);
  } finally {
    // Clean up test reservations
    if ((db as any).data.reservations) {
      (db as any).data.reservations = (db as any).data.reservations.filter((r: any) => r.guestPhone !== '+91 98765 43210');
    }
    server.close();
  }
}

runReservationTests().catch((e) => {
  console.error('Fatal test error:', e);
  process.exit(1);
});
