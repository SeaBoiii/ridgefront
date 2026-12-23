// Zero-server WebRTC DataChannel transport using compact copy/paste Offer & Answer codes.
// No backend or signaling server required: STUN gathers ICE candidates directly in the browser.

import { RULES_VERSION } from '../data.mjs';

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];
const OFFER_PREFIX = 'RFO:';
const ANSWER_PREFIX = 'RFA:';

function toB64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64Url(b64) {
  const pad = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const bin = atob(pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function waitForIce(pc, timeoutMs = 3500) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      pc.removeEventListener('icegatheringstatechange', onChange);
      resolve();
    };
    const onChange = () => {
      if (pc.iceGatheringState === 'complete') done();
    };
    const timer = setTimeout(done, timeoutMs);
    pc.addEventListener('icegatheringstatechange', onChange);
  });
}

function wrapChannel(pc, getChannel) {
  const listeners = [];
  const stateListeners = [];
  let dc = null;
  let openResolve;
  const ready = new Promise((r) => { openResolve = r; });

  const attach = (ch) => {
    dc = ch;
    ch.onopen = () => {
      openResolve();
      for (const fn of stateListeners) fn('open');
    };
    ch.onclose = () => {
      for (const fn of stateListeners) fn('closed');
    };
    ch.onerror = () => {
      for (const fn of stateListeners) fn('error');
    };
    ch.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        for (const fn of listeners) fn(msg);
      } catch { /* ignore malformed packet */ }
    };
  };
  if (getChannel) attach(getChannel);
  pc.onconnectionstatechange = () => {
    const st = pc.connectionState;
    if (st === 'failed' || st === 'disconnected' || st === 'closed') {
      for (const fn of stateListeners) fn(st);
    }
  };
  return {
    attach,
    ready,
    send(msg) {
      if (dc && dc.readyState === 'open') dc.send(JSON.stringify(msg));
    },
    onMessage(fn) {
      listeners.push(fn);
    },
    onState(fn) {
      stateListeners.push(fn);
    },
    close() {
      try { dc?.close(); } catch { /* ignore */ }
      try { pc.close(); } catch { /* ignore */ }
    },
  };
}

export function rtcAvailable() {
  return typeof RTCPeerConnection === 'function';
}

// Both devices play out the same battle from the same orders, so both must have the same rules.
export function checkRules(payload) {
  if ((payload?.rules ?? 2) !== RULES_VERSION) {
    throw new Error('Your friend has a different version of the game. Both reload the page, then start again with a new invite.');
  }
}

export async function createHostPeer(matchConfig) {
  if (!rtcAvailable()) throw new Error('WebRTC is not available in this browser');
  const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  const dc = pc.createDataChannel('ridgefront', { ordered: true });
  const transport = wrapChannel(pc, dc);
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  await waitForIce(pc);
  const offerCode = OFFER_PREFIX + toB64Url(JSON.stringify({ rules: RULES_VERSION, cfg: matchConfig, sdp: pc.localDescription.sdp }));

  return {
    offerCode,
    transport,
    async acceptAnswer(answerCode) {
      const clean = String(answerCode ?? '').trim();
      if (!clean.startsWith(ANSWER_PREFIX)) throw new Error('Invalid answer code (must start with RFA:)');
      const payload = JSON.parse(fromB64Url(clean.slice(ANSWER_PREFIX.length)));
      if (!payload?.sdp) throw new Error('Malformed answer code');
      checkRules(payload);
      await pc.setRemoteDescription({ type: 'answer', sdp: payload.sdp });
      return transport.ready;
    },
    close() {
      transport.close();
    },
  };
}

export async function createGuestPeer(offerCode) {
  if (!rtcAvailable()) throw new Error('WebRTC is not available in this browser');
  const clean = String(offerCode ?? '').trim();
  if (!clean.startsWith(OFFER_PREFIX)) throw new Error('Invalid invite code (must start with RFO:)');
  const payload = JSON.parse(fromB64Url(clean.slice(OFFER_PREFIX.length)));
  if (!payload?.sdp || !payload?.cfg) throw new Error('Malformed invite code');
  checkRules(payload);

  const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  const transport = wrapChannel(pc, null);
  pc.ondatachannel = (e) => transport.attach(e.channel);
  await pc.setRemoteDescription({ type: 'offer', sdp: payload.sdp });
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);
  await waitForIce(pc);
  const answerCode = ANSWER_PREFIX + toB64Url(JSON.stringify({ rules: RULES_VERSION, sdp: pc.localDescription.sdp }));

  return {
    matchConfig: payload.cfg,
    answerCode,
    transport,
    ready: transport.ready,
    close() {
      transport.close();
    },
  };
}
