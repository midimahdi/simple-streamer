/**
 * Zero-dependency YouTube Data API v3 integration using Node.js native fetch.
 * Handles OAuth2 token refresh, liveBroadcast creation, and permanent stream binding.
 */

const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const YT_API_BASE = 'https://youtube.googleapis.com/youtube/v3';

// In-memory token cache to prevent redundant OAuth refreshes within validity window
const tokenCache = new Map(); // refreshToken -> { accessToken, expiresAt }

/**
 * Mint a fresh Google OAuth2 access token using the provided or stored refresh token.
 *
 * @param {string} [customRefreshToken] User's refresh token from client localStorage
 */
export async function getAccessToken(customRefreshToken = null) {
  const refreshToken = customRefreshToken || process.env.YOUTUBE_REFRESH_TOKEN;
  const clientId = process.env.YOUTUBE_CLIENT_ID;
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET;

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error('Missing YouTube OAuth2 credentials. Please connect your YouTube channel in Settings.');
  }

  const now = Date.now();
  const cached = tokenCache.get(refreshToken);
  if (cached && now < cached.expiresAt - 60_000) {
    return cached.accessToken;
  }

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
  });

  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Google OAuth2 token refresh failed (${res.status}): ${errorText}`);
  }

  const data = await res.json();
  const accessToken = data.access_token;
  tokenCache.set(refreshToken, {
    accessToken,
    expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
  });
  return accessToken;
}

/**
 * Query YouTube for the channel title
 */
export async function fetchYouTubeChannel(token) {
  try {
    const res = await fetch(`${YT_API_BASE}/channels?part=snippet&mine=true`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return 'YouTube Channel';
    const data = await res.json();
    return data.items?.[0]?.snippet?.title || 'YouTube Channel';
  } catch (_) {
    return 'YouTube Channel';
  }
}

/**
 * Query YouTube for existing liveStreams
 */
export async function fetchYouTubeStreams(accessToken) {
  const res = await fetch(
    `${YT_API_BASE}/liveStreams?part=id,snippet,cdn&mine=true&maxResults=25`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    console.warn('Could not fetch YouTube streams:', errText);
    throw new Error(`YouTube API error (${res.status}): ${errText}`);
  }

  const data = await res.json();
  let streams = (data.items || []).map((item) => ({
    id: item.id,
    title: item.snippet?.title || 'Default Stream',
    resolution: item.cdn?.resolution || '1080p',
    streamName: item.cdn?.ingestionInfo?.streamName || '',
    ingestionAddress: item.cdn?.ingestionInfo?.ingestionAddress || 'rtmp://a.rtmp.youtube.com/live2',
  }));

  // If no streams exist on the channel, automatically create a permanent default stream
  if (streams.length === 0) {
    try {
      const createRes = await fetch(`${YT_API_BASE}/liveStreams?part=snippet,cdn`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          snippet: {
            title: 'Simple Streamer (Permanent 1080p)',
            description: 'Permanent RTMP stream key created automatically by Simple Streamer',
          },
          cdn: {
            frameRate: 'variable',
            ingestionType: 'rtmp',
            resolution: 'variable',
          },
        }),
      });
      if (createRes.ok) {
        const created = await createRes.json();
        streams.push({
          id: created.id,
          title: created.snippet?.title || 'Simple Streamer (Permanent 1080p)',
          resolution: created.cdn?.resolution || '1080p',
          streamName: created.cdn?.ingestionInfo?.streamName || '',
          ingestionAddress: created.cdn?.ingestionInfo?.ingestionAddress || 'rtmp://a.rtmp.youtube.com/live2',
        });
        console.log('✓ Auto-created permanent YouTube liveStream:', created.id);
      } else {
        const createErrText = await createRes.text();
        console.warn('Failed to auto-create YouTube liveStream:', createErrText);
      }
    } catch (createErr) {
      console.warn('Could not auto-create permanent stream:', createErr.message);
    }
  }

  return streams;
}

/**
 * Creates a YouTube liveBroadcast resource and binds it to the permanent liveStream ID.
 *
 * @param {Object} params
 * @param {string} params.title Broadcast title
 * @param {string} params.description Broadcast description
 * @param {string} [params.refreshToken] User refresh token
 * @param {string} [params.streamId] Permanent YouTube liveStream ID
 * @param {string} [params.privacyStatus] 'public' | 'unlisted' | 'private'
 * @returns {Promise<{ broadcastId: string, watchUrl: string }>}
 */
export async function createYouTubeBroadcast({
  title,
  description,
  refreshToken,
  streamId = process.env.YOUTUBE_STREAM_ID,
  privacyStatus = process.env.YOUTUBE_PRIVACY_STATUS || 'public',
}) {
  if (!streamId) {
    throw new Error('Missing YouTube streamId. Permanent stream ID must be configured in Settings.');
  }

  const token = await getAccessToken(refreshToken);

  // 0. Pre-flight: close any leftover active broadcast still bound to this streamId
  // (protects against power cuts or OBS crashes when enableAutoStop is false; 2.5s timeout so Go Live stays fast)
  try {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 2500);
    const activeRes = await fetch(
      `${YT_API_BASE}/liveBroadcasts?broadcastStatus=active&part=id,contentDetails`,
      { headers: { Authorization: `Bearer ${token}` }, signal: ctrl.signal }
    );
    clearTimeout(tid);
    if (activeRes.ok) {
      const activeData = await activeRes.json();
      const stale = (activeData.items || []).filter(
        (b) => b.contentDetails?.boundStreamId === streamId
      );
      if (stale.length > 0) {
        await Promise.all(
          stale.map((b) => {
            console.log(`[YouTube] Closing stale active broadcast ${b.id} bound to ${streamId} before starting new broadcast.`);
            return endYouTubeBroadcast(b.id, refreshToken);
          })
        );
      }
    }
  } catch (cleanupErr) {
    console.warn(`[YouTube] Non-fatal stale active broadcast check error: ${cleanupErr.message}`);
  }

  // 1. Create liveBroadcast resource
  // AutoStart & AutoStop ensure YouTube publishes when OBS sends RTMP and ends when OBS stops.
  const insertUrl = `${YT_API_BASE}/liveBroadcasts?part=snippet,status,contentDetails`;
  const insertPayload = {
    snippet: {
      title: title.slice(0, 100), // YouTube title max limit is 100 chars
      description: description || '',
      scheduledStartTime: new Date().toISOString(),
    },
    status: {
      privacyStatus,
      selfDeclaredMadeForKids: false,
    },
    contentDetails: {
      enableAutoStart: true,
      // Keep AutoStop disabled so brief Wi-Fi/ISP RTMP drops never permanently terminate
      // the broadcast or cause OBS reconnect to spawn an unmanaged stream with old metadata.
      // Teardown is handled explicitly via /end-live -> endYouTubeBroadcast().
      enableAutoStop: false,
      recordFromStart: true,
    },
  };

  const insertRes = await fetch(insertUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(insertPayload),
  });

  if (!insertRes.ok) {
    const errText = await insertRes.text();
    throw new Error(`YouTube liveBroadcasts.insert failed (${insertRes.status}): ${errText}`);
  }

  const broadcastData = await insertRes.json();
  const broadcastId = broadcastData.id;

  // 2. Bind the newly created liveBroadcast to the permanent liveStream ingestion ID
  const bindUrl = `${YT_API_BASE}/liveBroadcasts/bind?id=${broadcastId}&streamId=${encodeURIComponent(streamId)}&part=id,contentDetails`;
  const bindRes = await fetch(bindUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });

  if (!bindRes.ok) {
    const bindErrText = await bindRes.text();
    throw new Error(`YouTube liveBroadcasts.bind failed (${bindRes.status}): ${bindErrText}`);
  }

  return {
    broadcastId,
    watchUrl: `https://youtube.com/watch?v=${broadcastId}`,
  };
}

