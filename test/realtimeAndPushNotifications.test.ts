// Set test environment before importing server
process.env.NODE_ENV = 'test';
process.env.ADMIN_EMAIL = 'admin_realtime@smartdine.ai';
process.env.ADMIN_PASSWORD = 'AdminSecurePassword!123';

import http from 'node:http';
import { AddressInfo } from 'node:net';
import { app } from '../server.js';
import { db } from '../src/server/db.js';
import { notify } from '../src/server/services/notificationDeliveryService.js';
import { pushService } from '../src/server/services/pushService.js';
import { mailer } from '../src/server/services/mailer.js';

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

async function runRealtimeAndPushTests() {
  console.log('\n======================================================');
  console.log('  SmartDine AI: Realtime SSE & Web Push Notification Tests');
  console.log('======================================================\n');

  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // -----------------------------------------------------------------
    // 1. UNAUTHENTICATED ENDPOINT ACCESS CONTROLS (HTTP 401)
    // -----------------------------------------------------------------
    console.log('1. Unauthenticated Endpoint Access Controls (HTTP 401):');
    const unauthStream = await fetch(`${baseUrl}/api/realtime/stream`);
    assert(unauthStream.status === 401, 'GET /api/realtime/stream returns HTTP 401 for anonymous caller');

    const unauthPushSub = await fetch(`${baseUrl}/api/push/subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscription: {} })
    });
    assert(unauthPushSub.status === 401, 'POST /api/push/subscribe returns HTTP 401 for anonymous caller');

    const unauthNotifs = await fetch(`${baseUrl}/api/notifications`);
    assert(unauthNotifs.status === 401, 'GET /api/notifications returns HTTP 401 for anonymous caller');

    // -----------------------------------------------------------------
    // 2. VAPID PUBLIC KEY EXPOSURE & SECRETS SANITIZATION
    // -----------------------------------------------------------------
    console.log('\n2. VAPID Public Key & Security Sanity:');
    const vapidRes = await fetch(`${baseUrl}/api/push/vapid-public-key`);
    assert(vapidRes.status === 200, 'GET /api/push/vapid-public-key returns HTTP 200');
    const vapidData = await vapidRes.json();
    assert(typeof vapidData.publicKey === 'string' && vapidData.publicKey.length > 20, 'Returns non-empty VAPID public key');
    assert(vapidData.privateKey === undefined, 'VAPID private key is strictly NEVER exposed to client');

    // -----------------------------------------------------------------
    // 3. USER ONBOARDING & SESSION SETUP (USER A & USER B)
    // -----------------------------------------------------------------
    console.log('\n3. Dual-User Authentication & Session Setup:');
    const emailA = `diner_a_${Date.now()}@smartdine.ai`;
    const regResA = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Diner Alice', email: emailA, password: 'StrongPasswordAlice!123' })
    });
    const dataA = await regResA.json();
    const tokenA = dataA.token;
    const userA = dataA.user;
    assert(regResA.status === 201 && Boolean(tokenA), 'User Alice registered and session created');

    const emailB = `diner_b_${Date.now()}@smartdine.ai`;
    const regResB = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Diner Bob', email: emailB, password: 'StrongPasswordBob!123' })
    });
    const dataB = await regResB.json();
    const tokenB = dataB.token;
    const userB = dataB.user;
    assert(regResB.status === 201 && Boolean(tokenB), 'User Bob registered and session created');

    // -----------------------------------------------------------------
    // 4. SSE STREAM SUBSCRIPTION & REAL-TIME EVENT DELIVERY
    // -----------------------------------------------------------------
    console.log('\n4. Real-Time SSE Stream Delivery:');

    // Connect User A to SSE Stream using node http.get
    const eventsReceivedA: Array<{ event: string; data: any; id?: string }> = [];

    const sseReqA = http.get(
      `${baseUrl}/api/realtime/stream`,
      {
        headers: {
          Authorization: `Bearer ${tokenA}`,
          Accept: 'text/event-stream'
        }
      },
      (res) => {
        assert(res.statusCode === 200, 'User A connects to /api/realtime/stream with HTTP 200');
        assert(res.headers['content-type']?.includes('text/event-stream') === true, 'Stream Content-Type is text/event-stream');

        let buffer = '';
        res.on('data', (chunk) => {
          buffer += chunk.toString();
          const messages = buffer.split('\n\n');
          buffer = messages.pop() || '';

          for (const msg of messages) {
            if (!msg.trim()) continue;
            let event = 'message';
            let data: any = null;
            let id: string | undefined;

            for (const line of msg.split('\n')) {
              if (line.startsWith('event: ')) {
                event = line.replace('event: ', '').trim();
              } else if (line.startsWith('id: ')) {
                id = line.replace('id: ', '').trim();
              } else if (line.startsWith('data: ')) {
                try {
                  data = JSON.parse(line.replace('data: ', '').trim());
                } catch {
                  data = line.replace('data: ', '').trim();
                }
              }
            }
            eventsReceivedA.push({ event, data, id });
          }
        });
      }
    );
    sseReqA.on('error', () => {});

    // Wait for initial SSE connection & handshake ping
    for (let i = 0; i < 25; i++) {
      if (eventsReceivedA.some((e) => e.event === 'ping')) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    assert(eventsReceivedA.some((e) => e.event === 'ping'), 'User A receives initial keepalive ping from server');

    // -----------------------------------------------------------------
    // 5. ISOLATION CHECK: USER A CANNOT RECEIVE USER B EVENTS
    // -----------------------------------------------------------------
    console.log('\n5. Multi-User Isolation & Privacy Protection:');
    const initialEventsCountA = eventsReceivedA.length;

    // Trigger notification for User B
    await notify(userB.id, {
      type: 'food_suggestion',
      title: 'Bob Craving Alert',
      body: 'Famous Dum Biryani 200m from Bob'
    });

    await new Promise((r) => setTimeout(r, 300));
    const newEventsForA = eventsReceivedA.slice(initialEventsCountA);
    const leakedEvent = newEventsForA.find((e) => e.data?.title === 'Bob Craving Alert');
    assert(!leakedEvent, 'User A NEVER receives User B notifications (zero cross-talk)');

    // Trigger notification for User A
    const notifForA = await notify(userA.id, {
      type: 'reservation_update',
      title: 'Table Ready for Alice',
      body: 'Your table at Truffles is now confirmed.'
    });

    await new Promise((r) => setTimeout(r, 400));
    const aliceReceived = eventsReceivedA.find((e) => e.data?.title === 'Table Ready for Alice');
    assert(Boolean(aliceReceived), 'User A instantly receives their own notification over SSE');
    assert(aliceReceived?.event === 'notification.new', 'Event name is correctly formatted as notification.new');

    // -----------------------------------------------------------------
    // 6. MULTI-TAB SYNCHRONIZATION (READ & DISMISS)
    // -----------------------------------------------------------------
    console.log('\n6. Multi-Tab Real-Time Synchronization:');
    const markReadRes = await fetch(`${baseUrl}/api/notifications/${notifForA.id}/read`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` }
    });
    assert(markReadRes.status === 200, 'POST /api/notifications/:id/read returns HTTP 200');

    await new Promise((r) => setTimeout(r, 300));
    const readSyncEvent = eventsReceivedA.find((e) => e.event === 'notification.read' && e.data?.id === notifForA.id);
    assert(Boolean(readSyncEvent), 'Tab receives notification.read event to synchronize multi-tab state');

    // Mark all as read
    const markAllRes = await fetch(`${baseUrl}/api/notifications/read-all`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` }
    });
    assert(markAllRes.status === 200, 'POST /api/notifications/read-all returns HTTP 200');

    await new Promise((r) => setTimeout(r, 300));
    const readAllSyncEvent = eventsReceivedA.find((e) => e.event === 'notification.read_all');
    assert(Boolean(readAllSyncEvent), 'Tab receives notification.read_all event to synchronize unread count');

    // Clean up SSE client request A
    sseReqA.destroy();
    await new Promise((r) => setTimeout(r, 200));

    // -----------------------------------------------------------------
    // 7. OFFLINE QUEUING & LAST-EVENT-ID REPLAY
    // -----------------------------------------------------------------
    console.log('\n7. Offline Queuing & Last-Event-ID Missed Events Replay:');
    // Generate an offline notification while User A is not connected to SSE
    const offlineNotif = await notify(userA.id, {
      type: 'food_suggestion',
      title: 'Offline Filter Coffee Recommendation',
      body: 'Fresh South Indian Filter Coffee nearby.'
    });

    // Reconnect User A with Last-Event-ID parameter / header
    const replayedEvents: Array<{ event: string; data: any; id?: string }> = [];
    const replayReq = http.get(
      `${baseUrl}/api/realtime/stream?lastEventId=${encodeURIComponent(notifForA.id)}`,
      {
        headers: {
          Authorization: `Bearer ${tokenA}`,
          Accept: 'text/event-stream'
        }
      },
      (res) => {
        let buffer = '';
        res.on('data', (chunk) => {
          buffer += chunk.toString();
          const messages = buffer.split('\n\n');
          buffer = messages.pop() || '';
          for (const msg of messages) {
            for (const line of msg.split('\n')) {
              if (line.startsWith('data: ')) {
                try {
                  replayedEvents.push({ event: 'replayed', data: JSON.parse(line.replace('data: ', '').trim()) });
                } catch {}
              }
            }
          }
        });
        res.on('end', () => {
          if (replayedEvents.length === 0) {
            console.log('Replay ended with 0 events. Status:', res.statusCode, 'buffer:', buffer);
          }
        });
      }
    );
    replayReq.on('error', (err) => { console.error('Replay req error:', err); });

    // Wait for replay events to arrive
    for (let i = 0; i < 20; i++) {
      if (replayedEvents.some((e) => e.data?.id === offlineNotif.id)) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    const foundReplayed = replayedEvents.some((e) => e.data?.id === offlineNotif.id);
    assert(foundReplayed, 'Missed notifications queued while offline are replayed on reconnection');
    replayReq.destroy();
    await new Promise((r) => setTimeout(r, 100));

    // -----------------------------------------------------------------
    // 8. WEB PUSH SUBSCRIPTION & DELIVERY MANAGEMENT
    // -----------------------------------------------------------------
    console.log('\n8. Web Push Subscription & Remote Pruning:');
    const mockEndpoint = `https://fcm.googleapis.com/fcm/send/mock_token_${Date.now()}`;
    const subRes = await fetch(`${baseUrl}/api/push/subscribe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`
      },
      body: JSON.stringify({
        subscription: {
          endpoint: mockEndpoint,
          keys: {
            p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QT9t0448G3DghH_W2gGQ9sKwyJv507uS_',
            auth: 'tBHItJI5svbpez7KI4CCXg'
          }
        }
      })
    });
    assert(subRes.status === 200, 'POST /api/push/subscribe registers subscription');
    const subData = await subRes.json();
    assert(subData.success === true && Boolean(subData.subscriptionId), 'Subscription stored in DB with valid ID');

    // Test notification dispatch
    const testPushRes = await fetch(`${baseUrl}/api/push/test`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` }
    });
    assert(testPushRes.status === 200, 'POST /api/push/test exercises unified notification dispatch');

    // Unsubscribe push
    const unsubRes = await fetch(`${baseUrl}/api/push/unsubscribe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`
      },
      body: JSON.stringify({ endpoint: mockEndpoint })
    });
    assert(unsubRes.status === 200, 'POST /api/push/unsubscribe returns HTTP 200');

    // -----------------------------------------------------------------
    // 9. TWO-FACTOR AUTHENTICATION & EMAIL OTP FLOW
    // -----------------------------------------------------------------
    console.log('\n9. Two-Factor Authentication & Email OTP:');
    const toggle2faRes = await fetch(`${baseUrl}/api/auth/2fa/toggle`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`
      },
      body: JSON.stringify({ enabled: true })
    });
    assert(toggle2faRes.status === 200, 'POST /api/auth/2fa/toggle enables 2FA for user');

    // Next login should require 2FA OTP
    const login2faRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: emailA, password: 'StrongPasswordAlice!123' })
    });
    assert(login2faRes.status === 200, 'Login with 2FA enabled returns HTTP 200');
    const login2faData = await login2faRes.json();
    assert(login2faData.requires2FA === true, 'Login responds with requires2FA: true');
    assert(Boolean(login2faData.userId), 'Returns target userId for OTP step');

    // Check OTP dispatched to outbox
    const latestMail = mailer.getLatestEmailFor(emailA);
    assert(Boolean(latestMail && latestMail.type === 'otp' && latestMail.token), 'Verification code emailed to user');
    const validOtp = latestMail!.token!;

    // Verify with invalid code -> 400
    const failOtpRes = await fetch(`${baseUrl}/api/auth/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: userA.id, code: '000000' })
    });
    assert(failOtpRes.status === 400, 'Invalid OTP code is rejected with HTTP 400');

    // Verify with valid code -> 200 & session established
    const successOtpRes = await fetch(`${baseUrl}/api/auth/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: userA.id, code: validOtp })
    });
    assert(successOtpRes.status === 200, 'Valid 6-digit OTP completes login and returns HTTP 200');
    const otpSession = await successOtpRes.json();
    assert(Boolean(otpSession.token) && otpSession.user.id === userA.id, 'Session issued for 2FA authenticated user');

    // -----------------------------------------------------------------
    // 10. SESSION REVOCATION & STREAM CLOSE ON LOGOUT
    // -----------------------------------------------------------------
    console.log('\n10. Session Invalidation & Realtime Stream Revocation:');
    let streamClosed = false;

    const sseReqRevoke = http.get(
      `${baseUrl}/api/realtime/stream`,
      {
        headers: {
          Authorization: `Bearer ${otpSession.token}`,
          Accept: 'text/event-stream'
        }
      },
      (res) => {
        res.resume(); // consume data so 'end' and 'close' fire
        res.on('end', () => {
          streamClosed = true;
        });
        res.on('close', () => {
          streamClosed = true;
        });
      }
    );
    sseReqA.on('error', () => {});

    await new Promise((r) => setTimeout(r, 400));

    // Log out user
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${otpSession.token}` }
    });
    assert(logoutRes.status === 200, 'POST /api/auth/logout returns HTTP 200');

    await new Promise((r) => setTimeout(r, 600));
    assert(streamClosed, 'Logging out or revoking session immediately closes active SSE stream');
    sseReqRevoke.destroy();

  } finally {
    server.close();
  }

  console.log('\n======================================================');
  console.log(`  Realtime & Push Tests: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');

  if (failed > 0) process.exit(1);
}

runRealtimeAndPushTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