/**
 * Force-terminates a YouTube liveBroadcast across all lifecycle states.
 * Handles YouTube Data API v3 state machine quirks:
 * - live -> transition(complete) succeeds immediately
 * - complete / redundantTransition -> already ended (ok: true)
 * - liveStarting / testStarting / testing -> retries transition(complete) after 3s (up to 3x);
 *   if still unstarted (testing/testStarting) after retries, deletes the broadcast so it doesn't linger
 * - ready / created (never went live) -> deletes the unstarted broadcast
 */
export async function endYouTubeBroadcast(broadcastId, refreshToken, opts = {}) {
  if (!broadcastId) return { ok: false, error: 'No broadcastId provided' };

  const retryDelayMs = typeof opts.retryDelayMs === 'number' ? opts.retryDelayMs : 3000;
  const maxRetries = typeof opts.maxRetries === 'number' ? opts.maxRetries : 3;
  const fetchFn = opts.fetchImpl || fetch;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  try {
    const token = opts.accessToken || (await getAccessToken(refreshToken));
    const transitionUrl = `${YT_API_BASE}/liveBroadcasts/transition?broadcastStatus=complete&id=${encodeURIComponent(broadcastId)}&part=id,status`;
    const statusUrl = `${YT_API_BASE}/liveBroadcasts?part=status&id=${encodeURIComponent(broadcastId)}`;
    const deleteUrl = `${YT_API_BASE}/liveBroadcasts?id=${encodeURIComponent(broadcastId)}`;

    const tryComplete = async () => {
      const res = await fetchFn(transitionUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });
      if (res.ok) return { ok: true, action: 'completed' };
      const errText = await res.text();
      if (res.status === 403 && errText.includes('redundantTransition')) {
        return { ok: true, alreadyComplete: true };
      }
      if (res.status === 404) {
        return { ok: true, notFound: true };
      }
      return {
        ok: false,
        status: res.status,
        invalidTransition: res.status === 403 && errText.includes('invalidTransition'),
        error: errText,
      };
    };

    const tryDelete = async (lifeCycleStatus) => {
      const delRes = await fetchFn(deleteUrl, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (delRes.ok || delRes.status === 404) {
        console.log(`[YouTube] Deleted unstarted broadcast ${broadcastId} (state=${lifeCycleStatus}).`);
        return { ok: true, deleted: true, lifeCycleStatus };
      }
      const delErr = await delRes.text();
      console.warn(`[YouTube] Failed deleting unstarted broadcast ${broadcastId} (${delRes.status}): ${delErr}`);
      return { ok: false, error: delErr, lifeCycleStatus };
    };

    const getLifeCycle = async () => {
      const sRes = await fetchFn(statusUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!sRes.ok) return null;
      const sData = await sRes.json();
      const item = sData.items?.[0];
      if (!item) return 'NOT_FOUND';
      return item.status?.lifeCycleStatus || null;
    };

    // Attempt 1: direct transition to complete
    let result = await tryComplete();
    if (result.ok) return result;

    if (!result.invalidTransition) {
      console.warn(`[YouTube] Broadcast ${broadcastId} transition complete notice (${result.status}): ${result.error}`);
      return { ok: false, error: result.error };
    }

    // Handle 403 invalidTransition by inspecting actual YouTube lifecycle state
    let lastLifeCycle = null;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      lastLifeCycle = await getLifeCycle();
      console.log(`[YouTube] Broadcast ${broadcastId} invalidTransition check #${attempt}: lifeCycleStatus=${lastLifeCycle}`);

      if (lastLifeCycle === 'NOT_FOUND') {
        return { ok: true, notFound: true };
      }
      if (lastLifeCycle === 'complete' || lastLifeCycle === 'revoked') {
        return { ok: true, alreadyComplete: true, lifeCycleStatus: lastLifeCycle };
      }
      if (lastLifeCycle === 'ready' || lastLifeCycle === 'created') {
        return await tryDelete(lastLifeCycle);
      }

      // liveStarting / testStarting / testing / live: wait briefly and retry transition=complete
      if (retryDelayMs > 0) await sleep(retryDelayMs);
      result = await tryComplete();
      if (result.ok) {
        console.log(`[YouTube] Broadcast ${broadcastId} ended cleanly on retry #${attempt}.`);
        return { ...result, retries: attempt };
      }
      if (!result.invalidTransition) {
        console.warn(`[YouTube] Broadcast ${broadcastId} retry #${attempt} failed (${result.status}): ${result.error}`);
        return { ok: false, error: result.error };
      }
    }

    // Final check: if still stuck in an unstarted state (ready/created/testing/testStarting), delete it so it doesn't linger
    const finalLifeCycle = await getLifeCycle();
    if (finalLifeCycle === 'complete' || finalLifeCycle === 'revoked' || finalLifeCycle === 'NOT_FOUND') {
      return { ok: true, alreadyComplete: true, lifeCycleStatus: finalLifeCycle };
    }
    if (finalLifeCycle === 'ready' || finalLifeCycle === 'created' || finalLifeCycle === 'testing' || finalLifeCycle === 'testStarting') {
      return await tryDelete(finalLifeCycle);
    }

    console.warn(`[YouTube] Broadcast ${broadcastId} remained in state=${finalLifeCycle} after ${maxRetries} retries.`);
    return { ok: false, error: result.error, lifeCycleStatus: finalLifeCycle };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

/**
 * Query real-time status of a YouTube liveBroadcast.
 *
 * @param {string} broadcastId
 * @param {string} [refreshToken]
 * @returns {Promise<{ isLive: boolean, status: string, lifeCycleStatus?: string, error?: string }>}
 */
export async function getYouTubeBroadcastStatus(broadcastId, refreshToken) {
  if (!broadcastId) {
    return { isLive: false, status: 'OFFLINE' };
  }

  try {
    const token = await getAccessToken(refreshToken);
    const url = `${YT_API_BASE}/liveBroadcasts?part=status&id=${encodeURIComponent(broadcastId)}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!res.ok) {
      const err = await res.text();
      return { isLive: false, status: 'UNKNOWN', error: err };
    }

    const data = await res.json();
    const item = data.items?.[0];
    if (!item) {
      return { isLive: false, status: 'NOT_FOUND' };
    }

    const lifeCycle = item.status?.lifeCycleStatus; // 'created', 'ready', 'liveStarting', 'live', 'complete'
    const isLive = lifeCycle === 'live' || lifeCycle === 'liveStarting' || lifeCycle === 'testing' || lifeCycle === 'ready';

    return {
      isLive,
      status: lifeCycle || 'UNKNOWN',
      lifeCycleStatus: lifeCycle,
    };
  } catch (err) {
    return { isLive: false, status: 'ERROR', error: err.message };
  }
}

/**
 * Reconciles YouTube liveBroadcast metadata (title/description).
 * Reads current state with 1 quota unit; only issues a 50-unit update if mismatched.
 */
export async function reconcileYouTubeMetadata({ broadcastId, title, description, refreshToken }) {
  if (!broadcastId || !refreshToken) return { ok: false, error: 'Missing broadcastId or refreshToken' };

  try {
    const token = await getAccessToken(refreshToken);
    const getUrl = `${YT_API_BASE}/liveBroadcasts?part=snippet&id=${encodeURIComponent(broadcastId)}`;
    const res = await fetch(getUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!res.ok) {
      const errText = await res.text();
      return { ok: false, error: errText };
    }

    const data = await res.json();
    const current = data.items?.[0]?.snippet;
    if (!current) return { ok: false, error: 'Broadcast not found' };

    const targetTitle = (title || '').slice(0, 100);
    const targetDesc = description || '';

    if (current.title === targetTitle && (current.description || '') === targetDesc) {
      return { ok: true, matched: true };
    }

    console.log(`[Watchdog] YouTube title discrepancy detected. Updating from "${current.title}" to "${targetTitle}"`);
    const updateRes = await fetch(`${YT_API_BASE}/liveBroadcasts?part=snippet`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        id: broadcastId,
        snippet: {
          title: targetTitle,
          description: targetDesc,
          scheduledStartTime: current.scheduledStartTime || new Date().toISOString(),
        },
      }),
    });

    if (!updateRes.ok) {
      const updateErr = await updateRes.text();
      return { ok: false, error: updateErr };
    }

    return { ok: true, patched: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

/**
 * Test validation of a YouTube channel, refresh token, and stream key.
 *
 * @param {Object} params
 * @param {string} params.refreshToken
 * @param {string} [params.streamId]
 * @returns {Promise<{ valid: boolean, channelName?: string, streamId?: string, streamName?: string, ingestionAddress?: string, streams?: Array, error?: string }>}
 */
export async function validateYouTubeChannel({ refreshToken, streamId, streamKey, channelName }) {
  if (streamKey && !refreshToken) {
    return {
      valid: true,
      channelName: channelName || 'YouTube Live',
      serverUrl: 'rtmp://a.rtmp.youtube.com/live2',
      streamKey,
    };
  }

  if (!refreshToken) {
    return { valid: false, error: 'Missing YouTube refresh token.' };
  }

  try {
    const token = await getAccessToken(refreshToken);

    // 1. Fetch channel name
    const channelName = await fetchYouTubeChannel(token);

    // 2. Fetch streams
    const streams = await fetchYouTubeStreams(token);

    if (!streams || streams.length === 0) {
      return {
        valid: false,
        channelName,
        error: 'No RTMP stream keys found on this YouTube channel. Create a default stream in YouTube Studio first.',
      };
    }

    const matchedStream = streamId ? streams.find((s) => s.id === streamId) : streams[0];

    return {
      valid: true,
      channelName,
      streamId: matchedStream?.id || streams[0].id,
      streamName: matchedStream?.streamName || streams[0].streamName,
      ingestionAddress: matchedStream?.ingestionAddress || streams[0].ingestionAddress,
      streams,
    };
  } catch (err) {
    return { valid: false, error: err.message };
  }
}

/**
 * Uploads a custom thumbnail to an active YouTube broadcast video.
 * Handles intermediate features phone verification failures non-fatally.
 *
 * @param {Object} params
 * @param {string} [params.refreshToken]
 * @param {string} [params.accessToken]
 * @param {string} params.videoId
 * @param {Buffer} params.imageBuffer
 * @param {string} [params.mimeType='image/jpeg']
 * @returns {Promise<{ ok: boolean, data?: object, skipped?: boolean, reason?: string, error?: string }>}
 */
export async function setYouTubeThumbnail({
  refreshToken = null,
  accessToken = null,
  videoId,
  imageBuffer,
  mimeType = 'image/jpeg',
}) {
  if (!videoId) {
    return { ok: false, error: 'Missing videoId for YouTube thumbnail.' };
  }
  if (!imageBuffer) {
    return { ok: false, error: 'Missing imageBuffer for YouTube thumbnail.' };
  }

  try {
    const token = accessToken || (await getAccessToken(refreshToken));
    const uploadUrl = `https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(videoId)}&uploadType=media`;

    const res = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': mimeType,
        'Content-Length': String(imageBuffer.length),
      },
      body: imageBuffer,
    });

    if (!res.ok) {
      const errText = await res.text();
      // Detect unverified phone requirement (intermediate features)
      if (res.status === 403 && (errText.includes('thumbnailNotPermitted') || errText.includes('intermediateFeatures'))) {
        return {
          ok: false,
          skipped: true,
          reason: 'unverified_channel',
          error: 'YouTube channel requires phone verification in YouTube Studio settings to upload custom thumbnails.',
        };
      }
      return { ok: false, error: `YouTube thumbnail upload failed (${res.status}): ${errText}` };
    }

    const data = await res.json();
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}


