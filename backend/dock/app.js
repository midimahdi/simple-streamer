import { ObsWebSocketClient } from './obs-client.js';
import { t, setLanguage, getLanguage, I18N } from './locales.js';

// Platform SVG Icons (Clean & Scalable)
const PLATFORM_ICONS = {
  youtube: `<svg class="platform-svg yt" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>`,
  facebook: `<svg class="platform-svg fb" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>`,
  twitch: `<svg class="platform-svg twitch" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M2.149 0l-1.612 4.119v16.8h5.9v3.081h3.081l3.08-3.081h4.632l6.219-6.219V0H2.149zm19.231 13.638l-3.693 3.693h-5.228l-3.081 3.081v-3.081H4.632V2.149h16.748v11.489zm-4.632-6.529h-2.149v5.901h2.149V7.109zm-5.9 0H8.699v5.901h2.149V7.109z"/></svg>`,
  kick: `<svg class="platform-svg kick" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M1.333 0h7.62v7.619h3.809V3.81h3.81V0h7.618v11.429h-3.81v3.809h3.81V24h-7.619v-3.81h-3.81v-3.809H8.952V24H1.333V0z"/></svg>`,
  custom: `<svg class="platform-svg custom" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>`,
};

const DEFAULT_CLOUD_BACKEND = 'https://simple-streamer.bdjlmn.com';
function resolveBackendUrl() {
  const custom = localStorage.getItem('obs_orchestrator_backend_url');
  if (custom && !custom.includes('45455') && !custom.includes('127.0.0.1') && !custom.includes('localhost') && !custom.includes('192.168.')) {
    return custom;
  }
  if (custom) {
    try { localStorage.removeItem('obs_orchestrator_backend_url'); } catch (_) {}
  }
  if (window.location.origin && window.location.origin.includes('simple-streamer.bdjlmn.com')) {
    return window.location.origin;
  }
  return DEFAULT_CLOUD_BACKEND;
}

// Application State
const state = {
  obs: new ObsWebSocketClient(),
  isStreaming: false,
  isRecording: false,
  isPreparing: false,
  isEnding: false,
  isManagedStream: false,
  isExternalStream: false,
  ephemeralThumbnailBase64: null, // Strictly in-memory, never saved to localStorage (cleared on Go Live)
  timerInterval: null,
  metricsInterval: null,
  streamStartTime: null,
  destinations: [], // Configured destinations list
  activeBroadcast: {
    title: '',
    destinations: [], // Resolved active destinations with streaming status
  },
  lastCloudPoll: 0,
  reconnectTimer: null,
  reconnectAttempts: 0,
  config: {
    obsUrl: localStorage.getItem('obs_orchestrator_ws_url') || 'ws://127.0.0.1:4455',
    obsPass: localStorage.getItem('obs_orchestrator_ws_pass') || '',
    backendUrl: resolveBackendUrl(),
    apiKey: localStorage.getItem('obs_orchestrator_api_key') || '',
  },
  proOffer: {
    dealActive: true,
    ctaLabel: 'Claim Lifetime Pass ($10) ↗',
    alertCtaLabel: 'LIFETIME PASS ($10) ↗',
    paymentUrl: 'https://buy.stripe.com/9B6cN59bg8tVcQI1XS5EY03',
    expiresAt: null,
  },
  discoveryCallback: null,
  sessionPin: localStorage.getItem('simple_streamer_pin') || (() => {
    const p = Math.floor(1000 + Math.random() * 9000).toString();
    localStorage.setItem('simple_streamer_pin', p);
    return p;
  })(),
  remoteQr: null,
};

// DOM References
const el = {
  statusBadge: document.getElementById('statusBadge'),
  toggleDiagBtn: document.getElementById('toggleDiagBtn'),
  toggleRemoteBtn: document.getElementById('toggleRemoteBtn'),
  brandHeader: document.getElementById('brandHeader'),
  brandTitle: document.getElementById('brandTitle'),
  brandSub: document.getElementById('brandSub'),
  dockMain: document.getElementById('dockMain'),
  dockFooter: document.getElementById('dockFooter'),
  actionContainer: document.querySelector('.action-container'),
  actionBtnIcon: document.getElementById('actionBtnIcon'),
  btnQuickManageDest: document.getElementById('btnQuickManageDest'),
  alertBox: document.getElementById('alertBox'),
  destAlertSlot: document.getElementById('destAlertSlot'),
  alertCloseBtn: document.getElementById('alertCloseBtn'),
  alertTitle: document.getElementById('alertTitle'),
  alertMsg: document.getElementById('alertMsg'),
  alertActions: document.getElementById('alertActions'),
  updateBanner: document.getElementById('updateBanner'),
  updateBannerText: document.getElementById('updateBannerText'),
  btnDownloadUpdate: document.getElementById('btnDownloadUpdate'),
  btnCloseUpdateBanner: document.getElementById('btnCloseUpdateBanner'),
  bridgeOfflineBanner: document.getElementById('bridgeOfflineBanner'),
  btnRetryBridge: document.getElementById('btnRetryBridge'),
  btnReinstallBridge: document.getElementById('btnReinstallBridge'),
  liveContainer: document.getElementById('liveContainer'),
  liveHeader: document.getElementById('liveHeader'),
  liveTimer: document.getElementById('liveTimer'),
  platformLiveGrid: document.getElementById('platformLiveGrid'),
  metricBitrate: document.getElementById('metricBitrate'),
  metricFps: document.getElementById('metricFps'),
  metricDropped: document.getElementById('metricDropped'),
  metricRecord: document.getElementById('metricRecord'),
  inputGroup: document.getElementById('inputGroup'),
  lessonTitle: document.getElementById('lessonTitle'),
  lessonDescription: document.getElementById('lessonDescription'),
  titleCounter: document.getElementById('titleCounter'),
  descCounter: document.getElementById('descCounter'),
  templateSelector: document.getElementById('presetPickerWrap'),
  presetPickerWrap: document.getElementById('presetPickerWrap'),
  presetTriggerBtn: document.getElementById('presetTriggerBtn'),
  presetTriggerLabel: document.getElementById('presetTriggerLabel'),
  presetDirtyBadge: document.getElementById('presetDirtyBadge'),
  presetPopover: document.getElementById('presetPopover'),
  presetList: document.getElementById('presetList'),
  btnPresetUpdateActive: document.getElementById('btnPresetUpdateActive'),
  btnPresetUpdateActiveText: document.getElementById('btnPresetUpdateActiveText'),
  btnPresetShowCreate: document.getElementById('btnPresetShowCreate'),
  presetCreateForm: document.getElementById('presetCreateForm'),
  presetNameInput: document.getElementById('presetNameInput'),
  btnPresetConfirmCreate: document.getElementById('btnPresetConfirmCreate'),
  btnPresetCancelCreate: document.getElementById('btnPresetCancelCreate'),
  thumbnailInput: document.getElementById('thumbnailInput'),
  thumbnailDropzone: document.getElementById('thumbnailDropzone'),
  thumbnailPrompt: document.getElementById('thumbnailPrompt'),
  thumbnailPreviewContainer: document.getElementById('thumbnailPreviewContainer'),
  thumbnailImgPreview: document.getElementById('thumbnailImgPreview'),
  thumbnailClearBtn: document.getElementById('thumbnailClearBtn'),
  actionBtn: document.getElementById('actionBtn'),
  actionBtnText: document.getElementById('actionBtnText'),
  diagPanel: document.getElementById('diagPanel'),
  langSelector: document.getElementById('langSelector'),

  // Elgato-Style Navigation & Views
  viewBroadcast: document.getElementById('viewBroadcast'),
  viewSettings: document.getElementById('viewSettings'),
  settingsLiveBar: document.getElementById('settingsLiveBar'),
  settingsLiveTimer: document.getElementById('settingsLiveTimer'),
  settingsMenu: document.getElementById('settingsMenu'),
  btnMenuDestinations: document.getElementById('btnMenuDestinations'),
  btnMenuRemote: document.getElementById('btnMenuRemote'),
  btnMenuAccount: document.getElementById('btnMenuAccount'),
  btnMenuGeneral: document.getElementById('btnMenuGeneral'),
  subpageDestinations: document.getElementById('subpageDestinations'),
  subpageRemote: document.getElementById('subpageRemote'),
  subpageAccount: document.getElementById('subpageAccount'),
  subpageGeneral: document.getElementById('subpageGeneral'),
  destLockedNotice: document.getElementById('destLockedNotice'),
  settingsDestCountSub: document.getElementById('settingsDestCountSub'),
  settingsAccountPlanSub: document.getElementById('settingsAccountPlanSub'),
  settingsAccountBadge: document.getElementById('settingsAccountBadge'),
  obsWsStatusBadge: document.getElementById('obsWsStatusBadge'),
  obsWsEndpointDisplay: document.getElementById('obsWsEndpointDisplay'),
  btnReconnectObsSettings: document.getElementById('btnReconnectObsSettings'),
  btnResetLocalData: document.getElementById('btnResetLocalData'),
  btnOpenUninstaller: document.getElementById('btnOpenUninstaller'),
  uninstallFallbackHint: document.getElementById('uninstallFallbackHint'),

  // Account & License UI
  btnHeaderAccount: document.getElementById('btnHeaderAccount'),
  accountCard: document.getElementById('accountCard'),
  accountBadge: document.getElementById('accountBadge'),
  accountInfo: document.getElementById('accountInfo'),
  accountActions: document.getElementById('accountActions'),
  btnSignInAccount: document.getElementById('btnSignInAccount'),
  btnLinkToken: document.getElementById('btnLinkToken'),

  // Remote Panel UI
  remotePanel: document.getElementById('remotePanel'),
  remoteQrContainer: document.getElementById('remoteQrContainer'),
  remoteUrlDisplay: document.getElementById('remoteUrlDisplay'),
  remoteMdnsDisplay: document.getElementById('remoteMdnsDisplay'),
  remotePinDisplay: document.getElementById('remotePinDisplay'),
  btnCopyRemoteUrl: document.getElementById('btnCopyRemoteUrl'),

  // Multi-destination UI
  destinationsPills: document.getElementById('destinationsPills'),
  destinationsList: document.getElementById('destinationsList'),
  btnToggleAddPlatforms: document.getElementById('btnToggleAddPlatforms'),
  addPlatformsGrid: document.getElementById('addPlatformsGrid'),

  // Discovery Card
  discoveryCard: document.getElementById('discoveryCard'),
  discoveryTitle: document.getElementById('discoveryTitle'),
  discoveryBody: document.getElementById('discoveryBody'),
  btnConfirmDiscovery: document.getElementById('btnConfirmDiscovery'),
  btnCancelDiscovery: document.getElementById('btnCancelDiscovery'),
  btnCloseDiscovery: document.getElementById('btnCloseDiscovery'),

  // Platform Add Buttons
  btnAddYt: document.getElementById('btnAddYt'),
  btnAddFb: document.getElementById('btnAddFb'),
  btnAddTwitch: document.getElementById('btnAddTwitch'),
  btnAddKick: document.getElementById('btnAddKick'),
  btnAddCustomRtmp: document.getElementById('btnAddCustomRtmp'),

  // Mid-Stream Live Metadata Update Action Bar
  liveMetadataUpdateBar: document.getElementById('liveMetadataUpdateBar'),
  btnUpdateLiveMetadata: document.getElementById('btnUpdateLiveMetadata'),
  btnUpdateLiveMetadataText: document.getElementById('btnUpdateLiveMetadataText'),
  btnRevertLiveMetadata: document.getElementById('btnRevertLiveMetadata'),
};

/**
 * Log message to console and diagnostics
 */
function logDiag(msg) {
  const ts = new Date().toLocaleTimeString();
  const line = `[${ts}] ${msg}`;
  console.log(line);
}

/**
 * Update Main Action Button state based on OBS connection & system readiness
 */
let localBridgeOnline = null;
let obsPluginLoaded = null;

async function checkObsPluginLoaded() {
  if (!state.obs.isConnected) return obsPluginLoaded;
  try {
    const res = await state.obs.call('GetHotkeyList');
    const hotkeys = Array.isArray(res?.hotkeys) ? res.hotkeys : [];
    const loaded = hotkeys.includes('simple_streamer.sync_outputs');
    const prev = obsPluginLoaded;
    obsPluginLoaded = loaded;
    if (prev !== loaded) {
      if (!loaded) {
        logDiag('OBS native multi-output plugin (simple-streamer) is NOT loaded in OBS. Secondary platforms will not stream.');
      } else if (prev === false) {
        logDiag('OBS native multi-output plugin detected.');
      }
    }
    return loaded;
  } catch (_) {
    return obsPluginLoaded;
  }
}

function updateBridgeHealthBanner() {
  if (!el.bridgeOfflineBanner) return;
  const enabledCount = (state.destinations || []).filter((d) => d.enabled).length;
  const bridgeDown = localBridgeOnline === false && enabledCount > 1;
  const pluginMissing = !bridgeDown && state.obs.isConnected && obsPluginLoaded === false && enabledCount > 1;
  const shouldWarn = bridgeDown || pluginMissing;

  const textEl = document.getElementById('bridgeOfflineBannerText');
  if (textEl) {
    if (bridgeDown) {
      textEl.innerHTML = '<strong>Local Bridge offline</strong> — secondary platforms won\'t stream.';
    } else if (pluginMissing) {
      textEl.innerHTML = '<strong>OBS Plugin not loaded</strong> — secondary platforms won\'t stream.';
    }
  }
  if (el.btnReinstallBridge) {
    const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
    el.btnReinstallBridge.href = isMac
      ? 'https://github.com/midimahdi/simple-streamer/releases/latest/download/SimpleStreamer-Setup.dmg'
      : 'https://github.com/midimahdi/simple-streamer/releases/latest/download/SimpleStreamer-Setup.exe';
  }
  el.bridgeOfflineBanner.style.display = shouldWarn ? 'flex' : 'none';
}

async function checkLocalBridgeHealth(isManual = false) {
  if (isManual && el.btnRetryBridge) {
    el.btnRetryBridge.disabled = true;
    el.btnRetryBridge.textContent = '...';
  }
  let alive = false;
  try {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 1500);
    const res = await fetch('http://127.0.0.1:45455/remote-config', { mode: 'cors', signal: ctrl.signal });
    clearTimeout(tid);
    alive = res.ok;
  } catch (_) {}

  const prev = localBridgeOnline;
  localBridgeOnline = alive;

  if (state.obs.isConnected) {
    await checkObsPluginLoaded();
  }
  updateBridgeHealthBanner();

  if (prev !== alive) {
    if (!alive) {
      logDiag('Local bridge (127.0.0.1:45455) is offline. Secondary destinations require the bridge to run.');
    } else if (prev === false) {
      logDiag('Local bridge (127.0.0.1:45455) reconnected.');
    }
  }

  if (isManual && el.btnRetryBridge) {
    el.btnRetryBridge.disabled = false;
    el.btnRetryBridge.textContent = 'Retry';
  }
  return alive;
}

const UI_ICONS = {
  settings: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>`,
  close: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`,
  back: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>`,
  play: `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>`,
  stop: `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"></rect></svg>`,
  check: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>`,
  trash: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>`,
  radio: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3"></circle><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49"></path></svg>`,
};

function setActionBtnIcon(iconKey) {
  if (!el.actionBtnIcon) return;
  if (!iconKey || !UI_ICONS[iconKey]) {
    el.actionBtnIcon.style.display = 'none';
    el.actionBtnIcon.innerHTML = '';
  } else {
    el.actionBtnIcon.style.display = 'inline-flex';
    el.actionBtnIcon.innerHTML = UI_ICONS[iconKey];
  }
}

let pendingEndStreamConfirm = false;
let pendingEndStreamTimer = null;

function resetEndStreamConfirm() {
  pendingEndStreamConfirm = false;
  if (pendingEndStreamTimer) {
    clearTimeout(pendingEndStreamTimer);
    pendingEndStreamTimer = null;
  }
  if (state.isStreaming && el.actionBtn && el.actionBtnText) {
    el.actionBtn.classList.remove('confirming');
    el.actionBtnText.textContent = t('endBroadcast');
  }
}

function updateActionBtnState() {
  updateBridgeHealthBanner();
  if (!state.isStreaming && pendingEndStreamConfirm) {
    resetEndStreamConfirm();
  }
  if (state.isExternalStream) {
    el.actionBtn.disabled = true;
    el.actionBtn.className = 'btn-primary external-live';
    setActionBtnIcon('radio');
    el.actionBtnText.textContent = t('obsStreamingExternal') || 'OBS Streaming (External)';
    el.actionBtn.title = t('externalStreamAlertMsg') || 'OBS is currently broadcasting via external controls or another plugin.';
    return;
  }
  el.actionBtn.title = '';

  if (state.isStreaming) {
    el.actionBtn.disabled = false;
    setActionBtnIcon('stop');
    if (pendingEndStreamConfirm) {
      el.actionBtn.className = 'btn-primary stop confirming';
      el.actionBtnText.textContent = t('confirmEndStreamBtn');
    } else {
      el.actionBtn.className = 'btn-primary stop';
      el.actionBtnText.textContent = t('endBroadcast');
    }
    return;
  }

  if (state.isPreparing) {
    el.actionBtn.disabled = true;
    el.actionBtn.className = 'btn-primary';
    setActionBtnIcon(null);
    el.actionBtnText.textContent = t('startingBroadcast');
    return;
  }

  if (state.isEnding) {
    el.actionBtn.disabled = true;
    el.actionBtn.className = 'btn-primary';
    setActionBtnIcon(null);
    el.actionBtnText.textContent = t('stoppingBroadcast');
    return;
  }

  if (!state.obs.isConnected) {
    el.actionBtn.disabled = true;
    el.actionBtn.className = 'btn-primary';
    setActionBtnIcon(null);
    el.actionBtnText.textContent = t('connectingObs');
    return;
  }

  // Check destination readiness
  const activePrimary = getActivePrimaryDestination();
  const enabledTargets = state.destinations.filter((d) => d.enabled);
  // Sort so active runtime Primary platform is strictly Destination 0
  enabledTargets.sort((a, b) => (b.id === activePrimary?.id ? 1 : 0) - (a.id === activePrimary?.id ? 1 : 0));
  if (enabledTargets.length === 0) {
    el.actionBtn.disabled = true;
    el.actionBtn.className = 'btn-primary';
    setActionBtnIcon(null);
    el.actionBtnText.textContent = t('selectDestFirst');
    return;
  }

  const hasInvalid = enabledTargets.some((d) => d.status === 'invalid' && !d.credentials?.streamKey && !d.streamKey);
  if (hasInvalid) {
    el.actionBtn.disabled = true;
    el.actionBtn.className = 'btn-primary';
    setActionBtnIcon(null);
    el.actionBtnText.textContent = t('destError');
    return;
  }

  // Ready to stream
  el.actionBtn.disabled = false;
  el.actionBtn.className = 'btn-primary';
  setActionBtnIcon('play');
  el.actionBtnText.textContent = t('startBroadcast');
}

/**
 * Update UI Status Badge
 */
function setStatus(text, type = 'connected') {
  if (el.statusBadge) {
    el.statusBadge.textContent = text;
    el.statusBadge.className = `badge ${type}`;
  }
  updateActionBtnState();
  updateGeneralSettingsUI();
}

/**
 * Show Alert Banner with optional action buttons
 * @param {string} title
 * @param {string} message
 * @param {Array} actions
 * @param {'info'|'success'|'warning'|'error'} type
 * @param {boolean} allowHtml - Opt-in for trusted static HTML strings only
 */
function placeAlertBoxForCurrentView() {
  if (!el.alertBox) return;
  if (nav.currentView === 'destinations' && el.destAlertSlot) {
    if (el.alertBox.parentElement !== el.destAlertSlot) {
      el.destAlertSlot.appendChild(el.alertBox);
    }
  } else if (el.dockMain && el.viewBroadcast) {
    if (el.alertBox.parentElement !== el.dockMain) {
      el.dockMain.insertBefore(el.alertBox, el.viewBroadcast);
    }
  }
}

function showAlert(title, message, actions = [], type = 'info', allowHtml = false) {
  if (!el.alertBox) return;
  placeAlertBoxForCurrentView();
  el.alertBox.className = `alert-box ${type}`;
  el.alertTitle.textContent = title;
  if (allowHtml) {
    el.alertMsg.innerHTML = message;
  } else {
    el.alertMsg.textContent = message;
  }
  el.alertActions.innerHTML = '';

  const finalActions = Array.isArray(actions) ? [...actions] : [];
  if (finalActions.length === 0) {
    finalActions.push({ label: 'DISMISS', onClick: () => clearAlert() });
  }

  finalActions.forEach((act) => {
    const btn = document.createElement('button');
    btn.className = 'alert-btn';
    btn.textContent = act.label;
    btn.onclick = () => {
      clearAlert();
      if (typeof act.onClick === 'function') {
        act.onClick();
      }
    };
    el.alertActions.appendChild(btn);
  });

  el.alertBox.style.display = 'block';
  if (nav.currentView === 'destinations') {
    el.alertBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

function clearAlert() {
  if (el.alertBox) {
    el.alertBox.style.display = 'none';
    el.alertBox.className = 'alert-box';
    el.alertActions.innerHTML = '';
  }
}

/**
 * Custom Thumbnail Ephemeral Management
 * Guarantees zero leakage into subsequent broadcasts.
 */
function clearThumbnail() {
  state.ephemeralThumbnailBase64 = null;
  if (el.thumbnailInput) el.thumbnailInput.value = '';
  if (el.thumbnailImgPreview) el.thumbnailImgPreview.src = '';
  if (el.thumbnailPreviewContainer) el.thumbnailPreviewContainer.style.display = 'none';
  if (el.thumbnailPrompt) el.thumbnailPrompt.style.display = 'flex';
  if (el.thumbnailClearBtn) el.thumbnailClearBtn.style.display = 'none';
}

async function processThumbnailFile(file) {
  if (!file || !file.type.startsWith('image/')) {
    logDiag('Selected file is not an image');
    return;
  }

  try {
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            canvas.width = 1280;
            canvas.height = 720;
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';

            const targetAspect = 1280 / 720;
            const sourceAspect = img.width / img.height;
            let renderWidth, renderHeight, offsetX, offsetY;

            if (sourceAspect > targetAspect) {
              renderHeight = 720;
              renderWidth = img.width * (720 / img.height);
              offsetX = -(renderWidth - 1280) / 2;
              offsetY = 0;
            } else {
              renderWidth = 1280;
              renderHeight = img.height * (1280 / img.width);
              offsetX = 0;
              offsetY = -(renderHeight - 720) / 2;
            }

            ctx.fillStyle = '#000000';
            ctx.fillRect(0, 0, 1280, 720);
            ctx.drawImage(img, offsetX, offsetY, renderWidth, renderHeight);

            const compressed = canvas.toDataURL('image/jpeg', 0.82);
            resolve(compressed);
          } catch (err) {
            reject(err);
          }
        };
        img.onerror = () => reject(new Error('Failed to load image preview'));
        img.src = e.target.result;
      };
      reader.onerror = () => reject(new Error('Failed to read image file'));
      reader.readAsDataURL(file);
    });

    state.ephemeralThumbnailBase64 = dataUrl;
    if (el.thumbnailImgPreview) el.thumbnailImgPreview.src = dataUrl;
    if (el.thumbnailPrompt) el.thumbnailPrompt.style.display = 'none';
    if (el.thumbnailPreviewContainer) el.thumbnailPreviewContainer.style.display = 'block';
    if (el.thumbnailClearBtn) el.thumbnailClearBtn.style.display = 'inline-block';
    logDiag('Thumbnail auto-optimized to 720p progressive JPEG (<200KB)');
  } catch (err) {
    logDiag(`Thumbnail processing error: ${err.message}`);
  }
}

/**
 * -------------------------------------------------------------
 * Title Guard & Dynamic Character Counter
 * -------------------------------------------------------------
 */
function formatCharCounter(len, max) {
  return getLanguage() === 'ar' ? `${max}/${len}` : `${len}/${max}`;
}

function updateTitleCounter() {
  if (!el.lessonTitle || !el.titleCounter) return;
  const len = el.lessonTitle.value.length;
  el.titleCounter.textContent = formatCharCounter(len, 100);
  if (len >= 100) {
    el.titleCounter.style.color = '#ef4444';
    el.titleCounter.style.fontWeight = 'bold';
  } else if (len >= 90) {
    el.titleCounter.style.color = '#f59e0b';
    el.titleCounter.style.fontWeight = '600';
  } else {
    el.titleCounter.style.color = 'var(--text-muted)';
    el.titleCounter.style.fontWeight = 'normal';
  }
  updateTextDirection(el.lessonTitle);
}

function updateDescCounter() {
  if (!el.lessonDescription || !el.descCounter) return;
  const len = el.lessonDescription.value.length;
  el.descCounter.textContent = formatCharCounter(len, 5000);
  if (len >= 5000) {
    el.descCounter.style.color = '#ef4444';
    el.descCounter.style.fontWeight = 'bold';
  } else if (len >= 4500) {
    el.descCounter.style.color = '#f59e0b';
    el.descCounter.style.fontWeight = '600';
  } else {
    el.descCounter.style.color = 'var(--text-muted)';
    el.descCounter.style.fontWeight = 'normal';
  }
  updateTextDirection(el.lessonDescription);
}

/**
 * -------------------------------------------------------------
 * Dynamic Bidirectional (RTL / Arabic) Text Direction Handler
 * -------------------------------------------------------------
 */
function updateTextDirection(input) {
  if (!input) return;
  const val = input.value ? input.value.trim() : '';
  if (!val) {
    input.removeAttribute('dir');
    return;
  }
  // Check if first strongly directional character is Arabic / RTL
  const isRtl = /^[\s\d\p{P}]*[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/u.test(val);
  input.dir = isRtl ? 'rtl' : 'ltr';
}

/**
 * -------------------------------------------------------------
 * Application Version & Update Checker
 * -------------------------------------------------------------
 */
const CURRENT_VERSION = '1.0.4';

function isNewerSemver(remote, local) {
  if (!remote || !local) return false;
  const parse = (v) =>
    String(v)
      .replace(/^v/i, '')
      .split('.')
      .map((n) => parseInt(n, 10) || 0);
  const r = parse(remote);
  const l = parse(local);
  for (let i = 0; i < Math.max(r.length, l.length); i++) {
    const rv = r[i] || 0;
    const lv = l[i] || 0;
    if (rv > lv) return true;
    if (rv < lv) return false;
  }
  return false;
}

async function detectInstalledAppVersion() {
  try {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 1200);
    const bRes = await fetch('http://127.0.0.1:45455/remote-config', { mode: 'cors', signal: ctrl.signal });
    clearTimeout(tid);
    if (bRes.ok) {
      const serverHdr = (bRes.headers.get('server') || '').toLowerCase();
      const cfg = await bRes.json().catch(() => null);
      if (cfg && cfg.bridgeVersion) {
        return String(cfg.bridgeVersion).replace(/^v/i, '').trim();
      }
      // Legacy PowerShell bridge.ps1 (v1.0.0 and earlier) uses .NET HttpListener (Microsoft-HTTPAPI)
      if (serverHdr.includes('microsoft-httpapi')) {
        return '1.0.0';
      }
    }
  } catch (_) {}
  return CURRENT_VERSION;
}

async function checkForAppUpdates() {
  try {
    const installedVersion = await detectInstalledAppVersion();
    const res = await fetch(`${state.config.backendUrl}/api/version?current=${encodeURIComponent(installedVersion)}`);
    if (!res.ok) return;
    const data = await res.json();
    if (data.stripePaymentUrl) {
      state.config.stripePaymentUrl = data.stripePaymentUrl;
    }
    if (data.proOffer) {
      state.proOffer = data.proOffer;
      if (!currentAccountSession?.isPro && !currentAccountSession?.is_founding_member) {
        updateAccountUI(currentAccountSession);
      }
    }

    const needsUpdate = Boolean(
      data.ok &&
      data.latestVersion &&
      isNewerSemver(data.latestVersion, installedVersion)
    );
    if (!needsUpdate || state.isStreaming) {
      if (el.updateBanner) el.updateBanner.style.display = 'none';
      return;
    }

    if (sessionStorage.getItem('dismissed_update_version') === data.latestVersion) {
      return;
    }

    if (el.updateBanner && el.updateBannerText && el.btnDownloadUpdate) {
      el.updateBannerText.innerHTML = t('updateAvailable', { version: data.latestVersion });
      const isMac = /Mac|iPhone|iPad/i.test(navigator.userAgent || navigator.platform);
      const downloadUrl = isMac ? data.macDownloadUrl : data.windowsDownloadUrl;
      const targetUrl = downloadUrl || data.releaseUrl || 'https://simple-streamer.bdjlmn.com';
      el.btnDownloadUpdate.href = targetUrl;
      el.btnDownloadUpdate.dataset.externalUrl = targetUrl;
      el.updateBanner.style.display = 'flex';
      logDiag(`✨ Newer Simple Streamer version available: v${data.latestVersion} (installed: v${installedVersion})`);
    }
  } catch (_) {
    // Non-fatal, offline resilience
  }
}

/**
 * Returns dynamic, conditional Pro offer details.
 * When the deal expires or is deactivated, all deal text ($5, limited deal) cleanly disappears.
 */
function getProOffer() {
  const offer = state.proOffer || {};
  let isDealActive = offer.dealActive !== false;
  if (offer.expiresAt) {
    const exp = new Date(offer.expiresAt).getTime();
    if (!isNaN(exp) && Date.now() > exp) {
      isDealActive = false;
    }
  }
  const paymentUrl = offer.paymentUrl || state.config.stripePaymentUrl || 'https://buy.stripe.com/9B6cN59bg8tVcQI1XS5EY03';
  return {
    dealActive: isDealActive,
    title: isDealActive ? 'Lifetime Founding Pass — $10 Once' : 'Simple Streamer Pro ($24/yr)',
    dealBadge: isDealActive ? 'Limited Deal' : 'Annual',
    ctaLabel: isDealActive
      ? (offer.ctaLabel || 'Claim Lifetime Pass ($10) ↗')
      : 'Upgrade to Pro ($24/yr) ↗',
    alertCtaLabel: isDealActive
      ? (offer.alertCtaLabel || 'Lifetime Pass ($10) ↗')
      : 'Upgrade Pro ↗',
    paymentUrl,
  };
}

/**
 * Reset all local storage, accounts, and destinations to start with a blank slate.
 */
async function resetAllLocalState() {
  if (!confirm('Are you sure you want to reset all local settings, connected accounts, and cached tokens to start fresh?')) {
    return;
  }
  state.destinations = [];
  try {
    localStorage.clear();
    sessionStorage.clear();
  } catch (_) {}
  const bridgeHeaders = { 'Content-Type': 'application/json' };
  await Promise.allSettled([
    fetch('http://127.0.0.1:45455/save-state-destinations', {
      method: 'POST',
      headers: bridgeHeaders,
      body: JSON.stringify({ destinations: [] }),
    }),
    fetch('http://127.0.0.1:45455/save-title', {
      method: 'POST',
      headers: bridgeHeaders,
      body: JSON.stringify({ title: '', description: '' }),
    }),
    fetch('http://127.0.0.1:45455/save-destinations', {
      method: 'POST',
      headers: bridgeHeaders,
      body: JSON.stringify({ enabled: false, destinations: [] }),
    }),
    fetch('http://127.0.0.1:45455/save-auth', {
      method: 'POST',
      headers: bridgeHeaders,
      body: JSON.stringify({ token: '' }),
    }),
  ]);
  window.location.reload();
}

/**
 * -------------------------------------------------------------
 * Account & Device License Management
 * -------------------------------------------------------------
 */
function escapeHtml(str) {
  if (!str) return '';
  return String(str).replace(/[&<>"']/g, (m) => {
    switch (m) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      case "'": return '&#039;';
      default: return m;
    }
  });
}

let currentAccountSession = null;

function loadCachedAccountSession() {
  try {
    const raw = localStorage.getItem('simple_streamer_account_session');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.ok) {
        currentAccountSession = parsed;
        updateAccountUI(parsed);
      }
    }
  } catch (_) {}
}

function updateAccountUI(data) {
  if (!el.accountCard) return;

  if (data && data.ok) {
    currentAccountSession = data;
    try {
      localStorage.setItem('simple_streamer_account_session', JSON.stringify(data));
    } catch (_) {}
    const user = data.user || {};
    const email = user.email || 'Authenticated Streamer';
    const isFounding = data.is_founding_member || data.subscription_status === 'lifetime_founding';
    const isPro = isFounding || data.isPro || data.subscription_status === 'pro';
    const deviceCount = data.device_count || 1;
    const maxDevices = data.max_devices || 2;

    if (el.accountBadge) {
      el.accountBadge.removeAttribute('style');
      el.accountBadge.className = 'status-pill';
      if (isFounding) {
        el.accountBadge.textContent = t('founding100Badge');
        el.accountBadge.classList.add('status-pill-founding');
      } else if (isPro) {
        el.accountBadge.textContent = t('proEditionBadge');
        el.accountBadge.classList.add('status-pill-ready');
      } else {
        el.accountBadge.textContent = t('freeEditionBadge');
      }
    }

    if (el.brandHeader) {
      el.brandHeader.classList.toggle('is-founding', Boolean(isFounding));
      el.brandHeader.classList.toggle('is-pro', Boolean(!isFounding && isPro));
      el.brandHeader.title = isFounding
        ? 'Simple Streamer — Founding Member'
        : isPro
          ? 'Simple Streamer — Pro'
          : 'Simple Streamer';
    }

    if (el.btnHeaderAccount) {
      el.btnHeaderAccount.className = 'header-account-btn';
      el.btnHeaderAccount.removeAttribute('style');
      if (isFounding || isPro) {
        // Founding / Pro status is represented subtly on the brand header instead of a badge button
        el.btnHeaderAccount.style.display = 'none';
      } else {
        el.btnHeaderAccount.textContent = t('freeBadge');
        el.btnHeaderAccount.style.display = nav.currentView === 'broadcast' ? '' : 'none';
      }
    }

    if (el.accountInfo) {
      el.accountInfo.style.display = 'flex';
      const planText = isFounding ? t('lifetimePassText') : isPro ? t('activeProSubText') : t('freeCoreText');
      const linkedText = t('machinesLinked', { count: deviceCount, max: maxDevices });
      el.accountInfo.innerHTML = `
        <div class="account-user-email">${escapeHtml(email)}</div>
        <div class="account-kv-list">
          <div class="account-kv-row">
            <span class="account-kv-key">Plan</span>
            <span class="account-kv-val">${escapeHtml(planText)}</span>
          </div>
          <div class="account-kv-row">
            <span class="account-kv-key">Devices</span>
            <span class="account-kv-val">${escapeHtml(linkedText)}</span>
          </div>
        </div>
      `;
    }

    if (el.accountActions) {
      el.accountActions.innerHTML = `
        <button type="button" id="btnManageAccount" class="btn-account-primary">${t('btnManageAccount')}</button>
        <button type="button" id="btnSignOutAccount" class="btn-account-signout">${t('btnSignOut')}</button>
      `;
      const btnManage = document.getElementById('btnManageAccount');
      if (btnManage) {
        btnManage.onclick = () => openExternalUrl('https://simple-streamer.bdjlmn.com/account');
      }
      const btnSignOut = document.getElementById('btnSignOutAccount');
      if (btnSignOut) {
        btnSignOut.onclick = () => signOutAccount();
      }
    }
  } else {
    currentAccountSession = null;
    try {
      localStorage.removeItem('simple_streamer_account_session');
    } catch (_) {}
    if (el.accountBadge) {
      el.accountBadge.removeAttribute('style');
      el.accountBadge.className = 'status-pill';
      el.accountBadge.textContent = t('freeEditionBadge');
    }
    if (el.brandHeader) {
      el.brandHeader.classList.remove('is-founding', 'is-pro');
      el.brandHeader.title = 'Simple Streamer';
    }
    if (el.btnHeaderAccount) {
      el.btnHeaderAccount.className = 'header-account-btn plan-upgrade';
      el.btnHeaderAccount.removeAttribute('style');
      el.btnHeaderAccount.textContent = 'Upgrade Pro';
      el.btnHeaderAccount.style.display = nav.currentView === 'broadcast' ? '' : 'none';
    }
    if (el.accountInfo) {
      el.accountInfo.style.display = 'none';
      el.accountInfo.innerHTML = '';
    }
    if (el.accountActions) {
      const offer = getProOffer();
      el.accountActions.innerHTML = `
        <div class="account-offer-card">
          <div class="account-offer-title">${escapeHtml(offer.title)}</div>
          <div class="account-offer-list">
            <div class="account-offer-item">
              <span class="account-offer-check">${UI_ICONS.check}</span>
              <span>1-click broadcast with synced title, description &amp; thumbnail</span>
            </div>
            <div class="account-offer-item">
              <span class="account-offer-check">${UI_ICONS.check}</span>
              <span>Update stream info mid-broadcast without stopping OBS</span>
            </div>
            <div class="account-offer-item">
              <span class="account-offer-check">${UI_ICONS.check}</span>
              <span>Mobile remote control over Wi-Fi or cellular</span>
            </div>
          </div>
          <button type="button" id="btnUpgradePro" class="btn-account-upgrade">${escapeHtml(offer.ctaLabel)}</button>
        </div>

        <div class="account-signin-block">
          <div class="account-signin-label">Already have a license?</div>
          <button type="button" id="btnSignInAccount" class="btn-account-link">${t('btnSignInClaim')}</button>
          <button type="button" id="btnLinkToken" class="btn-account-token-link">Have an offline license key? Paste token</button>
        </div>
      `;
      const btnUp = document.getElementById('btnUpgradePro');
      if (btnUp) {
        btnUp.onclick = () => openExternalUrl(offer.paymentUrl);
      }
      const btnIn = document.getElementById('btnSignInAccount');
      if (btnIn) {
        btnIn.onclick = () => startAccountSignInFlow();
      }
      const btnLnk = document.getElementById('btnLinkToken');
      if (btnLnk) {
        btnLnk.onclick = () => promptPasteToken();
      }
    }
  }
  updateSettingsMenuSubtitles();
}

async function verifyAccountSession() {
  const token = getAuthToken();
  if (!token) {
    updateAccountUI(null);
    return;
  }

  try {
    const hwid = await syncDeviceHwidFromBridge();
    if (!hwid) {
      logDiag('Waiting for native bridge to provide authentic hardware identifier before device check...');
      return;
    }

    const res = await fetch(`${state.config.backendUrl}/auth/device-check`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        token,
        hwid,
        deviceName: 'OBS Studio Workstation',
      }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      if (res.status === 403 && errData.error === 'DEVICE_LIMIT_REACHED') {
        showAlert(
          'DEVICE LIMIT REACHED',
          'This account has reached its 2-device limit. Manage or revoke devices at simple-streamer.bdjlmn.com/account.',
          [{ label: 'MANAGE DEVICES', onClick: () => openExternalUrl('https://simple-streamer.bdjlmn.com/account') }],
          'warning'
        );
      }
      if (!currentAccountSession) {
        updateAccountUI(null);
      }
      return;
    }

    const data = await res.json();
    if (data.ok) {
      updateAccountUI(data);
      // Auto-sync presets if Pro
      if (data.isPro || data.is_founding_member || data.subscription_status === 'pro' || data.subscription_status === 'lifetime_founding') {
        syncPresetsWithCloud(false).catch(() => {});
      }
    } else {
      updateAccountUI(null);
    }
  } catch (_) {
    // Offline resilience: if offline, retain cached state if available
  }
}

function promptPasteToken() {
  const token = prompt(t('promptPasteToken'));
  if (token && token.trim()) {
    localStorage.setItem('simple_streamer_auth_token', token.trim());
    logDiag('Validating account token...');
    verifyAccountSession().then(() => {
      showAlert(t('signedInSuccessTitle') || '✓ SIGNED IN', t('accountLinkedAlert'), [], 'success');
    });
  }
}

function signOutAccount() {
  if (confirm(t('confirmSignOut'))) {
    localStorage.removeItem('simple_streamer_auth_token');
    localStorage.removeItem('simple_streamer_pro_token');
    localStorage.removeItem('simple_streamer_account_session');
    updateAccountUI(null);
    showAlert(t('alertTitle'), t('alertSignedOut'), [], 'info');
  }
}

let accountAuthPollTimer = null;

function startAccountSignInFlow() {
  const sessionId = generateSecureSessionId('session_user');
  const loginUrl = `https://simple-streamer.bdjlmn.com/login?session=${sessionId}`;
  openExternalUrl(loginUrl);
  logDiag('Waiting for account authentication in browser...');
  const actions = [
    {
      label: 'Copy Link',
      onClick: () => {
        navigator.clipboard.writeText(loginUrl).catch(() => {});
        showAlert('Link copied', 'Paste the link into your browser to continue.', [], 'success');
        setTimeout(() => {
          if (accountAuthPollTimer) {
            showAlert('Signing in', 'Waiting for sign-in in your browser...', actions, 'info');
          }
        }, 1500);
      },
    },
    {
      label: 'Cancel',
      onClick: () => {
        if (accountAuthPollTimer) clearInterval(accountAuthPollTimer);
        accountAuthPollTimer = null;
        clearAlert();
      },
    },
  ];
  showAlert('Signing in', 'Finish signing in in your browser to link your account.', actions, 'info');
  startAccountAuthPoll(sessionId);
}

function startAccountAuthPoll(sessionId) {
  if (accountAuthPollTimer) {
    clearInterval(accountAuthPollTimer);
    accountAuthPollTimer = null;
  }
  let attempts = 0;
  const maxAttempts = 120; // 3 minutes
  accountAuthPollTimer = setInterval(async () => {
    attempts++;
    if (attempts > maxAttempts) {
      clearInterval(accountAuthPollTimer);
      accountAuthPollTimer = null;
      return;
    }
    try {
      const res = await fetch(`${state.config.backendUrl}/api/auth-session?session=${sessionId}&_t=${Date.now()}`, { cache: 'no-store' });
      const data = await res.json();
      if (data.ok && data.token) {
        clearInterval(accountAuthPollTimer);
        accountAuthPollTimer = null;
        localStorage.setItem('simple_streamer_auth_token', data.token);
        fetch('http://127.0.0.1:45455/focus-obs', { mode: 'no-cors' }).catch(() => {});
        await verifyAccountSession();
        showAlert(
          t('signedInSuccessTitle') || '✓ SIGNED IN',
          t('accountConnectedWelcome', { email: data.user?.email || 'Streamer' }),
          [],
          'success'
        );
      }
    } catch (_) {}
  }, 1500);
}

/**
 * -------------------------------------------------------------
 * Metadata Real-Time Two-Way Sync (Local Bridge & Remote Phone)
 * -------------------------------------------------------------
 */
let lastLocalMetadataEditAt = 0;

function syncMetadataToBridgeAndRemote(titleOverride, descOverride) {
  lastLocalMetadataEditAt = Date.now();
  const titleEl = document.getElementById('lessonTitle');
  const descEl = document.getElementById('lessonDescription');

  let title = (typeof titleOverride === 'string') ? titleOverride.trim() : (titleEl ? titleEl.value.trim() : '');
  let description = (typeof descOverride === 'string') ? descOverride.trim() : (descEl ? descEl.value.trim() : '');

  // Guard against any event object leakage
  if (title.includes('[object')) title = '';
  if (description.includes('[object')) description = '';

  // Persist immediately to local bridge via POST JSON (preserves multi-byte Unicode / Arabic without URL encoding corruption)
  fetch('http://127.0.0.1:45455/save-title', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ title, description }),
    mode: 'cors',
  }).catch(() => {});

  // Broadcast to mobile remotes via OBS WebSocket CustomEvent
  if (state.obs && state.obs.isConnected) {
    state.obs.call('BroadcastCustomEvent', {
      eventData: {
        action: 'METADATA_CHANGED',
        title,
        description,
        destinations: (state.destinations || []).map((d) => ({
          id: d.id,
          name: d.name || d.platform,
          platform: d.platform,
          enabled: d.enabled !== false,
        })),
      }
    }).catch(() => {});
  }
}

/**
 * -------------------------------------------------------------
 * Broadcast Preset Templates Engine
 * -------------------------------------------------------------
 */
const DEFAULT_PRESET_TEMPLATES = [];
let activePresetId = localStorage.getItem('simple_streamer_active_preset') || '';

function getAuthToken() {
  return (
    localStorage.getItem('simple_streamer_auth_token') ||
    localStorage.getItem('simple_streamer_pro_token') ||
    state.config.apiKey ||
    ''
  );
}

let cachedBridgeHwid = null;

async function syncDeviceHwidFromBridge() {
  if (cachedBridgeHwid && cachedBridgeHwid.length >= 8 && !cachedBridgeHwid.startsWith('obs_dock_')) {
    return cachedBridgeHwid;
  }

  // Purge any legacy synthetic dummy IDs from storage
  const stored = localStorage.getItem('simple_streamer_hwid');
  if (stored && (stored.startsWith('obs_dock_') || stored === 'default-hwid' || stored.length < 8)) {
    localStorage.removeItem('simple_streamer_hwid');
  } else if (stored && stored.length >= 8) {
    cachedBridgeHwid = stored.trim();
  }

  // Query native bridge (retry up to 3 times with backoff if bridge is starting up)
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch('http://127.0.0.1:45455/remote-config', { mode: 'cors' });
      if (res.ok) {
        const data = await res.json();
        const bridgeHwid = data.hwid || data.machineId;
        if (bridgeHwid && bridgeHwid.length >= 8 && !bridgeHwid.startsWith('obs_dock_')) {
          cachedBridgeHwid = bridgeHwid.trim();
          localStorage.setItem('simple_streamer_hwid', cachedBridgeHwid);
          return cachedBridgeHwid;
        }
      }
    } catch (_) {}
    if (attempt < 2) {
      await new Promise((r) => setTimeout(r, 200 * (attempt + 1)));
    }
  }

  // Return verified bridge HWID if available, never generate synthetic obs_dock_ IDs
  if (cachedBridgeHwid && cachedBridgeHwid.length >= 8 && !cachedBridgeHwid.startsWith('obs_dock_')) {
    return cachedBridgeHwid;
  }

  return null;
}

function applyTemplateVariables(str) {
  if (!str) return '';
  const now = new Date();
  const dateStr = now.toISOString().split('T')[0];
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const dayStr = days[now.getDay()];
  const timeStr = now.toTimeString().substring(0, 5);
  return str
    .replace(/\{date\}/g, dateStr)
    .replace(/\{day\}/g, dayStr)
    .replace(/\{time\}/g, timeStr);
}

function getSavedTemplates() {
  try {
    const raw = localStorage.getItem('simple_streamer_templates');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Filter out hardcoded demo presets
    const cleaned = parsed.filter(
      (t) => t.id !== 'tpl_khutbah' && t.id !== 'tpl_halaqah' && t.id !== 'tpl_podcast'
    );
    if (cleaned.length !== parsed.length) {
      localStorage.setItem('simple_streamer_templates', JSON.stringify(cleaned));
    }
    return cleaned;
  } catch (_) {
    return [];
  }
}

function isPresetDirty() {
  if (!activePresetId) return false;
  const templates = getSavedTemplates();
  const activeTpl = templates.find((t) => t.id === activePresetId);
  if (!activeTpl) return false;

  const curTitle = el.lessonTitle ? el.lessonTitle.value.trim() : '';
  const curDesc = el.lessonDescription ? el.lessonDescription.value.trim() : '';

  const appliedTitle = applyTemplateVariables(activeTpl.title).slice(0, 100);
  const appliedDesc = applyTemplateVariables(activeTpl.description);

  return (curTitle !== activeTpl.title && curTitle !== appliedTitle) ||
         (curDesc !== activeTpl.description && curDesc !== appliedDesc);
}

let presetConfirmDeleteId = null;

function isPresetPopoverOpen() {
  return Boolean(el.presetPopover && el.presetPopover.style.display !== 'none');
}

function closePresetPopover() {
  if (!el.presetPopover || !el.presetTriggerBtn) return;
  el.presetPopover.style.display = 'none';
  el.presetTriggerBtn.setAttribute('aria-expanded', 'false');
  presetConfirmDeleteId = null;
  hidePresetCreateForm();
}

function openPresetPopover() {
  if (!el.presetPopover || !el.presetTriggerBtn) return;
  presetConfirmDeleteId = null;
  hidePresetCreateForm();
  renderTemplateOptions();
  el.presetPopover.style.display = 'block';
  el.presetTriggerBtn.setAttribute('aria-expanded', 'true');
}

function togglePresetPopover() {
  if (isPresetPopoverOpen()) closePresetPopover();
  else openPresetPopover();
}

function showPresetCreateForm() {
  if (!el.presetCreateForm || !el.btnPresetShowCreate || !el.presetNameInput) return;
  el.btnPresetShowCreate.style.display = 'none';
  el.presetCreateForm.style.display = 'flex';
  const curTitle = el.lessonTitle ? el.lessonTitle.value.trim() : '';
  el.presetNameInput.value = curTitle.slice(0, 60);
  el.presetNameInput.focus();
  el.presetNameInput.select();
}

function hidePresetCreateForm() {
  if (el.presetCreateForm) el.presetCreateForm.style.display = 'none';
  if (el.btnPresetShowCreate) el.btnPresetShowCreate.style.display = 'flex';
}

function applyPresetById(presetId) {
  const templates = getSavedTemplates();
  const selected = templates.find((tpl) => tpl.id === presetId);
  if (!selected) return;

  activePresetId = selected.id;
  localStorage.setItem('simple_streamer_active_preset', selected.id);

  const interpolatedTitle = applyTemplateVariables(selected.title).slice(0, 100);
  const interpolatedDesc = applyTemplateVariables(selected.description);

  if (el.lessonTitle) {
    el.lessonTitle.value = interpolatedTitle;
    localStorage.setItem('dock_lessonTitle', interpolatedTitle);
    updateTextDirection(el.lessonTitle);
  }
  if (el.lessonDescription) {
    el.lessonDescription.value = interpolatedDesc;
    localStorage.setItem('dock_lessonDescription', interpolatedDesc);
    updateTextDirection(el.lessonDescription);
  }
  updateTitleCounter();
  updateDescCounter();
  lastLocalMetadataEditAt = Date.now();
  syncMetadataToBridgeAndRemote(interpolatedTitle, interpolatedDesc);
  logDiag(`Applied preset: "${selected.name}"`);
  renderTemplateOptions();
  closePresetPopover();
}

function saveChangesToActivePreset() {
  const templates = getSavedTemplates();
  const tpl = templates.find((item) => item.id === activePresetId);
  if (!tpl) return;
  tpl.title = el.lessonTitle ? el.lessonTitle.value.trim() : '';
  tpl.description = el.lessonDescription ? el.lessonDescription.value.trim() : '';
  tpl.updated_at = new Date().toISOString();
  localStorage.setItem('simple_streamer_templates', JSON.stringify(templates));
  renderTemplateOptions();
  logDiag(`Saved changes to preset "${tpl.name}".`);
  syncPresetsWithCloud(false);
  closePresetPopover();
}

function createPresetFromCurrent(rawName) {
  const name = (rawName || '').trim();
  if (!name) return;
  const currentTitle = el.lessonTitle ? el.lessonTitle.value.trim() : '';
  const currentDesc = el.lessonDescription ? el.lessonDescription.value.trim() : '';
  const templates = getSavedTemplates();
  const newTpl = {
    id: 'tpl_' + Date.now(),
    name,
    title: currentTitle,
    description: currentDesc,
    updated_at: new Date().toISOString(),
  };
  templates.push(newTpl);
  localStorage.setItem('simple_streamer_templates', JSON.stringify(templates));
  activePresetId = newTpl.id;
  localStorage.setItem('simple_streamer_active_preset', newTpl.id);
  logDiag(`Created preset: "${newTpl.name}"`);
  syncPresetsWithCloud(false);
  renderTemplateOptions();
  closePresetPopover();
}

function deletePresetById(presetId) {
  const templates = getSavedTemplates();
  const idx = templates.findIndex((item) => item.id === presetId);
  if (idx < 0) return;
  const removed = templates.splice(idx, 1)[0];
  recordDeletedPresetId(removed.id);
  if (activePresetId === removed.id) {
    activePresetId = '';
    localStorage.removeItem('simple_streamer_active_preset');
  }
  presetConfirmDeleteId = null;
  localStorage.setItem('simple_streamer_templates', JSON.stringify(templates));
  logDiag(`Deleted preset: "${removed.name}"`);
  syncPresetsWithCloud(false);
  renderTemplateOptions();
}

function renderTemplateOptions() {
  if (!el.presetTriggerBtn || !el.presetList) return;
  const templates = getSavedTemplates();
  const activeTpl = templates.find((item) => item.id === activePresetId);
  const dirty = isPresetDirty();

  // Compact inline trigger label & state
  el.presetTriggerBtn.classList.toggle('has-active', Boolean(activeTpl));
  if (el.presetTriggerLabel) {
    el.presetTriggerLabel.textContent = activeTpl ? activeTpl.name : t('presetsHeader');
  }
  if (el.presetDirtyBadge) {
    el.presetDirtyBadge.style.display = activeTpl && dirty ? 'inline-block' : 'none';
  }
  if (el.btnPresetUpdateActive && el.btnPresetUpdateActiveText) {
    if (activeTpl && dirty) {
      el.btnPresetUpdateActive.style.display = 'flex';
      el.btnPresetUpdateActiveText.textContent = t('savePresetTo', { name: activeTpl.name });
    } else {
      el.btnPresetUpdateActive.style.display = 'none';
    }
  }

  // Saved presets list (name only, single compact line per preset)
  el.presetList.innerHTML = '';
  if (templates.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'preset-empty';
    empty.textContent = 'No presets saved yet.';
    el.presetList.appendChild(empty);
    return;
  }

  templates.forEach((tpl) => {
    const isActive = tpl.id === activePresetId;
    const isConfirming = presetConfirmDeleteId === tpl.id;
    const row = document.createElement('div');
    row.className = `preset-item${isActive ? ' active' : ''}`;

    const selectBtn = document.createElement('button');
    selectBtn.type = 'button';
    selectBtn.className = 'preset-item-btn';
    selectBtn.innerHTML = `
      <span class="preset-item-check">${isActive ? UI_ICONS.check : ''}</span>
      <span class="preset-item-name">${escapeHtml(tpl.name)}</span>
    `;
    selectBtn.onclick = () => applyPresetById(tpl.id);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = `preset-item-del${isConfirming ? ' confirming' : ''}`;
    delBtn.title = isConfirming ? 'Click again to delete' : t('deletePreset');
    delBtn.setAttribute('aria-label', isConfirming ? `Confirm delete ${tpl.name}` : `Delete ${tpl.name}`);
    if (isConfirming) {
      delBtn.textContent = t('confirmDeletePreset');
    } else {
      delBtn.innerHTML = UI_ICONS.trash;
    }
    delBtn.onclick = (evt) => {
      evt.stopPropagation();
      if (presetConfirmDeleteId === tpl.id) {
        deletePresetById(tpl.id);
      } else {
        presetConfirmDeleteId = tpl.id;
        renderTemplateOptions();
      }
    };

    row.appendChild(selectBtn);
    row.appendChild(delBtn);
    el.presetList.appendChild(row);
  });
}

function getDeletedPresetIds() {
  try {
    const raw = localStorage.getItem('simple_streamer_deleted_presets');
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function recordDeletedPresetId(id) {
  if (!id) return;
  const ids = getDeletedPresetIds();
  if (!ids.includes(id)) {
    ids.push(id);
    localStorage.setItem('simple_streamer_deleted_presets', JSON.stringify(ids));
  }
}

async function syncPresetsWithCloud(isManual = false) {
  const token = getAuthToken();
  if (!token) {
    if (isManual) {
      logDiag('ℹ️ Log in to Simple Streamer Pro to sync presets across your 2 machines.');
    }
    return;
  }

  try {
    const localTemplates = getSavedTemplates();
    const deletedIds = getDeletedPresetIds();
    const res = await fetch(`${state.config.backendUrl}/presets/cloud`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ presets: localTemplates, deletedIds }),
    });

    if (!res.ok) {
      if (isManual) logDiag(`Cloud preset sync failed: HTTP ${res.status}`);
      return;
    }

    const data = await res.json();
    if (data.ok && Array.isArray(data.presets)) {
      const deletedSet = new Set(deletedIds);
      const cleaned = data.presets.filter(
        (t) => t.id !== 'tpl_khutbah' && t.id !== 'tpl_halaqah' && t.id !== 'tpl_podcast' && !deletedSet.has(t.id)
      );
      localStorage.setItem('simple_streamer_templates', JSON.stringify(cleaned));
      renderTemplateOptions();
      logDiag(`☁️ Presets synced across devices (${cleaned.length} active)`);
    }
  } catch (err) {
    if (isManual) logDiag(`Cloud preset sync error: ${err.message}`);
  }
}

function handleTemplateSelect(e) {
  const val = e.target.value;

  if (!val) {
    activePresetId = '';
    localStorage.removeItem('simple_streamer_active_preset');
    renderTemplateOptions();
    logDiag('Preset: None selected.');
    return;
  }

  if (val === '__sync__') {
    syncPresetsWithCloud(true);
    renderTemplateOptions();
    return;
  }

  if (val === '__update__') {
    const templates = getSavedTemplates();
    const tpl = templates.find((t) => t.id === activePresetId);
    if (tpl) {
      const curTitle = el.lessonTitle ? el.lessonTitle.value.trim() : '';
      const curDesc = el.lessonDescription ? el.lessonDescription.value.trim() : '';
      tpl.title = curTitle;
      tpl.description = curDesc;
      tpl.updated_at = new Date().toISOString();
      localStorage.setItem('simple_streamer_templates', JSON.stringify(templates));
      renderTemplateOptions();
      logDiag(`💾 Saved changes to preset "${tpl.name}".`);
      syncPresetsWithCloud(false);
    }
    return;
  }

  if (val === '__new__') {
    const currentTitle = el.lessonTitle ? el.lessonTitle.value.trim() : '';
    const currentDesc = el.lessonDescription ? el.lessonDescription.value.trim() : '';
    const name = prompt(t('enterPresetPrompt'), currentTitle || 'My Broadcast Preset');
    if (name && name.trim()) {
      const templates = getSavedTemplates();
      const newTpl = {
        id: 'tpl_' + Date.now(),
        name: name.trim(),
        title: currentTitle,
        description: currentDesc,
        updated_at: new Date().toISOString()
      };
      templates.push(newTpl);
      localStorage.setItem('simple_streamer_templates', JSON.stringify(templates));
      activePresetId = newTpl.id;
      localStorage.setItem('simple_streamer_active_preset', newTpl.id);
      renderTemplateOptions();
      logDiag(`Created preset: "${newTpl.name}"`);
      syncPresetsWithCloud(false);
    } else {
      renderTemplateOptions();
    }
    return;
  }

  if (val === '__delete__') {
    const templates = getSavedTemplates();
    if (templates.length === 0) {
      alert(t('deletePreset'));
      renderTemplateOptions();
      return;
    }
    const list = templates.map((t, idx) => `${idx + 1}. ${t.name}`).join('\n');
    const input = prompt(t('selectPresetToDelete', { list, max: templates.length }));
    if (input) {
      const idx = parseInt(input.trim(), 10) - 1;
      if (idx >= 0 && idx < templates.length) {
        const removed = templates.splice(idx, 1)[0];
        recordDeletedPresetId(removed.id);
        if (activePresetId === removed.id) {
          activePresetId = '';
          localStorage.removeItem('simple_streamer_active_preset');
        }
        localStorage.setItem('simple_streamer_templates', JSON.stringify(templates));
        logDiag(`Deleted preset: "${removed.name}"`);
        syncPresetsWithCloud(false);
      }
    }
    renderTemplateOptions();
    return;
  }

  const templates = getSavedTemplates();
  const selected = templates.find((t) => t.id === val);
  if (selected) {
    activePresetId = selected.id;
    localStorage.setItem('simple_streamer_active_preset', selected.id);

    const interpolatedTitle = applyTemplateVariables(selected.title).slice(0, 100);
    const interpolatedDesc = applyTemplateVariables(selected.description);

    if (el.lessonTitle) {
      el.lessonTitle.value = interpolatedTitle;
      localStorage.setItem('dock_lessonTitle', interpolatedTitle);
      updateTextDirection(el.lessonTitle);
    }
    if (el.lessonDescription) {
      el.lessonDescription.value = interpolatedDesc;
      localStorage.setItem('dock_lessonDescription', interpolatedDesc);
      updateTextDirection(el.lessonDescription);
    }
    updateTitleCounter();
    syncMetadataToBridgeAndRemote(interpolatedTitle, interpolatedDesc);
    logDiag(`Applied preset: ${selected.name}`);
    renderTemplateOptions();
  }
}

/**
 * Timer Formatting (HH:MM:SS)
 */
function formatElapsed(ms) {
  const totalSec = Math.floor(ms / 1000);
  const hrs = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const mins = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const secs = String(totalSec % 60).padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

function startTimer() {
  stopTimer();
  state.streamStartTime = Date.now();
  if (el.liveTimer) el.liveTimer.textContent = '00:00:00';
  if (el.settingsLiveTimer) el.settingsLiveTimer.textContent = '00:00:00';
  state.timerInterval = setInterval(() => {
    const elapsed = Date.now() - state.streamStartTime;
    const str = formatElapsed(elapsed);
    if (el.liveTimer) el.liveTimer.textContent = str;
    if (el.settingsLiveTimer) el.settingsLiveTimer.textContent = str;
  }, 1000);

  startMetricsPolling();
}

function stopTimer() {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
  stopMetricsPolling();
}

// Navigation Controller (Elgato-Style Subpages)
const nav = {
  currentView: 'broadcast', // 'broadcast' | 'settings_menu' | 'destinations' | 'remote' | 'account' | 'general'
  previousView: 'broadcast',
};

function navigateTo(targetView) {
  nav.previousView = nav.currentView;
  nav.currentView = targetView;
  renderNavigation();
}

function renderNavigation() {
  const isSettings = nav.currentView !== 'broadcast';
  const isSubpage = isSettings && nav.currentView !== 'settings_menu';

  // Toggle Top-level Views & Fixed Broadcast Footer
  if (el.viewBroadcast) el.viewBroadcast.style.display = isSettings ? 'none' : 'flex';
  if (el.viewSettings) el.viewSettings.style.display = isSettings ? 'flex' : 'none';
  if (el.dockFooter) el.dockFooter.style.display = isSettings ? 'none' : 'block';
  if (el.dockMain) el.dockMain.scrollTop = 0;
  placeAlertBoxForCurrentView();
  closePresetPopover();

  // Toggle Brand header subpage styling (gold Founding title only on Broadcast screen)
  if (el.brandHeader) {
    el.brandHeader.classList.toggle('is-subpage', isSettings);
  }

  // Toggle Header Account / Sign In button (hidden inside settings or when Founding/Pro)
  if (el.btnHeaderAccount) {
    const isPaid = Boolean(currentAccountSession && (currentAccountSession.is_founding_member || currentAccountSession.isPro || currentAccountSession.subscription_status === 'lifetime_founding' || currentAccountSession.subscription_status === 'pro'));
    el.btnHeaderAccount.style.display = (isSettings || isPaid) ? 'none' : '';
  }

  // Toggle Header Action Button state (Settings ↔ Close ↔ Back)
  if (el.toggleDiagBtn) {
    el.toggleDiagBtn.classList.toggle('active', isSettings);
    el.toggleDiagBtn.classList.toggle('is-back', isSubpage);

    if (!isSettings) {
      el.toggleDiagBtn.innerHTML = UI_ICONS.settings;
      el.toggleDiagBtn.title = t('toggleSettingsTip');
      el.toggleDiagBtn.setAttribute('data-i18n-title', 'toggleSettingsTip');
      el.toggleDiagBtn.setAttribute('aria-label', t('toggleSettingsTip') || 'Settings');
    } else if (nav.currentView === 'settings_menu') {
      el.toggleDiagBtn.innerHTML = UI_ICONS.close;
      el.toggleDiagBtn.title = t('backToAppTip') || 'Close Settings';
      el.toggleDiagBtn.setAttribute('data-i18n-title', 'backToAppTip');
      el.toggleDiagBtn.setAttribute('aria-label', t('backToAppTip') || 'Close Settings');
    } else {
      el.toggleDiagBtn.innerHTML = UI_ICONS.back;
      el.toggleDiagBtn.title = t('settingsBackSettings') || 'Back to Settings';
      el.toggleDiagBtn.setAttribute('data-i18n-title', 'settingsBackSettings');
      el.toggleDiagBtn.setAttribute('aria-label', t('settingsBackSettings') || 'Back to Settings');
    }
  }

  // Contextual Header Title
  if (el.brandTitle) {
    if (!isSettings) {
      el.brandTitle.textContent = t('brandTitle');
      el.brandTitle.setAttribute('data-i18n', 'brandTitle');
    } else if (nav.currentView === 'settings_menu') {
      el.brandTitle.textContent = t('settingsNavTitle') || 'SETTINGS';
      el.brandTitle.removeAttribute('data-i18n');
    } else if (nav.currentView === 'destinations') {
      el.brandTitle.textContent = t('destinationsTitle');
      el.brandTitle.removeAttribute('data-i18n');
    } else if (nav.currentView === 'remote') {
      el.brandTitle.textContent = t('mobileRemoteMenuTitle');
      el.brandTitle.removeAttribute('data-i18n');
    } else if (nav.currentView === 'account') {
      el.brandTitle.textContent = t('accountPassTitle');
      el.brandTitle.removeAttribute('data-i18n');
    } else if (nav.currentView === 'general') {
      el.brandTitle.textContent = t('generalMenuTitle');
      el.brandTitle.removeAttribute('data-i18n');
    }
  }

  // Update live indicator inside settings
  if (el.settingsLiveBar) {
    el.settingsLiveBar.style.display = isSettings && state.isStreaming ? 'flex' : 'none';
    if (el.settingsLiveTimer && el.liveTimer) {
      el.settingsLiveTimer.textContent = el.liveTimer.textContent;
    }
  }

  // Subpages vs Master Menu Hub
  const subpages = [
    { el: el.settingsMenu, show: nav.currentView === 'settings_menu' },
    { el: el.subpageDestinations, show: nav.currentView === 'destinations' },
    { el: el.subpageRemote, show: nav.currentView === 'remote' },
    { el: el.subpageAccount, show: nav.currentView === 'account' },
    { el: el.subpageGeneral, show: nav.currentView === 'general' },
  ];

  subpages.forEach(({ el: node, show }) => {
    if (node) node.style.display = show ? 'flex' : 'none';
  });

  // Refresh dynamic info in subpages
  if (isSettings) {
    if (nav.currentView === 'destinations') {
      if (el.destLockedNotice) {
        el.destLockedNotice.style.display = state.isStreaming ? 'block' : 'none';
      }
      renderDestinationsList();
    } else if (nav.currentView === 'remote') {
      updateRemotePanelInfo();
    } else if (nav.currentView === 'settings_menu') {
      updateSettingsMenuSubtitles();
    } else if (nav.currentView === 'general') {
      updateGeneralSettingsUI();
    }
  }

  window.scrollTo({ top: 0, behavior: 'instant' });
}

function handleTopRightAction() {
  if (nav.currentView === 'broadcast') {
    navigateTo('settings_menu');
  } else if (nav.currentView === 'settings_menu') {
    navigateTo('broadcast');
  } else {
    // If on any subpage: go back to settings menu
    navigateTo('settings_menu');
  }
}

function handleSettingsBack() {
  handleTopRightAction();
}

function toggleSettingsPanel(forceState) {
  if (forceState === true) {
    navigateTo('settings_menu');
  } else if (forceState === false) {
    navigateTo('broadcast');
  } else {
    handleTopRightAction();
  }
}

function toggleRemotePanel() {
  navigateTo('remote');
}

function updateSettingsMenuSubtitles() {
  if (el.settingsDestCountSub) {
    const total = state.destinations.length;
    el.settingsDestCountSub.textContent = total === 0
      ? t('noDestinationsTitle')
      : `${total} ${total === 1 ? 'destination' : 'destinations'} configured`;
  }

  if (currentAccountSession) {
    if (currentAccountSession.is_founding_member) {
      if (el.settingsAccountPlanSub) el.settingsAccountPlanSub.textContent = t('lifetimePassText');
      if (el.settingsAccountBadge) {
        el.settingsAccountBadge.textContent = t('foundingBadge');
        el.settingsAccountBadge.style.color = 'var(--color-warn-ink)';
      }
    } else if (currentAccountSession.isPro) {
      if (el.settingsAccountPlanSub) el.settingsAccountPlanSub.textContent = t('activeProSubText');
      if (el.settingsAccountBadge) {
        el.settingsAccountBadge.textContent = t('proBadge');
        el.settingsAccountBadge.style.color = 'var(--color-ready-ink)';
      }
    } else {
      if (el.settingsAccountPlanSub) el.settingsAccountPlanSub.textContent = t('freeCoreText');
      if (el.settingsAccountBadge) {
        el.settingsAccountBadge.textContent = t('freeBadge');
        el.settingsAccountBadge.style.color = 'var(--text-secondary)';
      }
    }
  } else {
    if (el.settingsAccountPlanSub) el.settingsAccountPlanSub.textContent = t('freeCoreText');
    if (el.settingsAccountBadge) {
      el.settingsAccountBadge.textContent = t('freeBadge');
      el.settingsAccountBadge.style.color = 'var(--text-secondary)';
    }
  }
}

function updateGeneralSettingsUI() {
  if (el.obsWsEndpointDisplay) {
    el.obsWsEndpointDisplay.textContent = state.config.obsUrl || 'ws://127.0.0.1:4455';
  }
  if (el.obsWsStatusBadge) {
    if (state.obs && state.obs.isConnected) {
      el.obsWsStatusBadge.textContent = t('obsWsStatusConnected') || 'CONNECTED';
      el.obsWsStatusBadge.style.background = 'rgba(16, 185, 129, 0.15)';
      el.obsWsStatusBadge.style.color = '#10b981';
    } else {
      el.obsWsStatusBadge.textContent = t('obsWsStatusDisconnected') || 'DISCONNECTED';
      el.obsWsStatusBadge.style.background = 'rgba(239, 68, 68, 0.15)';
      el.obsWsStatusBadge.style.color = '#ef4444';
    }
  }
}

/**
 * Update Remote Panel Information & QR Code
 */
async function updateRemotePanelInfo() {
  if (el.remotePinDisplay) {
    el.remotePinDisplay.textContent = state.sessionPin;
  }

  let hostIp = '127.0.0.1';
  let bridgePort = 45455;
  let obsPort = 4455;
  let machineName = '';

  try {
    const res = await fetch('http://127.0.0.1:45455/remote-config', { mode: 'cors' });
    if (res.ok) {
      const data = await res.json();
      if (data.hostIp) hostIp = data.hostIp;
      if (data.bridgePort) bridgePort = data.bridgePort;
      if (data.obsPort) obsPort = data.obsPort;
      if (data.machineName) machineName = data.machineName;
    }
  } catch (_) {}

  if (hostIp === '127.0.0.1' && window.location.hostname && window.location.hostname !== '127.0.0.1' && window.location.hostname !== 'localhost') {
    hostIp = window.location.hostname;
  }

  const cleanMachineName = machineName ? machineName.toLowerCase().replace(/[^a-z0-9-]/g, '') : '';
  const mdnsHost = cleanMachineName ? `${cleanMachineName}.local` : 'simple-streamer.local';
  const mdnsUrl = `http://${mdnsHost}:${bridgePort}/remote?pin=${state.sessionPin}&fallback=${hostIp}&port=${obsPort}`;
  const ipUrl = `http://${hostIp}:${bridgePort}/remote?pin=${state.sessionPin}&port=${obsPort}`;
  const primaryUrl = hostIp !== '127.0.0.1' ? ipUrl : mdnsUrl;

  if (el.remoteUrlDisplay) {
    el.remoteUrlDisplay.textContent = `http://${hostIp}:${bridgePort}/remote`;
  }
  if (el.remoteMdnsDisplay) {
    el.remoteMdnsDisplay.textContent = hostIp !== '127.0.0.1' ? `or http://${mdnsHost}:${bridgePort}/remote` : '';
  }

  if (el.remoteQrContainer && typeof QRCode !== 'undefined') {
    el.remoteQrContainer.innerHTML = '';
    try {
      state.remoteQr = new QRCode(el.remoteQrContainer, {
        text: primaryUrl,
        width: 105,
        height: 105,
        colorDark: '#0d0f12',
        colorLight: '#ffffff',
        correctLevel: QRCode.CorrectLevel.M,
      });
    } catch (e) {
      console.warn('QR Code generation error:', e);
    }
  }

  if (el.btnCopyRemoteUrl) {
    el.btnCopyRemoteUrl.onclick = async () => {
      try {
        await navigator.clipboard.writeText(primaryUrl);
        el.btnCopyRemoteUrl.textContent = t('remoteLinkCopied');
        setTimeout(() => {
          if (el.btnCopyRemoteUrl) el.btnCopyRemoteUrl.textContent = t('btnCopyRemoteLink');
        }, 2000);
      } catch (_) {
        prompt('Copy this link:', primaryUrl);
      }
    };
  }

  const btnToggleNet = document.getElementById('btnToggleNetworkDetails');
  const netDetails = document.getElementById('remoteNetworkDetails');
  if (btnToggleNet && netDetails) {
    btnToggleNet.onclick = () => {
      const isHidden = netDetails.style.display === 'none';
      netDetails.style.display = isHidden ? 'flex' : 'none';
      const span = btnToggleNet.querySelector('span');
      if (span) {
        span.textContent = isHidden ? '▴ Hide Network Info' : '▾ Direct Network Info';
      }
    };
  }
}

function extractAccountIdentifier(d) {
  if (!d) return '';
  if (d.credentials?.broadcasterId) return String(d.credentials.broadcasterId).toLowerCase();
  if (d.credentials?.channelSlug) return String(d.credentials.channelSlug).toLowerCase();
  if (d.credentials?.pageId) return String(d.credentials.pageId).toLowerCase();
  if (d.credentials?.streamId) return String(d.credentials.streamId).toLowerCase();
  if (d.accountName) return String(d.accountName).toLowerCase().trim();
  if (d.credentials?.channelName) return String(d.credentials.channelName).toLowerCase().trim();
  const m = (d.name || '').match(/\((.+)\)/);
  if (m) return m[1].toLowerCase().trim();
  return (d.name || d.id || '').toLowerCase().trim();
}

/**
 * Deduplicate and merge destinations by platform and account identifier
 */
function deduplicateDestinations(dests) {
  if (!Array.isArray(dests)) return [];
  const result = [];
  const seen = new Map();

  for (const d of dests) {
    if (!d || !d.platform) continue;
    const platform = d.platform.toLowerCase().trim();
    const ident = extractAccountIdentifier(d);
    const key = `${platform}:${ident}`;

    if (!seen.has(key)) {
      const copy = { ...d, credentials: { ...(d.credentials || {}) } };
      seen.set(key, copy);
      result.push(copy);
    } else {
      const existing = seen.get(key);
      existing.credentials = {
        ...(existing.credentials || {}),
        ...(d.credentials || {}),
      };
      if (d.status === 'valid' || existing.status === 'valid') {
        existing.status = 'valid';
      }
      if (d.enabled) existing.enabled = true;
      if (d.name && !existing.name) existing.name = d.name;
      if (d.accountName && !existing.accountName) existing.accountName = d.accountName;
    }
  }

  // Fallback consolidation per platform
  const byPlatform = new Map();
  for (const d of result) {
    const p = d.platform.toLowerCase().trim();
    if (!byPlatform.has(p)) {
      byPlatform.set(p, [d]);
    } else {
      byPlatform.get(p).push(d);
    }
  }

  const finalDests = [];
  for (const [p, list] of byPlatform.entries()) {
    if (list.length > 1) {
      const primary = list.find((x) => x.credentials?.streamKey || x.credentials?.refreshToken || x.credentials?.userToken) || list[0];
      for (const other of list) {
        if (other !== primary) {
          primary.credentials = { ...(other.credentials || {}), ...(primary.credentials || {}) };
          if (other.enabled) primary.enabled = true;
          if (other.status === 'valid') primary.status = 'valid';
        }
      }
      finalDests.push(primary);
    } else {
      finalDests.push(list[0]);
    }
  }

  return finalDests;
}

/**
 * Load Destinations from LocalStorage with Seamless Legacy Migration
 */
function loadDestinations() {
  const raw = localStorage.getItem('simple_streamer_destinations');
  if (raw) {
    try {
      state.destinations = deduplicateDestinations(JSON.parse(raw));
    } catch (_) {
      state.destinations = [];
    }
  } else {
    // Migrate legacy single-account data if present
    state.destinations = [];
    const ytToken = localStorage.getItem('simple_streamer_yt_token');
    const ytStreamId = localStorage.getItem('simple_streamer_yt_stream_id');
    const ytChannel = localStorage.getItem('simple_streamer_yt_channel') || 'YouTube Channel';

    if (ytToken) {
      state.destinations.push({
        id: 'yt_legacy_' + Date.now(),
        platform: 'youtube',
        name: ytChannel,
        accountName: ytChannel,
        enabled: true,
        status: 'valid',
      statusWarning: null,
      statusError: null,
        credentials: {
          refreshToken: ytToken,
          streamId: ytStreamId,
        },
      });
    }

    const fbPageId = localStorage.getItem('simple_streamer_fb_page_id');
    const fbToken = localStorage.getItem('simple_streamer_fb_token');
    const fbName = localStorage.getItem('simple_streamer_fb_name') || 'Facebook Page';

    if (fbPageId && fbToken) {
      state.destinations.push({
        id: 'fb_' + fbPageId,
        platform: 'facebook',
        name: fbName,
        accountName: fbName,
        enabled: true,
        status: 'valid',
      statusWarning: null,
      statusError: null,
        credentials: {
          pageId: fbPageId,
          accessToken: fbToken,
        },
      });
    }

    if (state.destinations.length > 0) {
      saveDestinations();
    }
  }

  state.destinations = deduplicateDestinations(state.destinations);

  // Ensure exactly one destination is designated as primary
  if (state.destinations.length > 0) {
    const hasPrimary = state.destinations.some((d) => d.isPrimary);
    if (!hasPrimary) {
      state.destinations[0].isPrimary = true;
    }
  }

  // Always query bridge remote-config to sync and merge server destinations
  fetch('http://127.0.0.1:45455/remote-config')
    .then((r) => r.json())
    .then((cfg) => {
      if (cfg && (cfg.hwid || cfg.machineId)) {
        cachedBridgeHwid = (cfg.hwid || cfg.machineId).trim();
        localStorage.setItem('simple_streamer_hwid', cachedBridgeHwid);
      }
      if (cfg && cfg.destinations && Array.isArray(cfg.destinations) && cfg.destinations.length > 0) {
        if (!state.destinations || state.destinations.length === 0) {
          state.destinations = deduplicateDestinations(cfg.destinations);
          if (state.destinations.length > 0 && !state.destinations.some((d) => d.isPrimary)) {
            state.destinations[0].isPrimary = true;
          }
          saveDestinations();
          renderDestinationsPills();
          renderDestinationsList();
          updateActionBtnState();
        } else {
          let merged = false;
          cfg.destinations.forEach((sd) => {
            const loc = state.destinations.find((d) => d.id === sd.id || d.platform === sd.platform);
            if (!loc) {
              state.destinations.push(sd);
              merged = true;
            } else if (!loc.credentials && sd.credentials) {
              loc.credentials = sd.credentials;
              merged = true;
            }
          });
          if (merged) {
            state.destinations = deduplicateDestinations(state.destinations);
            if (!state.destinations.some((d) => d.isPrimary)) {
              state.destinations[0].isPrimary = true;
            }
            saveDestinations();
            renderDestinationsPills();
            renderDestinationsList();
            updateActionBtnState();
          }
        }
      }
    })
    .catch(() => {});

  renderDestinationsPills();
  renderDestinationsList();
  updateSettingsMenuSubtitles();
  syncNativePluginConfig();
}

/**
 * Set a specific destination as the Primary Broadcast Platform (OBS Core Output)
 */
function setPrimaryDestination(destId) {
  let changed = false;
  state.destinations.forEach((d) => {
    const shouldBePrimary = d.id === destId;
    if (d.isPrimary !== shouldBePrimary) {
      d.isPrimary = shouldBePrimary;
      changed = true;
    }
  });
  if (changed) {
    saveDestinations();
    const primary = state.destinations.find((d) => d.id === destId);
    logDiag(`★ Set "${primary?.name || destId}" as Primary Broadcast Platform (OBS Core Output)`);
  }
}

/**
 * Returns the active Primary destination for the current runtime broadcast session.
 * 1. If the user-designated primary destination (from Settings) is currently enabled, it is primary.
 * 2. If the designated primary is currently deactivated on the main page, falls back to the first active/enabled destination.
 * 3. As soon as the designated primary is re-enabled on the main page, it automatically reclaims priority.
 * 4. Falls back to designated primary or first destination if none are enabled.
 */
function getActivePrimaryDestination() {
  if (!state.destinations || state.destinations.length === 0) return null;
  const designated = state.destinations.find((d) => d.isPrimary);
  if (designated && designated.enabled) {
    return designated;
  }
  const fallback = state.destinations.find((d) => d.enabled);
  if (fallback) {
    return fallback;
  }
  return designated || state.destinations[0] || null;
}

/**
 * Save Destinations to LocalStorage and update UI
 */
function saveDestinations() {
  state.destinations = deduplicateDestinations(state.destinations);
  localStorage.setItem('simple_streamer_destinations', JSON.stringify(state.destinations));
  renderDestinationsPills();
  renderDestinationsList();
  updateSettingsMenuSubtitles();
  syncNativePluginConfig();
  updateActionBtnState();

  // Save full state to bridge so broadcast_state.json stays in sync
  fetch('http://127.0.0.1:45455/save-state-destinations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ destinations: state.destinations }),
  }).catch(() => {});

  // Real-time sync to Mobile Remotes
  if (state.obs && state.obs.isConnected) {
    state.obs.call('BroadcastCustomEvent', {
      eventData: {
        action: 'METADATA_CHANGED',
        destinations: (state.destinations || []).map((d) => ({
          id: d.id,
          name: d.name || d.platform,
          platform: d.platform,
          enabled: d.enabled,
        })),
      },
    }).catch(() => {});
  }

  // Atomically persist all destination enabled states to local bridge in one shot
  const bridgeUrl = (window.location.port === '45455' ? window.location.origin : 'http://127.0.0.1:45455');
  fetch(`${bridgeUrl}/sync-destinations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      destinations: (state.destinations || []).map((d) => ({
        id: d.id,
        enabled: d.enabled !== false,
      })),
    }),
  }).catch(() => {});
}

/**
 * Render Destination Pills in Main Control View
 */
function renderDestinationsPills() {
  if (!el.destinationsPills) return;
  el.destinationsPills.innerHTML = '';

  if (state.destinations.length === 0) {
    const emptyBtn = document.createElement('button');
    emptyBtn.type = 'button';
    emptyBtn.className = 'dest-pill dest-pill-empty';
    emptyBtn.textContent = t('connectFirstPlatform');
    emptyBtn.onclick = () => navigateTo('destinations');
    el.destinationsPills.appendChild(emptyBtn);
    return;
  }

  const activePrimary = getActivePrimaryDestination();

  state.destinations.forEach((dest) => {
    const isRuntimePrimary = Boolean(dest.enabled && activePrimary && activePrimary.id === dest.id);
    const isInvalid = dest.status === 'invalid' && !dest.credentials?.streamKey && !dest.streamKey;
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = `dest-pill ${dest.enabled ? 'active' : 'disabled'}${isInvalid ? ' invalid' : ''}`;
    pill.title = isInvalid
      ? `${dest.name} — ${dest.statusError || 'Invalid or expired credentials. Open Settings → Destinations to reconnect.'}`
      : isRuntimePrimary
        ? (state.isStreaming ? `${dest.name} (${t('anchorPlatformTitle')}) - ${t('anchorPlatformTip')}` : `${dest.name} (${t('primaryBadge')})`)
        : `${dest.name}`;

    const icon = PLATFORM_ICONS[dest.platform] || '';
    const dotHtml = isInvalid
      ? '<span class="dest-pill-dot invalid" aria-hidden="true"></span>'
      : (dest.enabled ? '<span class="dest-pill-dot" aria-hidden="true"></span>' : '');
    pill.innerHTML = `${icon}<span>${escapeHtml(dest.name)}</span>${dotHtml}`;
    pill.onclick = () => {
      if (state.isStreaming) {
        if (isRuntimePrimary && dest.enabled) {
          if (!confirm(t('confirmAnchorToggle', { name: dest.name }))) {
            return;
          }
        }
        dest.enabled = !dest.enabled;
      } else {
        dest.enabled = !dest.enabled;
        // The designated primary set in Settings remains permanent in dest.isPrimary.
        // getActivePrimaryDestination() automatically promotes the next active channel
        // when deactivated, and restores priority immediately when re-enabled.
      }
      saveDestinations();
    };

    el.destinationsPills.appendChild(pill);
  });
}

/**
 * Render Destination Cards in Settings View
 */
function renderDestinationsList() {
  if (!el.destinationsList) return;
  el.destinationsList.innerHTML = '';

  if (state.destinations.length === 0) {
    el.destinationsList.innerHTML = `
      <div class="destinations-empty">
        ${t('noDestinationsConfigured')}
      </div>
    `;
    return;
  }

  state.destinations.forEach((dest) => {
    const hasStreamKey = Boolean(dest.credentials?.streamKey || dest.streamKey);
    const isInvalid = dest.status === 'invalid' && !hasStreamKey;
    const card = document.createElement('div');
    card.className = `destination-card${isInvalid ? ' destination-card--invalid' : ''}`;

    const icon = PLATFORM_ICONS[dest.platform] || '';
    const hasRefreshToken = Boolean(dest.credentials?.refreshToken);
    const hasOAuth = !!(
      dest.credentials?.userToken ||
      dest.credentials?.refreshToken ||
      dest.credentials?.accessToken
    );
    // If the destination has a stream key or refresh token, background refresh / RTMP handles it automatically.
    // Never show "Sync Token" if a valid key or refresh token exists.
    const needsAuthSync = (dest.platform === 'twitch' || dest.platform === 'kick') && !hasStreamKey && !hasRefreshToken && !hasOAuth;
    const authSyncHtml = needsAuthSync
      ? `<button type="button" class="btn-sync-token" id="sync_${dest.id}" title="${t('syncTokenTip')}">${t('syncToken')}</button>`
      : '';

    const isPri = !!dest.isPrimary;
    const primaryControlHtml = isPri
      ? `<div class="badge-primary-wrapper">
          <span class="badge-primary">${t('primaryBadge')}</span>
          <div class="badge-tooltip">
            <strong style="color: var(--color-warn-ink); display: block; margin-bottom: 2px;">${t('anchorPlatformTitle')}</strong>
            ${t('anchorPlatformTip')}
          </div>
        </div>`
      : `<button type="button" class="btn-make-primary" id="pri_${dest.id}" title="${t('makePrimary')}">${t('makePrimary')}</button>`;

    const canReconnect = ['youtube', 'facebook', 'twitch', 'kick'].includes(dest.platform);
    const errorReason = dest.statusError || 'Credentials expired or invalid. Reconnect or remove this destination.';
    const errorHtml = isInvalid
      ? `<div class="destination-card-error">
          <span class="destination-card-error-text">${escapeHtml(errorReason)}</span>
          ${canReconnect ? `<button type="button" class="btn-reconnect-dest" id="reconn_${dest.id}">Reconnect</button>` : ''}
        </div>`
      : '';

    card.innerHTML = `
      <div class="destination-card-row">
        <div class="destination-card-left">
          ${icon}
          <span class="destination-name">${escapeHtml(dest.name)}</span>
        </div>
        <div class="destination-card-right">
          ${primaryControlHtml}
          ${authSyncHtml}
          <button type="button" class="btn-icon-del" id="del_${dest.id}" title="${t('removeDestinationTip')}" aria-label="${t('removeDestinationTip')}">${UI_ICONS.close}</button>
        </div>
      </div>
      ${errorHtml}
    `;

    // Reconnect invalid destination
    const reconnBtn = card.querySelector(`#reconn_${dest.id}`);
    if (reconnBtn) {
      reconnBtn.onclick = () => {
        if (dest.platform === 'youtube' && el.btnAddYt) el.btnAddYt.click();
        else if (dest.platform === 'facebook' && el.btnAddFb) el.btnAddFb.click();
        else if (dest.platform === 'twitch' && el.btnAddTwitch) el.btnAddTwitch.click();
        else if (dest.platform === 'kick' && el.btnAddKick) el.btnAddKick.click();
      };
    }

    // Set Primary destination handler
    const priBtn = card.querySelector(`#pri_${dest.id}`);
    if (priBtn) {
      priBtn.onclick = () => setPrimaryDestination(dest.id);
    }

    // Re-sync auth token
    const syncBtn = card.querySelector(`#sync_${dest.id}`);
    if (syncBtn) {
      syncBtn.onclick = () => {
        if (dest.platform === 'twitch' && el.btnAddTwitch) el.btnAddTwitch.click();
        if (dest.platform === 'kick' && el.btnAddKick) el.btnAddKick.click();
      };
    }

    // Delete destination
    const delBtn = card.querySelector(`#del_${dest.id}`);
    delBtn.onclick = () => {
      if (confirm(t('confirmRemoveDest', { name: dest.name }))) {
        state.destinations = state.destinations.filter((d) => d.id !== dest.id);
        if (isPri && state.destinations.length > 0) {
          state.destinations[0].isPrimary = true;
        }
        saveDestinations();
      }
    };

    el.destinationsList.appendChild(card);
  });
}

/**
 * Validate Single Destination via Backend API
 */
async function validateSingleDestination(destId) {
  const dest = state.destinations.find((d) => d.id === destId);
  if (!dest) return;

  try {
    const res = await fetch(`${state.config.backendUrl}/api/validate-destination`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(state.config.apiKey ? { 'x-api-key': state.config.apiKey } : {}),
      },
      body: JSON.stringify({ destination: dest }),
    });

    const data = await res.json();
    const hasDirectKey = !!(dest.credentials?.streamKey || dest.streamKey);
    if (data.valid || hasDirectKey) {
      dest.status = 'valid';
      dest.statusError = null;
      dest.statusWarning = data.valid ? null : data.error;
    } else {
      dest.status = 'invalid';
      dest.statusError = data.error || null;
    }
    if (data.channelName && !dest.name) dest.name = data.channelName;
    if (data.streamKey && !dest.credentials.streamKey) dest.credentials.streamKey = data.streamKey;
    if (data.streamName && !dest.credentials.streamName) dest.credentials.streamName = data.streamName;
    if (data.ingestionAddress && !dest.credentials.ingestionAddress) dest.credentials.ingestionAddress = data.ingestionAddress;
  } catch (err) {
    const hasDirectKey = !!(dest.credentials?.streamKey || dest.streamKey);
    if (hasDirectKey) {
      dest.status = 'valid';
      dest.statusError = null;
      dest.statusWarning = null;
    } else {
      dest.status = 'invalid';
      dest.statusError = err.message;
    }
  }

  saveDestinations();
}

/**
 * Global Health Check across ALL Active Destinations
 */
async function validateAllDestinations() {
  if (state.destinations.length === 0) return;

  state.destinations.forEach((d) => {
    d.status = 'checking';
    d.statusError = null;
  });
  renderDestinationsPills();
  renderDestinationsList();

  logDiag('⚡ Running global validation across all stream destinations...');

  try {
    const res = await fetch(`${state.config.backendUrl}/api/validate-all-destinations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(state.config.apiKey ? { 'x-api-key': state.config.apiKey } : {}),
      },
      body: JSON.stringify({ destinations: state.destinations }),
    });

    if (!res.ok) {
      throw new Error(`Health check returned HTTP ${res.status}`);
    }

    const data = await res.json();
    if (Array.isArray(data.results)) {
      data.results.forEach((r) => {
        const found = state.destinations.find((d) => d.id === r.id);
        if (found) {
          const hasDirectKey = !!(found.credentials?.streamKey || found.streamKey);
          if (r.valid) {
            found.status = 'valid';
            found.statusError = null;
            found.statusWarning = null;
          } else if (hasDirectKey) {
            // Direct stream key is present; video broadcast works directly without manual token intervention
            found.status = 'valid';
            found.statusError = null;
            found.statusWarning = null;
            logDiag(`✓ Destination "${found.name}": RTMP stream key ready.`);
          } else {
            found.status = 'invalid';
            found.statusError = r.error || null;
          }
          if (r.channelName && !found.name) found.name = r.channelName;
          if (r.streamKey && !found.credentials?.streamKey) {
            found.credentials = found.credentials || {};
            found.credentials.streamKey = r.streamKey;
          }
          if (r.streamName && !found.credentials?.streamName) {
            found.credentials = found.credentials || {};
            found.credentials.streamName = r.streamName;
          }
          if (r.ingestionAddress && !found.credentials?.ingestionAddress) {
            found.credentials = found.credentials || {};
            found.credentials.ingestionAddress = r.ingestionAddress;
          }
          if (r.userToken) {
            found.credentials = found.credentials || {};
            found.credentials.userToken = r.userToken;
          }
          if (r.refreshToken) {
            found.credentials = found.credentials || {};
            found.credentials.refreshToken = r.refreshToken;
          }
        }
      });
    }

    saveDestinations();
    logDiag('✓ Health check completed for all destinations.');
    updateActionBtnState();
  } catch (err) {
    logDiag(`Global health check notice: ${err.message}`);
    state.destinations.forEach((d) => {
      if (d.status === 'checking') d.status = 'unknown';
    });
    renderDestinationsPills();
    renderDestinationsList();
  }
}

/**
 * Show Discovery & Confirmation Modal Card
 */
function showDiscovery(title, contentHtml, onConfirm) {
  navigateTo('destinations');
  if (el.discoveryTitle) el.discoveryTitle.textContent = title;
  if (el.discoveryBody) el.discoveryBody.innerHTML = contentHtml;
  if (el.discoveryCard) {
    el.discoveryCard.style.display = 'flex';
    el.discoveryCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  state.discoveryCallback = onConfirm;
}

function hideDiscovery() {
  if (el.discoveryCard) el.discoveryCard.style.display = 'none';
  if (el.discoveryBody) el.discoveryBody.innerHTML = '';
  state.discoveryCallback = null;
}

/**
 * Open external URL in user's default browser (cross-platform: Windows, macOS, Linux)
 * 1. Copies link to clipboard as a fail-safe for OBS Browser docks
 * 2. Sequentially dispatches ONCE to local desktop bridge (127.0.0.1 -> localhost)
 *    so only a single browser tab is ever opened
 * 3. Falls back to window.open only if local bridge is unreachable
 */
async function openExternalUrl(url) {
  if (!url) return;

  // 1. Instant Clipboard Copy (Fail-safe for OBS Browser docks)
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).catch(() => {});
    }
  } catch (_) {}

  // 2. Sequential single-shot dispatch to local desktop bridge (prevents duplicate tabs)
  const bridgeEndpoints = [
    `http://127.0.0.1:45455/open?url=${encodeURIComponent(url)}`,
    `http://localhost:45455/open?url=${encodeURIComponent(url)}`,
  ];

  let bridgeDispatched = false;

  for (const ep of bridgeEndpoints) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1200);
    try {
      await fetch(ep, { mode: 'no-cors', cache: 'no-store', signal: controller.signal });
      clearTimeout(timer);
      bridgeDispatched = true;
      break;
    } catch (_) {
      clearTimeout(timer);
    }
  }

  // 3. Fallback: If bridge is unreachable, open directly once
  if (!bridgeDispatched) {
    try {
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (_) {}
  }
}

/**
 * Setup YouTube Discovery Poll
 */
function startYouTubePoll(sessionId) {
  let attempts = 0;
  const maxAttempts = 120; // 3 minutes
  const poll = setInterval(async () => {
    attempts++;
    if (attempts > maxAttempts) {
      clearInterval(poll);
      showAlert('CONNECTION TIMEOUT', 'YouTube authorization timed out. Please try again.');
      return;
    }

    try {
      const res = await fetch(`${state.config.backendUrl}/api/auth-session?session=${sessionId}&_t=${Date.now()}`, { cache: 'no-store' });
      const data = await res.json();
      if (data.ok && data.refreshToken) {
        clearInterval(poll);
        clearAlert();
        fetch('http://127.0.0.1:45455/focus-obs', { mode: 'no-cors' }).catch(() => {});
        promptConfirmYouTube(data);
      } else if (data.error) {
        clearInterval(poll);
        showAlert('YOUTUBE ERROR', data.error);
      }
    } catch (_) {}
  }, 1500);
  return poll;
}

/**
 * Prompt User to Confirm Discovered YouTube Channel
 */
function promptConfirmYouTube(data) {
  const { refreshToken, channelTitle, streams = [] } = data;

  let streamOptions = '';
  streams.forEach((s, idx) => {
    streamOptions += `<option value="${s.id}">${s.title} (${s.resolution || 'Auto'})</option>`;
  });

  const html = `
    <div class="discovery-form">
      <div class="discovery-field">
        <label>YouTube Channel</label>
        <div class="discovery-channel-box">${escapeHtml(channelTitle)}</div>
      </div>
      ${streams.length > 0 ? `
        <div class="discovery-field">
          <label for="discYtStreamSelect">Stream Key Target</label>
          <select id="discYtStreamSelect">${streamOptions}</select>
        </div>
      ` : ''}
    </div>
  `;

  showDiscovery('Confirm YouTube Channel', html, async () => {
    const streamSelect = document.getElementById('discYtStreamSelect');
    const selectedStreamId = streamSelect ? streamSelect.value : (streams[0]?.id || null);
    const matchedStream = streams.find((s) => s.id === selectedStreamId) || streams[0];

    const dest = {
      id: 'yt_' + (selectedStreamId || Date.now()),
      platform: 'youtube',
      name: channelTitle,
      accountName: channelTitle,
      enabled: true,
      status: 'valid',
      statusWarning: null,
      statusError: null,
      credentials: {
        refreshToken,
        streamId: selectedStreamId,
        streamName: matchedStream?.streamName || '',
        ingestionAddress: matchedStream?.ingestionAddress || 'rtmp://a.rtmp.youtube.com/live2',
      },
    };

    // Replace only if the same channel/stream already exists; otherwise add as a new destination
    const existingIdx = state.destinations.findIndex(
      (d) => d.platform === 'youtube' && (
        d.id === dest.id ||
        d.accountName === channelTitle ||
        d.name === channelTitle ||
        d.name === `YouTube (${channelTitle})` ||
        (d.credentials && selectedStreamId && d.credentials.streamId === selectedStreamId)
      )
    );
    if (existingIdx >= 0) {
      const existing = state.destinations[existingIdx];
      state.destinations[existingIdx] = {
        ...existing,
        ...dest,
        id: existing.id,
        name: existing.name || dest.name,
        enabled: existing.enabled !== undefined ? existing.enabled : true,
        status: 'valid',
      statusWarning: null,
      statusError: null,
        statusWarning: null,
        statusError: null,
        credentials: {
          ...existing.credentials,
          ...dest.credentials,
        },
      };
    } else {
      state.destinations.push(dest);
    }

    saveDestinations();
    hideDiscovery();
    clearAlert();
    logDiag(`✓ Added YouTube Channel: ${channelTitle}`);

    // Trigger validation across ALL platforms
    await validateAllDestinations();
  });
}

/**
 * Setup Facebook Discovery Poll
 */
function startFacebookPoll(sessionId) {
  let attempts = 0;
  const maxAttempts = 120; // 3 minutes
  const poll = setInterval(async () => {
    attempts++;
    if (attempts > maxAttempts) {
      clearInterval(poll);
      showAlert('CONNECTION TIMEOUT', 'Facebook authorization timed out. Please try again.');
      return;
    }

    try {
      const res = await fetch(`${state.config.backendUrl}/api/auth-session?session=${sessionId}&_t=${Date.now()}`, { cache: 'no-store' });
      const data = await res.json();
      if (data.ok && data.pages && data.pages.length > 0) {
        clearInterval(poll);
        clearAlert();
        fetch('http://127.0.0.1:45455/focus-obs', { mode: 'no-cors' }).catch(() => {});
        promptConfirmFacebook(data);
      } else if (data.ok && data.pages && data.pages.length === 0) {
        clearInterval(poll);
        showAlert('NO ELIGIBLE PAGES', 'Facebook authorized successfully, but no Pages eligible for Live Video broadcasting were found. Meta requires at least 100 followers.');
      } else if (data.error) {
        clearInterval(poll);
        showAlert('FACEBOOK ERROR', data.error);
      }
    } catch (_) {}
  }, 1500);
  return poll;
}

/**
 * Prompt User to Confirm Discovered Facebook Pages
 */
function promptConfirmFacebook(data) {
  const { pages = [] } = data;

  let checklistHtml = '';
  pages.forEach((page) => {
    checklistHtml += `
      <label class="discovery-item">
        <input type="checkbox" name="discFbPage" value="${page.id}" data-name="${encodeURIComponent(page.name)}" data-token="${encodeURIComponent(page.accessToken)}" checked />
        <span style="font-weight: 700; color: #fff;">${page.name}</span>
      </label>
    `;
  });

  const html = `
    <div style="margin-bottom: 8px;">
      <div style="font-weight: 700; color: #fff; margin-bottom: 4px;">Found ${pages.length} Facebook Page(s):</div>
      <p style="font-size: 10px; color: #94a3b8; margin: 0 0 8px 0;">Select which specific Pages you want to add to Simple Streamer:</p>
      <div class="discovery-checklist">${checklistHtml}</div>
    </div>
  `;

  showDiscovery('Select Facebook Pages', html, async () => {
    const checkboxes = document.querySelectorAll('input[name="discFbPage"]:checked');
    if (checkboxes.length === 0) {
      showAlert('SELECTION REQUIRED', 'Please check at least one Facebook Page to add.');
      return;
    }

    checkboxes.forEach((cb) => {
      const pageId = cb.value;
      const pageName = decodeURIComponent(cb.dataset.name);
      const accessToken = decodeURIComponent(cb.dataset.token);

      const dest = {
        id: 'fb_' + pageId,
        platform: 'facebook',
        name: pageName,
        accountName: pageName,
        enabled: true,
        status: 'valid',
      statusWarning: null,
      statusError: null,
        credentials: {
          pageId,
          accessToken,
        },
      };

      const existingIdx = state.destinations.findIndex(
        (d) => d.platform === 'facebook' && (
          d.id === dest.id ||
          (pageId && d.credentials?.pageId === pageId) ||
          d.name === pageName ||
          d.name === `Facebook (${pageName})` ||
          d.accountName === pageName
        )
      );
      if (existingIdx >= 0) {
        const existing = state.destinations[existingIdx];
        state.destinations[existingIdx] = {
          ...existing,
          ...dest,
          id: existing.id,
          name: existing.name || dest.name,
          enabled: existing.enabled !== undefined ? existing.enabled : true,
          credentials: {
            ...existing.credentials,
            ...dest.credentials,
          },
        };
      } else {
        state.destinations.push(dest);
      }
    });

    saveDestinations();
    hideDiscovery();
    clearAlert();
    logDiag(`✓ Added ${checkboxes.length} Facebook Page(s).`);

    // Trigger validation across ALL platforms
    await validateAllDestinations();
  });
}

/**
 * Setup Twitch Discovery Poll
 */
function startTwitchPoll(sessionId, authUrl = '') {
  let attempts = 0;
  const maxAttempts = 120; // 3 minutes
  const poll = setInterval(async () => {
    attempts++;
    if (attempts > maxAttempts) {
      clearInterval(poll);
      showAlert('Connection timed out', 'Twitch sign-in timed out. Please try again.', [], 'warning');
      return;
    }

    try {
      const res = await fetch(`${state.config.backendUrl}/api/auth-session?session=${sessionId}&_t=${Date.now()}`, { cache: 'no-store' });
      const data = await res.json();
      if (data.ok && data.userToken) {
        clearInterval(poll);
        clearAlert();
        fetch('http://127.0.0.1:45455/focus-obs', { mode: 'no-cors' }).catch(() => {});
        promptConfirmTwitch(data);
      } else if (data.error) {
        clearInterval(poll);
        showAlert('Twitch error', data.error, [], 'error');
      }
    } catch (_) {}
  }, 1500);

  const actions = [];
  if (authUrl) {
    actions.push({
      label: 'Copy Link',
      onClick: () => {
        navigator.clipboard.writeText(authUrl).catch(() => {});
        showAlert('Link copied', 'Paste the link into your browser to continue.', [], 'success');
        setTimeout(() => {
          if (el.discoveryCard && el.discoveryCard.style.display !== 'none') return;
          showAlert('Connecting Twitch', 'Waiting for Twitch sign-in in your browser...', actions, 'info');
        }, 1500);
      },
    });
  }
  actions.push({ label: 'Use Stream Key', onClick: () => { clearInterval(poll); promptAddTwitch(); } });
  actions.push({ label: 'Cancel', onClick: () => { clearInterval(poll); clearAlert(); } });

  showAlert('Connecting Twitch', 'Finish signing in with Twitch in your browser to link your channel.', actions, 'info');
  return poll;
}

function promptConfirmTwitch(data) {
  const { channelName, broadcasterId, streamKey, userToken, serverUrl, refreshToken } = data;
  const html = `
    <div class="discovery-form">
      <div class="discovery-field">
        <label>Twitch Channel</label>
        <div class="discovery-channel-box">${escapeHtml(channelName)}</div>
      </div>
      <p class="discovery-note">Stream key and title updates linked automatically.</p>
    </div>
  `;

  showDiscovery('Confirm Twitch Channel', html, async () => {
    const dest = {
      id: 'twitch_' + (broadcasterId || Date.now()),
      platform: 'twitch',
      name: `Twitch (${channelName})`,
      accountName: channelName,
      enabled: true,
      status: 'valid',
      statusWarning: null,
      statusError: null,
      credentials: {
        broadcasterId,
        channelName,
        streamKey,
        userToken,
        refreshToken: refreshToken || null,
        serverUrl: serverUrl || 'rtmp://live.twitch.tv/app/',
      },
    };

    const existingIdx = state.destinations.findIndex(
      (d) => d.platform === 'twitch' && (
        (broadcasterId && (d.credentials?.broadcasterId === broadcasterId || d.id === 'twitch_' + broadcasterId)) ||
        d.accountName === channelName ||
        d.credentials?.channelName === channelName ||
        d.name === channelName ||
        d.name === `Twitch (${channelName})`
      )
    );

    if (existingIdx >= 0) {
      const existing = state.destinations[existingIdx];
      state.destinations[existingIdx] = {
        ...existing,
        ...dest,
        id: existing.id,
        name: existing.name || dest.name,
        enabled: existing.enabled !== undefined ? existing.enabled : true,
        status: 'valid',
      statusWarning: null,
      statusError: null,
        statusWarning: null,
        statusError: null,
        credentials: {
          ...existing.credentials,
          ...dest.credentials,
        },
      };
    } else {
      state.destinations.push(dest);
    }

    saveDestinations();
    hideDiscovery();
    logDiag(`✓ Added Twitch Channel: ${channelName}`);
    await validateAllDestinations();
  });
}

/**
 * Setup Kick Discovery Poll
 */
function startKickPoll(sessionId, authUrl = '') {
  let attempts = 0;
  const maxAttempts = 120; // 3 minutes
  const poll = setInterval(async () => {
    attempts++;
    if (attempts > maxAttempts) {
      clearInterval(poll);
      showAlert('Connection timed out', 'Kick sign-in timed out. Please try again.', [], 'warning');
      return;
    }

    try {
      const res = await fetch(`${state.config.backendUrl}/api/auth-session?session=${sessionId}&_t=${Date.now()}`, { cache: 'no-store' });
      const data = await res.json();
      if (data.ok && (data.userToken || data.channelName)) {
        clearInterval(poll);
        clearAlert();
        fetch('http://127.0.0.1:45455/focus-obs', { mode: 'no-cors' }).catch(() => {});
        promptConfirmKick(data);
      } else if (data.error) {
        clearInterval(poll);
        showAlert('Kick error', data.error, [], 'error');
      }
    } catch (_) {}
  }, 1500);

  const actions = [];
  if (authUrl) {
    actions.push({
      label: 'Copy Link',
      onClick: () => {
        navigator.clipboard.writeText(authUrl).catch(() => {});
        showAlert('Link copied', 'Paste the link into your browser to continue.', [], 'success');
        setTimeout(() => {
          if (el.discoveryCard && el.discoveryCard.style.display !== 'none') return;
          showAlert('Connecting Kick', 'Waiting for Kick sign-in in your browser...', actions, 'info');
        }, 1500);
      },
    });
  }
  actions.push({ label: 'Use Stream Key', onClick: () => { clearInterval(poll); promptAddKick(); } });
  actions.push({ label: 'Cancel', onClick: () => { clearInterval(poll); clearAlert(); } });

  showAlert('Connecting Kick', 'Finish signing in with Kick in your browser to link your channel.', actions, 'info');
  return poll;
}

function promptConfirmKick(data) {
  const { channelName, userToken, serverUrl, streamKey: fetchedStreamKey, refreshToken } = data;
  const hasAutoKey = Boolean(fetchedStreamKey);

  const html = `
    <div class="discovery-form">
      <div class="discovery-field">
        <label>Kick Channel</label>
        <div class="discovery-channel-box">${escapeHtml(channelName)}</div>
      </div>
      ${hasAutoKey ? `
        <p class="discovery-note">Stream key and title updates linked automatically.</p>
      ` : `
        <div class="discovery-field">
          <div class="discovery-field-header">
            <label for="discKickKey">Stream Key</label>
            <button type="button" id="btnOpenKickDash" class="discovery-link-btn">Open Kick Settings ↗</button>
          </div>
          <input type="password" id="discKickKey" class="mono-input" placeholder="sk_..." />
        </div>
      `}
    </div>
  `;

  showDiscovery('Confirm Kick Channel', html, async () => {
    const keyInput = document.getElementById('discKickKey');
    const finalStreamKey = fetchedStreamKey || keyInput?.value.trim();
    if (!finalStreamKey) {
      showAlert('STREAM KEY REQUIRED', 'Please enter your Kick stream key.');
      return;
    }

    const dest = {
      id: 'kick_' + channelName.replace(/[^a-zA-Z0-9_-]/g, ''),
      platform: 'kick',
      name: `Kick (${channelName})`,
      accountName: channelName,
      enabled: true,
      status: 'valid',
      statusWarning: null,
      statusError: null,
      credentials: {
        channelSlug: channelName,
        streamKey: finalStreamKey,
        userToken,
        refreshToken: refreshToken || null,
        serverUrl: serverUrl || 'rtmps://fa723ac112e7.global-contribute.live-video.net:443/app/',
      },
    };

    const existingIdx = state.destinations.findIndex(
      (d) => d.platform === 'kick' && (
        (channelName && d.credentials?.channelSlug === channelName) ||
        d.accountName === channelName ||
        d.name === channelName ||
        d.name === `Kick (${channelName})`
      )
    );

    if (existingIdx >= 0) {
      const existing = state.destinations[existingIdx];
      state.destinations[existingIdx] = {
        ...existing,
        ...dest,
        id: existing.id,
        name: existing.name || dest.name,
        enabled: existing.enabled !== undefined ? existing.enabled : true,
        status: 'valid',
      statusWarning: null,
      statusError: null,
        statusWarning: null,
        statusError: null,
        credentials: {
          ...existing.credentials,
          ...dest.credentials,
        },
      };
    } else {
      state.destinations.push(dest);
    }

    saveDestinations();
    hideDiscovery();
    logDiag(`✓ Added Kick Channel: ${channelName}`);
    await validateAllDestinations();
  });

  const btnDash = document.getElementById('btnOpenKickDash');
  if (btnDash) {
    btnDash.onclick = () => openExternalUrl('https://kick.com/dashboard/settings/stream');
  }
}

/**
 * Prompt User to Configure YouTube Destination (Pro 1-Click OAuth or Manual Stream Key)
 */
function promptAddYouTube() {
  const isPro = Boolean(currentAccountSession && (currentAccountSession.isPro || currentAccountSession.is_founding_member));
  if (isPro) {
    startYouTubeOAuthFlow();
  } else {
    promptManualYouTubeKey(false);
  }
}

async function startYouTubeOAuthFlow() {
  prepareAuthSessions();
  const authUrl = state.ytAuthUrl;
  await openExternalUrl(authUrl);
  logDiag('Waiting for YouTube authorization in browser...');
  const ytPoll = startYouTubePoll(state.ytSessionId);
  const stopYtPoll = () => { if (ytPoll) clearInterval(ytPoll); };
  const actions = [
    {
      label: 'Copy Link',
      onClick: () => {
        navigator.clipboard.writeText(authUrl).catch(() => {});
        showAlert('Link copied', 'Paste the link into your browser to continue.', [], 'success');
        setTimeout(() => {
          if (el.discoveryCard && el.discoveryCard.style.display !== 'none') return;
          showAlert('Connecting YouTube', 'Waiting for YouTube sign-in in your browser...', actions, 'info');
        }, 1500);
      },
    },
    { label: 'Use Stream Key', onClick: () => { stopYtPoll(); promptManualYouTubeKey(true); } },
    { label: 'Cancel', onClick: () => { stopYtPoll(); clearAlert(); } },
  ];
  showAlert('Connecting YouTube', 'Finish signing in with Google in your browser to link your channel.', actions, 'info');
}

function promptManualYouTubeKey(isProUser = false) {
  const isPro = Boolean(isProUser || (currentAccountSession && (currentAccountSession.isPro || currentAccountSession.is_founding_member)));
  const offer = getProOffer();

  const headerNotice = isPro
    ? `
      <div class="discovery-switch-row">
        <span>Using manual stream key</span>
        <button type="button" id="btnSwitchToYtOAuth" class="discovery-link-btn">Sign in with Google ↗</button>
      </div>
    `
    : `
      <div class="discovery-switch-row">
        <span>Sign in with Google on Pro</span>
        <button type="button" id="btnYtUpgradePro" class="discovery-link-btn">Upgrade ↗</button>
      </div>
    `;

  const html = `
    <div class="discovery-form">
      ${headerNotice}

      <div class="discovery-field">
        <label for="ytChannelName">Channel Name</label>
        <input type="text" id="ytChannelName" placeholder="My YouTube Channel" value="YouTube Live" />
      </div>

      <div class="discovery-field">
        <div class="discovery-field-header">
          <label for="ytStreamKey">YouTube Stream Key</label>
          <button type="button" id="btnOpenYtStudio" class="discovery-link-btn">YouTube Studio ↗</button>
        </div>
        <input type="password" id="ytStreamKey" class="mono-input" placeholder="xxxx-xxxx-xxxx-xxxx-xxxx" />
      </div>
    </div>
  `;

  showDiscovery('Add YouTube Destination', html, async () => {
    const channelName = (document.getElementById('ytChannelName')?.value || 'YouTube Live').trim();
    const streamKey = (document.getElementById('ytStreamKey')?.value || '').trim();

    if (!streamKey) {
      showAlert('STREAM KEY REQUIRED', 'Please enter your YouTube stream key from YouTube Studio Live dashboard.', [], 'warning');
      return;
    }

    const dest = {
      id: 'yt_' + Date.now(),
      platform: 'youtube',
      name: channelName,
      accountName: channelName,
      enabled: true,
      status: 'valid',
      statusWarning: null,
      statusError: null,
      credentials: {
        serverUrl: 'rtmp://a.rtmp.youtube.com/live2',
        streamKey,
      },
    };

    state.destinations.push(dest);
    if (!state.destinations.some((d) => d.isPrimary)) {
      dest.isPrimary = true;
    }
    saveDestinations();
    hideDiscovery();
    renderDestinationsList();
    renderDestinationsPills();
    syncNativePluginConfig();
    updateActionBtnState();
    logDiag(`✓ Added YouTube Stream Key Destination: ${channelName}`);
    showAlert('YOUTUBE ADDED', `Added ${channelName} to your broadcast destinations.`, [], 'success');
  });

  const btnUp = document.getElementById('btnYtUpgradePro');
  if (btnUp) {
    btnUp.onclick = () => openExternalUrl(offer.paymentUrl);
  }
  const btnStudio = document.getElementById('btnOpenYtStudio');
  if (btnStudio) {
    btnStudio.onclick = () => openExternalUrl('https://studio.youtube.com/channel/UC/livestreaming');
  }
  const btnSwitchOAuth = document.getElementById('btnSwitchToYtOAuth');
  if (btnSwitchOAuth) {
    btnSwitchOAuth.onclick = () => {
      hideDiscovery();
      startYouTubeOAuthFlow();
    };
  }
}

/**
 * Prompt User to Configure Facebook Destination (Pro 1-Click OAuth or Manual Stream Key)
 */
function promptAddFacebook() {
  const isPro = Boolean(currentAccountSession && (currentAccountSession.isPro || currentAccountSession.is_founding_member));
  if (isPro) {
    startFacebookOAuthFlow();
  } else {
    promptManualFacebookKey(false);
  }
}

async function startFacebookOAuthFlow() {
  prepareAuthSessions();
  const authUrl = state.fbAuthUrl;
  await openExternalUrl(authUrl);
  logDiag('Waiting for Facebook authorization in browser...');
  const fbPoll = startFacebookPoll(state.fbSessionId);
  const stopFbPoll = () => { if (fbPoll) clearInterval(fbPoll); };
  const actions = [
    {
      label: 'Copy Link',
      onClick: () => {
        navigator.clipboard.writeText(authUrl).catch(() => {});
        showAlert('Link copied', 'Paste the link into your browser to continue.', [], 'success');
        setTimeout(() => {
          if (el.discoveryCard && el.discoveryCard.style.display !== 'none') return;
          showAlert('Connecting Facebook', 'Waiting for Facebook sign-in in your browser...', actions, 'info');
        }, 1500);
      },
    },
    { label: 'Use Stream Key', onClick: () => { stopFbPoll(); promptManualFacebookKey(true); } },
    { label: 'Cancel', onClick: () => { stopFbPoll(); clearAlert(); } },
  ];
  showAlert('Connecting Facebook', 'Finish signing in with Facebook in your browser to link your Page.', actions, 'info');
}

function promptManualFacebookKey(isProUser = false) {
  const isPro = Boolean(isProUser || (currentAccountSession && (currentAccountSession.isPro || currentAccountSession.is_founding_member)));
  const offer = getProOffer();

  const headerNotice = isPro
    ? `
      <div class="discovery-switch-row">
        <span>Using manual stream key</span>
        <button type="button" id="btnSwitchToFbOAuth" class="discovery-link-btn">Sign in with Facebook ↗</button>
      </div>
    `
    : `
      <div class="discovery-switch-row">
        <span>Sign in with Facebook on Pro</span>
        <button type="button" id="btnFbUpgradePro" class="discovery-link-btn">Upgrade ↗</button>
      </div>
    `;

  const html = `
    <div class="discovery-form">
      ${headerNotice}

      <div class="discovery-field">
        <label for="fbPageName">Page Name</label>
        <input type="text" id="fbPageName" placeholder="My Facebook Page" value="Facebook Live" />
      </div>

      <div class="discovery-field">
        <div class="discovery-field-header">
          <label for="fbStreamKey">Facebook Stream Key</label>
          <button type="button" id="btnOpenFbProducer" class="discovery-link-btn">Live Producer ↗</button>
        </div>
        <input type="password" id="fbStreamKey" class="mono-input" placeholder="FB-..." />
      </div>
    </div>
  `;

  showDiscovery('Add Facebook Destination', html, async () => {
    const pageName = (document.getElementById('fbPageName')?.value || 'Facebook Live').trim();
    const streamKey = (document.getElementById('fbStreamKey')?.value || '').trim();

    if (!streamKey) {
      showAlert('STREAM KEY REQUIRED', 'Please enter your Facebook stream key from Live Producer.', [], 'warning');
      return;
    }

    const dest = {
      id: 'fb_' + Date.now(),
      platform: 'facebook',
      name: pageName,
      accountName: pageName,
      enabled: true,
      status: 'valid',
      statusWarning: null,
      statusError: null,
      credentials: {
        serverUrl: 'rtmps://live-api-s.facebook.com:443/rtmp/',
        streamKey,
      },
    };

    state.destinations.push(dest);
    if (!state.destinations.some((d) => d.isPrimary)) {
      dest.isPrimary = true;
    }
    saveDestinations();
    hideDiscovery();
    renderDestinationsList();
    renderDestinationsPills();
    syncNativePluginConfig();
    updateActionBtnState();
    logDiag(`✓ Added Facebook Stream Key Destination: ${pageName}`);
    showAlert('FACEBOOK ADDED', `Added ${pageName} to your broadcast destinations.`, [], 'success');
  });

  const btnUp = document.getElementById('btnFbUpgradePro');
  if (btnUp) {
    btnUp.onclick = () => openExternalUrl(offer.paymentUrl);
  }
  const btnProd = document.getElementById('btnOpenFbProducer');
  if (btnProd) {
    btnProd.onclick = () => openExternalUrl('https://www.facebook.com/live/producer');
  }
  const btnSwitchOAuth = document.getElementById('btnSwitchToFbOAuth');
  if (btnSwitchOAuth) {
    btnSwitchOAuth.onclick = () => {
      hideDiscovery();
      startFacebookOAuthFlow();
    };
  }
}

/**
 * Prompt User to Configure Kick Destination via Stream Key
 */
function promptAddKick() {
  const html = `
    <div class="discovery-form">
      <div class="discovery-switch-row">
        <span>Using manual stream key</span>
        <button type="button" id="btnKickOAuthConnect" class="discovery-link-btn">Sign in with Kick ↗</button>
      </div>

      <div class="discovery-field">
        <label for="kickChannelName">Kick Channel Name</label>
        <input type="text" id="kickChannelName" placeholder="e.g. MyKickChannel" />
      </div>

      <div class="discovery-field">
        <div class="discovery-field-header">
          <label for="kickStreamKey">Kick Stream Key</label>
          <button type="button" id="btnOpenKickDash" class="discovery-link-btn">Kick Dashboard ↗</button>
        </div>
        <input type="password" id="kickStreamKey" class="mono-input" placeholder="sk_us-west-..." />
      </div>
    </div>
  `;

  showDiscovery('Add Kick Destination', html, async () => {
    const channelName = (document.getElementById('kickChannelName')?.value || 'Kick Stream').trim();
    const streamKey = (document.getElementById('kickStreamKey')?.value || '').trim();

    if (!streamKey) {
      showAlert('STREAM KEY REQUIRED', 'Please enter your Kick stream key.');
      return;
    }

    const cleanSlug = channelName.replace(/[^a-zA-Z0-9_-]/g, '') || 'kick';
    const dest = {
      id: 'kick_' + Date.now(),
      platform: 'kick',
      name: `Kick (${channelName})`,
      accountName: channelName,
      enabled: true,
      status: 'valid',
      statusWarning: null,
      statusError: null,
      credentials: {
        channelSlug: cleanSlug,
        serverUrl: 'rtmps://fa723ac112e7.global-contribute.live-video.net:443/app/',
        streamKey,
      },
    };

    state.destinations.push(dest);
    if (!state.destinations.some((d) => d.isPrimary)) {
      dest.isPrimary = true;
    }
    saveDestinations();
    hideDiscovery();
    renderDestinationsList();
    renderDestinationsPills();
    syncNativePluginConfig();
    updateActionBtnState();
    logDiag(`✓ Added Kick Channel: ${channelName}`);
    showAlert('KICK ADDED', `Added Kick (${channelName}) to your broadcast destinations.`);
  });

  const btnOAuth = document.getElementById('btnKickOAuthConnect');
  if (btnOAuth) {
    btnOAuth.onclick = async () => {
      hideDiscovery();
      const sessionId = generateSecureSessionId('session_kc');
      const kickUrl = `${state.config.backendUrl}/auth/kick/start?session=${sessionId}`;
      await openExternalUrl(kickUrl);
      logDiag('Waiting for Kick authorization in browser...');
      startKickPoll(sessionId, kickUrl);
    };
  }

  const btnDash = document.getElementById('btnOpenKickDash');
  if (btnDash) {
    btnDash.onclick = () => openExternalUrl('https://kick.com/dashboard/settings/stream');
  }
}

/**
 * Prompt User to Configure Twitch Destination via Stream Key
 */
function promptAddTwitch() {
  const html = `
    <div class="discovery-form">
      <div class="discovery-switch-row">
        <span>Using manual stream key</span>
        <button type="button" id="btnTwitchOAuthConnect" class="discovery-link-btn">Sign in with Twitch ↗</button>
      </div>

      <div class="discovery-field">
        <label for="twitchChannelName">Twitch Channel Name</label>
        <input type="text" id="twitchChannelName" placeholder="e.g. MyTwitchChannel" />
      </div>

      <div class="discovery-field">
        <div class="discovery-field-header">
          <label for="twitchStreamKey">Twitch Stream Key</label>
          <button type="button" id="btnOpenTwitchDash" class="discovery-link-btn">Twitch Settings ↗</button>
        </div>
        <input type="password" id="twitchStreamKey" class="mono-input" placeholder="live_..." />
      </div>
    </div>
  `;

  showDiscovery('Add Twitch Destination', html, async () => {
    const channelName = (document.getElementById('twitchChannelName')?.value || 'Twitch Stream').trim();
    const streamKey = (document.getElementById('twitchStreamKey')?.value || '').trim();

    if (!streamKey) {
      showAlert('STREAM KEY REQUIRED', 'Please enter your Twitch stream key.');
      return;
    }

    const dest = {
      id: 'twitch_' + Date.now(),
      platform: 'twitch',
      name: `Twitch (${channelName})`,
      accountName: channelName,
      enabled: true,
      status: 'valid',
      statusWarning: null,
      statusError: null,
      credentials: {
        channelName,
        serverUrl: 'rtmp://live.twitch.tv/app/',
        streamKey,
      },
    };

    state.destinations.push(dest);
    if (!state.destinations.some((d) => d.isPrimary)) {
      dest.isPrimary = true;
    }
    saveDestinations();
    hideDiscovery();
    renderDestinationsList();
    renderDestinationsPills();
    syncNativePluginConfig();
    updateActionBtnState();
    logDiag(`✓ Added Twitch Channel: ${channelName}`);
    showAlert('TWITCH ADDED', `Added Twitch (${channelName}) to your broadcast destinations.`);
  });

  const btnOAuth = document.getElementById('btnTwitchOAuthConnect');
  if (btnOAuth) {
    btnOAuth.onclick = async () => {
      hideDiscovery();
      const sessionId = generateSecureSessionId('session_tw');
      const twitchUrl = `${state.config.backendUrl}/auth/twitch/start?session=${sessionId}`;
      await openExternalUrl(twitchUrl);
      logDiag('Waiting for Twitch authorization in browser...');
      startTwitchPoll(sessionId, twitchUrl);
    };
  }

  const btnDash = document.getElementById('btnOpenTwitchDash');
  if (btnDash) {
    btnDash.onclick = () => openExternalUrl('https://dashboard.twitch.tv/settings/stream');
  }
}

/**
 * Prompt User to Configure Custom RTMP Destination (TikTok, X / Twitter, Rumble, etc.)
 */
function promptAddCustomRtmp() {
  const html = `
    <div class="discovery-form">
      <div class="discovery-field">
        <label for="customRtmpName">${t('platformNameLabel')}</label>
        <input type="text" id="customRtmpName" placeholder="${t('platformNamePlaceholder')}" value="Custom RTMP" />
      </div>
      <div class="discovery-field">
        <label for="customRtmpServer">${t('serverUrlLabel')}</label>
        <input type="text" id="customRtmpServer" class="mono-input" placeholder="${t('serverUrlPlaceholder')}" />
      </div>
      <div class="discovery-field">
        <label for="customRtmpKey">${t('streamKeyLabel')}</label>
        <input type="password" id="customRtmpKey" class="mono-input" placeholder="${t('streamKeyPlaceholder')}" />
      </div>
    </div>
  `;

  showDiscovery(t('addCustomRtmpTitle'), html, async () => {
    const nameEl = document.getElementById('customRtmpName');
    const serverEl = document.getElementById('customRtmpServer');
    const keyEl = document.getElementById('customRtmpKey');

    const name = (nameEl?.value || 'Custom RTMP').trim();
    const serverUrl = (serverEl?.value || '').trim();
    const streamKey = (keyEl?.value || '').trim();

    if (!serverUrl || (!serverUrl.startsWith('rtmp://') && !serverUrl.startsWith('rtmps://'))) {
      showAlert('INVALID SERVER URL', 'RTMP Server URL must start with rtmp:// or rtmps://');
      return;
    }

    if (!streamKey) {
      showAlert('STREAM KEY REQUIRED', 'Please enter a stream key for this destination.');
      return;
    }

    const dest = {
      id: 'custom_' + Date.now(),
      platform: 'custom',
      name: name,
      accountName: name,
      enabled: true,
      status: 'valid',
      statusWarning: null,
      statusError: null,
      credentials: {
        serverUrl,
        streamKey,
      },
    };

    state.destinations.push(dest);
    if (!state.destinations.some((d) => d.isPrimary)) {
      dest.isPrimary = true;
    }
    saveDestinations();
    hideDiscovery();
    renderDestinationsList();
    renderDestinationsPills();
    syncNativePluginConfig();
    updateActionBtnState();
    logDiag(`✓ Added Custom RTMP Destination: ${name} (${serverUrl})`);
    showAlert('DESTINATION ADDED', `Added ${name} to your broadcast destinations.`);
  });
}

/**
 * Checks whether user has edited the broadcast title or description while actively streaming.
 * Displays the "[🔄 Update Live Stream Info]" button if changes are pending.
 */
function checkLiveMetadataDirty() {
  if (!el.liveMetadataUpdateBar) return;
  if (!state.isStreaming || !state.activeBroadcast?.destinations?.length) {
    el.liveMetadataUpdateBar.style.display = 'none';
    return;
  }
  const title = (el.lessonTitle?.value || '').trim();
  const desc = (el.lessonDescription?.value || '').trim();
  const origTitle = (state.activeBroadcast?.title || '').trim();
  const origDesc = (state.activeBroadcast?.description || '').trim();
  const isChanged = (title !== origTitle || desc !== origDesc);

  const isPro = Boolean(currentAccountSession && (currentAccountSession.isPro || currentAccountSession.is_founding_member));
  if (isChanged && !isPro) {
    el.liveMetadataUpdateBar.style.display = 'flex';
    if (el.btnUpdateLiveMetadata) {
      el.btnUpdateLiveMetadata.disabled = false;
      el.btnUpdateLiveMetadata.style.opacity = '0.9';
      el.btnUpdateLiveMetadata.style.cursor = 'pointer';
    }
    if (el.btnUpdateLiveMetadataText) {
      el.btnUpdateLiveMetadataText.textContent = '🔒 Mid-Stream Updates (Pro Only) — Upgrade';
    }
    return;
  }

  el.liveMetadataUpdateBar.style.display = isChanged ? 'flex' : 'none';
  if (el.btnUpdateLiveMetadata) {
    el.btnUpdateLiveMetadata.disabled = false;
    el.btnUpdateLiveMetadata.style.opacity = '1';
    el.btnUpdateLiveMetadata.style.cursor = 'pointer';
  }
  if (el.btnUpdateLiveMetadataText) {
    el.btnUpdateLiveMetadataText.textContent = t('btnUpdateLiveInfo');
  }
}

function handleRevertLiveMetadata() {
  if (!state.isStreaming || !state.activeBroadcast) return;
  if (el.lessonTitle) {
    el.lessonTitle.value = state.activeBroadcast.title || '';
    updateTitleCounter();
  }
  if (el.lessonDescription) {
    el.lessonDescription.value = state.activeBroadcast.description || '';
    updateDescCounter();
  }
  checkLiveMetadataDirty();
  logDiag('↩ Reverted unsaved live title & description changes.');
}

/**
 * Pushes live title and description changes across all active destinations mid-broadcast.
 */
async function handleUpdateLiveMetadata() {
  if (!state.isStreaming || !state.activeBroadcast?.destinations?.length) return;
  const newTitle = (el.lessonTitle?.value || '').trim();
  const newDesc = (el.lessonDescription?.value || '').trim();

  if (!newTitle) {
    showAlert('TITLE REQUIRED', 'Please enter a valid title.');
    return;
  }

  const isPro = Boolean(currentAccountSession && (currentAccountSession.isPro || currentAccountSession.is_founding_member));
  if (!isPro) {
    const offer = getProOffer();
    showAlert('PRO FEATURE', 'Mid-stream title updates require Simple Streamer Pro.', [
      { label: offer.alertCtaLabel, onClick: () => openExternalUrl(offer.paymentUrl) },
      { label: 'SIGN IN', onClick: () => startAccountSignInFlow() },
    ]);
    checkLiveMetadataDirty();
    return;
  }

  if (el.btnUpdateLiveMetadata) el.btnUpdateLiveMetadata.disabled = true;
  if (el.btnUpdateLiveMetadataText) el.btnUpdateLiveMetadataText.textContent = t('updatingLiveInfo');

  try {
    const token = getAuthToken();
    const hwid = await syncDeviceHwidFromBridge();
    const res = await fetch(`${state.config.backendUrl}/reconcile-metadata`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(hwid ? { 'x-device-hwid': hwid } : {}),
        ...(state.config.apiKey ? { 'x-api-key': state.config.apiKey } : {}),
      },
      body: JSON.stringify({
        token,
        hwid,
        title: newTitle,
        description: newDesc,
        destinations: state.activeBroadcast.destinations.map((d) => ({
          id: d.id,
          platform: d.platform,
          broadcastId: d.broadcastId,
          liveVideoId: d.liveVideoId,
          broadcasterId: d.broadcasterId,
          channelSlug: d.channelSlug,
          refreshToken: d.refreshToken,
          accessToken: d.accessToken,
          userToken: d.userToken,
        })),
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }

    state.activeBroadcast.title = newTitle;
    state.activeBroadcast.description = newDesc;
    checkLiveMetadataDirty();
    syncMetadataToBridgeAndRemote(newTitle, newDesc);
    showAlert('LIVE INFO UPDATED', t('liveInfoUpdated'));
  } catch (err) {
    if (err.message === 'PRO_REQUIRED') {
      showAlert('PRO LICENSE REQUIRED', 'Mid-stream title updates require Simple Streamer Pro.', [
        { label: 'UNLOCK PRO', onClick: () => startAccountSignInFlow() },
      ]);
    } else {
      showAlert('UPDATE FAILED', t('liveInfoUpdateFailed', { error: err.message }));
    }
  } finally {
    if (el.btnUpdateLiveMetadata) el.btnUpdateLiveMetadata.disabled = false;
    if (el.btnUpdateLiveMetadataText) el.btnUpdateLiveMetadataText.textContent = t('btnUpdateLiveInfo');
    checkLiveMetadataDirty();
  }
}

/**
 * Synchronize secondary outputs with native C plugin via local bridge
 */
async function syncNativePluginConfig() {
  const enabledDests = state.destinations.filter((d) => d.enabled);
  // Secondaries are all destinations after the first enabled one
  const secondaries = enabledDests.slice(1);

  const outputs = secondaries.map((s, idx) => {
    let server = s.credentials?.serverUrl || s.credentials?.ingestionAddress || (s.platform === 'youtube' ? 'rtmp://a.rtmp.youtube.com/live2' : '');
    if (s.platform === 'kick' && server && !server.includes('/app')) {
      server = server.replace(/\/+$/, '') + ':443/app';
    }
    return {
      id: s.id,
      name: s.name,
      server,
      key: s.credentials?.streamKey || s.credentials?.streamName || '',
      enabled: true,
    };
  });

  try {
    await fetch('http://127.0.0.1:45455/save-destinations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ outputs }),
      mode: 'cors',
    });

    // Also update legacy single-secondary for backward compatibility
    if (outputs.length > 0) {
      const firstSec = outputs[0];
      const url = `http://127.0.0.1:45455/save-secondary?enabled=1&server=${encodeURIComponent(firstSec.server)}&key=${encodeURIComponent(firstSec.key)}`;
      await fetch(url, { mode: 'cors' }).catch(() => {});
    }
  } catch (err) {
    logDiag(`Plugin sync notice: ${err.message}`);
  }
}

/**
 * Backup user's native OBS stream service settings before Simple Streamer overrides them.
 */
async function backupOriginalStreamServiceSettings() {
  if (!state.obs || !state.obs.isConnected) return;
  try {
    const existing = localStorage.getItem('simple_streamer_backup_stream_settings');
    if (existing) return; // Keep the original non-SimpleStreamer settings

    const current = await state.obs.call('GetStreamServiceSettings');
    if (current && current.streamServiceType && current.streamServiceSettings) {
      localStorage.setItem(
        'simple_streamer_backup_stream_settings',
        JSON.stringify({
          streamServiceType: current.streamServiceType,
          streamServiceSettings: current.streamServiceSettings,
        })
      );
      logDiag(`✓ Backed up user's original OBS stream settings (${current.streamServiceType}).`);
    }
  } catch (err) {
    logDiag(`Notice backing up original stream settings: ${err.message}`);
  }
}

/**
 * Restore user's native OBS stream service settings after Simple Streamer broadcast ends.
 */
async function restoreOriginalStreamServiceSettings() {
  const backupRaw = localStorage.getItem('simple_streamer_backup_stream_settings');
  if (!backupRaw || !state.obs || !state.obs.isConnected) return;
  try {
    const backup = JSON.parse(backupRaw);
    if (backup && backup.streamServiceType && backup.streamServiceSettings) {
      logDiag(`Restoring user's original OBS stream settings (${backup.streamServiceType})...`);
      await state.obs.call('SetStreamServiceSettings', {
        streamServiceType: backup.streamServiceType,
        streamServiceSettings: backup.streamServiceSettings,
      });
      localStorage.removeItem('simple_streamer_backup_stream_settings');
      logDiag("✓ User's original OBS stream settings restored successfully.");
    }
  } catch (err) {
    logDiag(`Notice restoring original stream settings: ${err.message}`);
  }
}

/**
 * Handle Go Live Initiation across N Multi-Destinations
 */
async function handleGoLive() {
  if (state.isPreparing || state.isStreaming) return;

  clearAlert();
  const title = el.lessonTitle.value.trim();
  const description = el.lessonDescription ? el.lessonDescription.value.trim() : '';

  if (!title) {
    el.lessonTitle.classList.add('pulse-border');
    setTimeout(() => el.lessonTitle.classList.remove('pulse-border'), 2000);
    showAlert('ENTER TITLE FIRST', 'Please enter a title for your stream.');
    return;
  }

  const activePrimary = getActivePrimaryDestination();
  const enabledTargets = state.destinations.filter((d) => d.enabled);
  // Sort so active runtime Primary platform is strictly Destination 0
  enabledTargets.sort((a, b) => (b.id === activePrimary?.id ? 1 : 0) - (a.id === activePrimary?.id ? 1 : 0));
  if (enabledTargets.length === 0) {
    navigateTo('destinations');
    showAlert(
      'SELECT DESTINATIONS FIRST',
      'Please enable at least one broadcast destination before starting your stream.'
    );
    return;
  }

  if (!state.obs.isConnected) {
    showAlert(
      'CONNECTING TO OBS...',
      'Simple Streamer is connecting to OBS Studio. Please ensure OBS is running.',
      [{ label: 'Connect Now', onClick: () => connectObs() }]
    );
    connectObs();
    return;
  }

  // Pre-flight check (parallel): multi-destination streaming requires local bridge (:45455) + native OBS plugin
  if (enabledTargets.length > 1) {
    const [bridgeAlive, pluginOk] = await Promise.all([
      (async () => {
        try {
          const ctrl = new AbortController();
          const tid = setTimeout(() => ctrl.abort(), 1500);
          const bRes = await fetch('http://127.0.0.1:45455/remote-config', { mode: 'cors', signal: ctrl.signal });
          clearTimeout(tid);
          return bRes.ok;
        } catch (_) {
          return false;
        }
      })(),
      checkObsPluginLoaded(),
    ]);

    localBridgeOnline = bridgeAlive;
    updateBridgeHealthBanner();

    if (!bridgeAlive) {
      logDiag('Blocked Go Live: Local bridge (127.0.0.1:45455) is offline with 2+ destinations enabled.');
      showAlert(
        'LOCAL BRIDGE NOT RUNNING',
        'Simple Streamer Bridge (port 45455) is not running, so secondary destinations cannot stream. Start Simple Streamer Bridge (or re-run the installer) and try again.'
      );
      return;
    }
    if (pluginOk === false) {
      logDiag('Blocked Go Live: OBS native multi-output plugin (simple-streamer) is not loaded in OBS.');
      showAlert(
        'OBS PLUGIN NOT LOADED',
        'The Simple Streamer native OBS plugin is not loaded in OBS, so secondary destinations cannot stream. Reinstall the latest Simple Streamer and restart OBS.',
        [
          {
            label: 'DOWNLOAD INSTALLER',
            onClick: () => {
              const isMac = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);
              openExternalUrl(
                isMac
                  ? 'https://github.com/midimahdi/simple-streamer/releases/latest/download/SimpleStreamer-Setup.dmg'
                  : 'https://github.com/midimahdi/simple-streamer/releases/latest/download/SimpleStreamer-Setup.exe'
              );
            },
          },
          { label: 'DISMISS', onClick: () => clearAlert() },
        ],
        'error'
      );
      return;
    }
  }

  state.isPreparing = true;
  setStatus('PREPARING...', 'preparing');
  el.actionBtn.disabled = true;
  el.actionBtnText.textContent = 'PREPARING STREAM...';
  logDiag(`Initiating broadcast to ${enabledTargets.length} destination(s): "${title}"`);

  // Capture ephemeral thumbnail before clearing memory
  const outgoingThumbnail = state.ephemeralThumbnailBase64;
  clearThumbnail(); // Wipe UI and memory immediately to prevent future session leakage

  let gcpResponse = null;
  try {
    const token = getAuthToken();
    const hwid = await syncDeviceHwidFromBridge();
    const res = await fetch(`${state.config.backendUrl}/orchestrate-live`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(hwid ? { 'x-device-hwid': hwid } : {}),
        'x-device-name': 'OBS Studio Workstation',
        ...(state.config.apiKey ? { 'x-api-key': state.config.apiKey } : {}),
      },
      body: JSON.stringify({
        ...(token ? { token } : {}),
        ...(hwid ? { hwid } : {}),
        deviceName: 'OBS Studio Workstation',
        title,
        description,
        ...(outgoingThumbnail ? { thumbnailBase64: outgoingThumbnail } : {}),
        destinations: enabledTargets.map((d) => ({
          id: d.id,
          platform: d.platform,
          name: d.name,
          ...d.credentials,
        })),
      }),
    });

    gcpResponse = await res.json().catch(() => ({}));
    if (!res.ok && gcpResponse.status !== 'PARTIAL_SUCCESS') {
      const hasDirectDests = enabledTargets.some((d) => d.credentials?.streamKey);
      if (!hasDirectDests) {
        throw new Error(gcpResponse.error || `HTTP ${res.status}`);
      }
    }
  } catch (err) {
    logDiag(`Cloud orchestrator notice: ${err.message}`);
    const directTargets = enabledTargets.filter((d) => d.credentials?.streamKey);
    if (directTargets.length > 0) {
      logDiag(`Recovering with direct RTMP streaming for ${directTargets.length} target(s)...`);
      gcpResponse = {
        status: 'PARTIAL_SUCCESS',
        destinations: enabledTargets.map((d) => {
          if (d.credentials?.streamKey) {
            let serverUrl = d.credentials.serverUrl;
            if (d.platform === 'twitch') serverUrl = serverUrl || 'rtmp://live.twitch.tv/app/';
            if (d.platform === 'kick') {
              serverUrl = serverUrl || 'rtmps://fa723fc1b171.global-contribute.live-video.net:443/app';
              if (serverUrl && !serverUrl.includes('/app')) serverUrl = serverUrl.replace(/\/+$/, '') + ':443/app';
            }
            return {
              id: d.id,
              platform: d.platform,
              name: d.name,
              ok: true,
              serverUrl,
              streamKey: d.credentials.streamKey,
            };
          }
          return {
            id: d.id,
            platform: d.platform,
            name: d.name,
            ok: false,
            error: `${d.platform.toUpperCase()} requires active cloud connection (${err.message})`,
          };
        }),
      };
    } else {
      state.isPreparing = false;
      setStatus('ERROR', 'error');
      el.actionBtn.disabled = false;
      el.actionBtnText.textContent = 'GO LIVE';
      if (state.obs && state.obs.isConnected) {
        state.obs.call('BroadcastCustomEvent', {
          eventData: { action: 'LIVE_START_FAILED', error: err.message },
        }).catch(() => {});
      }
      if (err.message === 'PRO_REQUIRED' || err.message?.includes('PRO_REQUIRED')) {
        const offer = getProOffer();
        showAlert('PRO LICENSE REQUIRED', 'Automated YouTube & Facebook live sync requires Simple Streamer Pro. Switch to Stream Key mode or activate Pro.', [
          { label: offer.alertCtaLabel, onClick: () => openExternalUrl(offer.paymentUrl) },
          { label: 'SIGN IN', onClick: () => startAccountSignInFlow() },
        ]);
      } else if (err.message === 'DEVICE_LIMIT_REACHED' || err.message?.includes('DEVICE_LIMIT_REACHED')) {
        showAlert('DEVICE LIMIT REACHED', 'You have reached your 2 active computers limit. Deactivate a machine at simple-streamer.bdjlmn.com/account.', [
          { label: 'MANAGE DEVICES', onClick: () => openExternalUrl('https://simple-streamer.bdjlmn.com/account') },
        ]);
      } else {
        showAlert('ORCHESTRATION FAILED', `${err.message}. Check your internet connection.`, [
          { label: 'RETRY', onClick: () => handleGoLive() },
        ]);
      }
      return;
    }
  }

  const returnedDests = gcpResponse.destinations || [];

  // Resilient fallback: For any platform with stored direct RTMP credentials (Twitch, Kick, Custom RTMP),
  // ensure they can stream even if cloud metadata update had an issue.
  for (const t of enabledTargets) {
    if (t.credentials?.streamKey) {
      let d = returnedDests.find((item) => item.id === t.id);
      if (!d) {
        d = { id: t.id, platform: t.platform, name: t.name, ok: true };
        returnedDests.push(d);
      }
      if (!d.ok && (t.platform === 'twitch' || t.platform === 'kick')) {
        logDiag(`Direct RTMP fallback: Enabling ${t.name || t.platform} via stored stream key (Cloud notice: ${d.error || 'metadata update failed'})`);
        d.ok = true;
      }
      if (!d.serverUrl) {
        let srv = t.credentials.serverUrl;
        if (t.platform === 'twitch') srv = srv || 'rtmp://live.twitch.tv/app/';
        if (t.platform === 'kick') srv = srv || 'rtmps://fa723fc1b171.global-contribute.live-video.net:443/app';
        d.serverUrl = srv;
      }
      if (t.platform === 'kick' && d.serverUrl && !d.serverUrl.includes('/app')) {
        d.serverUrl = d.serverUrl.replace(/\/+$/, '') + ':443/app';
      }
      if (!d.streamKey) {
        d.streamKey = t.credentials.streamKey;
      }
      if (d.userToken && t.credentials) t.credentials.userToken = d.userToken;
      if (d.refreshToken && t.credentials) t.credentials.refreshToken = d.refreshToken;
    }
  }

  const successfulDests = returnedDests.filter((d) => d.ok);
  // Ensure active runtime Primary platform (if successful) is strictly at index 0 for OBS Core
  successfulDests.sort((a, b) => {
    return (b.id === activePrimary?.id ? 1 : 0) - (a.id === activePrimary?.id ? 1 : 0);
  });
  const failedDests = returnedDests.filter((d) => !d.ok);

  // Automatically clear any stale error status for destinations that succeeded
  let stateModified = false;
  successfulDests.forEach((sd) => {
    const orig = state.destinations.find((t) => t.id === sd.id);
    if (orig && orig.status !== 'valid') {
      orig.status = 'valid';
      orig.statusError = null;
      orig.statusWarning = null;
      stateModified = true;
    }
  });
  if (stateModified) {
    saveDestinations();
  }

  if (successfulDests.length === 0) {
    state.isPreparing = false;
    setStatus('ERROR', 'error');
    el.actionBtn.disabled = false;
    el.actionBtnText.textContent = 'GO LIVE';
    const firstErr = returnedDests.find((d) => !d.ok)?.error || 'Unknown error';
    if (state.obs && state.obs.isConnected) {
      state.obs.call('BroadcastCustomEvent', {
        eventData: { action: 'LIVE_START_FAILED', error: firstErr },
      }).catch(() => {});
    }
    showAlert('ALL DESTINATIONS FAILED', `Could not create broadcasts: ${firstErr}`);
    return;
  }

  if (failedDests.length > 0) {
    const failedNames = failedDests.map((f) => f.name || f.platform.toUpperCase()).join(', ');
    showAlert('PARTIAL STREAM START', `Live on ${successfulDests.length} target(s). Failed: ${failedNames} (${failedDests[0].error})`);
  }

  // 1 & 2. Configure Primary Output (OBS) and Secondary Outputs (Bridge) in parallel for fastest start
  const primary = successfulDests[0];
  const secondaries = successfulDests.slice(1);
  let bridgeSaveError = null;

  const configurePrimary = async () => {
    await backupOriginalStreamServiceSettings();
    logDiag(`Configuring OBS Primary Stream: ${primary.name || primary.platform} (${primary.serverUrl})`);
    try {
      await state.obs.call('SetStreamServiceSettings', {
        streamServiceType: 'rtmp_custom',
        streamServiceSettings: {
          server: primary.serverUrl,
          key: primary.streamKey,
          use_auth: false,
        },
      });
    } catch (err) {
      logDiag(`Warning setting stream service: ${err.message}`);
    }
  };

  const configureSecondaries = async () => {
    if (secondaries.length > 0) {
      logDiag(`Configuring ${secondaries.length} secondary output(s) in native plugin...`);
      try {
        const saveRes = await fetch('http://127.0.0.1:45455/save-destinations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            armed: true,
            outputs: secondaries.map((s) => {
              let server = s.serverUrl;
              if (s.platform === 'kick' && server && !server.includes('/app')) {
                server = server.replace(/\/+$/, '') + ':443/app';
              }
              return {
                id: s.id,
                name: s.name || s.platform,
                server,
                key: s.streamKey,
                enabled: true,
              };
            }),
          }),
          mode: 'cors',
        });
        if (!saveRes.ok) bridgeSaveError = `Bridge returned HTTP ${saveRes.status}`;
      } catch (e) {
        bridgeSaveError = e.message || 'Local bridge unreachable';
        logDiag(`Secondary bridge error: ${bridgeSaveError}`);
      }
      if (bridgeSaveError) {
        showAlert('SECONDARY OUTPUTS FAILED', `Local bridge error (${bridgeSaveError}). Secondary destinations will not transmit.`);
      }
    } else {
      // Disable and disarm secondary plugin if only 1 target
      fetch('http://127.0.0.1:45455/save-destinations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ armed: false, outputs: [] }),
        mode: 'cors',
      }).catch(() => {});
    }
  };

  await Promise.all([configurePrimary(), configureSecondaries()]);

  // 3. Populate state.activeBroadcast BEFORE triggering OBS start so that any
  // instantaneous StreamStateChanged events have immediate access to destination cards.
  const primarySuccessId = successfulDests[0]?.id;
  state.activeBroadcast = {
    title,
    description,
    destinations: returnedDests.map((d) => {
      const original = enabledTargets.find((t) => t.id === d.id);
      const creds = { ...(original?.credentials || {}), ...(original || {}) };
      const isSecondaryFailure = d.ok && d.id !== primarySuccessId && Boolean(bridgeSaveError);
      return {
        ...creds,
        ...d,
        accessToken: creds.accessToken || creds.fbToken || d.accessToken,
        refreshToken: creds.refreshToken || creds.ytRefreshToken || d.refreshToken,
        pageId: creds.pageId || d.pageId,
        name: d.name || original?.name || d.platform.toUpperCase(),
        isLive: false,
        status: isSecondaryFailure ? 'failed' : (d.ok ? 'starting' : 'failed'),
        errorMessage: isSecondaryFailure ? bridgeSaveError : (d.error || null),
      };
    }),
  };

  try {
    logDiag('Starting OBS Stream...');
    sessionStorage.setItem('simple_streamer_stream_managed', 'true');
    state.isManagedStream = true;
    state.isExternalStream = false;
    state.isPreparing = true;
    el.actionBtn.disabled = true;
    el.actionBtnText.textContent = 'CONNECTING TO RTMP...';
    await state.obs.call('StartStream');
    // Note: Do not synchronously transition to live UI here.
    // OBS outputActive will become true and stateStr will become OBS_WEBSOCKET_OUTPUT_STARTED
    // once the RTMP handshake is verified by OBS.
    setTimeout(async () => {
      if (state.isManagedStream && !state.isStreaming && state.obs?.isConnected) {
        try {
          const status = await state.obs.call('GetStreamStatus');
          if (status.outputActive) {
            state.isPreparing = false;
            setLiveUI(true);
          }
        } catch (_) {}
      }
    }, 2500);

    // Safety watchdog: never leave button stuck at "CONNECTING TO RTMP..." if OBS handshake stalls
    setTimeout(async () => {
      if (state.isPreparing && !state.isStreaming) {
        let stillActive = false;
        try {
          const status = await state.obs?.call('GetStreamStatus');
          stillActive = Boolean(status?.outputActive);
        } catch (_) {}
        if (stillActive) {
          state.isPreparing = false;
          setLiveUI(true);
        } else {
          state.isPreparing = false;
          state.isManagedStream = false;
          sessionStorage.removeItem('simple_streamer_stream_managed');
          updateActionBtnState();
          setTimeout(restoreOriginalStreamServiceSettings, 500);
          logDiag('RTMP connection timed out after 32s. Resetting Go Live button.');
          showAlert(
            'RTMP CONNECTION TIMED OUT',
            'OBS could not connect to the streaming server in time (network/ISP stall). Check your internet connection and retry.',
            [{ label: 'RETRY', onClick: () => handleGoLive() }],
            'error'
          );
        }
      }
    }, 32000);
  } catch (err) {
    sessionStorage.removeItem('simple_streamer_stream_managed');
    state.isManagedStream = false;
    state.isPreparing = false;
    logDiag(`OBS Start failed: ${err.message}`);
    if (state.obs && state.obs.isConnected) {
      state.obs.call('BroadcastCustomEvent', {
        eventData: { action: 'LIVE_START_FAILED', error: `OBS encoder error: ${err.message}` },
      }).catch(() => {});
    }
    showAlert('OBS START FAILED', `OBS encoder error: ${err.message}`);
  }
}

/**
 * Transition UI for broadcasts initiated outside Simple Streamer
 */
function setExternalLiveUI(isLive) {
  state.isExternalStream = isLive;
  state.isStreaming = false;
  state.isPreparing = false;
  state.isEnding = false;

  if (isLive) {
    setStatus(t('obsStreamingExternal') || '● STREAMING (EXTERNAL)', 'amber');
    if (el.liveContainer) el.liveContainer.style.display = 'none';
    if (el.inputGroup) el.inputGroup.style.display = 'block';
    if (el.settingsLiveBar) el.settingsLiveBar.style.display = 'none';
    if (el.destLockedNotice) el.destLockedNotice.style.display = 'none';
    if (el.liveMetadataUpdateBar) el.liveMetadataUpdateBar.style.display = 'none';

    el.actionBtn.disabled = true;
    el.actionBtn.className = 'btn-primary external-live';
    el.actionBtnText.textContent = t('obsStreamingExternal') || '● OBS STREAMING (EXTERNAL)';
    el.actionBtn.title = t('externalStreamAlertMsg') || 'OBS is currently broadcasting via external controls or another plugin.';
  } else {
    setStatus('● CONNECTED', 'connected');
    el.actionBtn.title = '';
    updateActionBtnState();
  }

  // Notify mobile remote of external stream state change
  if (state.obs && state.obs.isConnected) {
    state.obs.call('BroadcastCustomEvent', {
      eventData: {
        action: 'STREAM_STATE_CHANGED',
        isLive: state.isStreaming,
        isExternalStream: state.isExternalStream,
      },
    }).catch(() => {});
  }
}

/**
 * Transition UI between Standby and Live states
 */
function setLiveUI(isLive) {
  state.isStreaming = isLive;
  state.isExternalStream = false;
  state.isPreparing = false;
  state.isEnding = false;

  if (isLive) {
    // Defensive fallback: If activeBroadcast.destinations is missing/empty, populate from enabled destinations
    if (!state.activeBroadcast?.destinations?.length) {
      const enabled = state.destinations.filter((d) => d.enabled);
      state.activeBroadcast = {
        title: state.activeBroadcast?.title || 'Live Stream',
        description: state.activeBroadcast?.description || '',
        destinations: enabled.map((d) => {
          const creds = { ...(d.credentials || {}), ...d };
          return {
            ...creds,
            ...d,
            accessToken: creds.accessToken || creds.fbToken,
            refreshToken: creds.refreshToken || creds.ytRefreshToken,
            name: d.name || d.platform.toUpperCase(),
            isLive: false,
            status: 'starting',
            errorMessage: null,
          };
        }),
      };
    }

    setStatus('LIVE', 'live');
    if (el.liveContainer) el.liveContainer.style.display = 'block';
    if (el.inputGroup) el.inputGroup.style.display = 'flex';
    if (el.templateSelector) el.templateSelector.style.display = 'none';
    const thumbGroup = document.querySelector('.thumbnail-control-group');
    if (thumbGroup) thumbGroup.style.display = 'none';
    const destToolbar = document.querySelector('.destinations-toolbar');
    if (destToolbar) destToolbar.style.display = 'none';
    if (el.settingsLiveBar) el.settingsLiveBar.style.display = nav.currentView !== 'broadcast' ? 'flex' : 'none';
    if (el.destLockedNotice) el.destLockedNotice.style.display = 'block';

    el.actionBtn.disabled = false;
    el.actionBtn.className = 'btn-primary stop';
    setActionBtnIcon('stop');
    el.actionBtnText.textContent = t('endBroadcast');

    // Populate Real-Time Platform Status Grid
    renderPlatformLiveGrid();
    startTimer();
    checkLiveMetadataDirty();

    // Schedule delayed metadata reconciliation watchdog (8s post-stream start)
    setTimeout(() => {
      if (state.isStreaming) {
        reconcileActiveBroadcastMetadata();
      }
    }, 8000);
  } else {
    resetEndStreamConfirm();
    resetPendingStopPlatform();
    stopTimer();
    setStatus('● CONNECTED', 'connected');
    if (el.liveContainer) el.liveContainer.style.display = 'none';
    if (el.inputGroup) el.inputGroup.style.display = 'flex';
    if (el.templateSelector) el.templateSelector.style.display = '';
    const thumbGroup = document.querySelector('.thumbnail-control-group');
    if (thumbGroup) thumbGroup.style.display = '';
    const destToolbar = document.querySelector('.destinations-toolbar');
    if (destToolbar) destToolbar.style.display = '';
    if (el.liveMetadataUpdateBar) el.liveMetadataUpdateBar.style.display = 'none';
    if (el.settingsLiveBar) el.settingsLiveBar.style.display = 'none';
    if (el.destLockedNotice) el.destLockedNotice.style.display = 'none';

    updateActionBtnState();

    if (el.platformLiveGrid) el.platformLiveGrid.innerHTML = '';
    state.activeBroadcast.destinations = [];
  }
}

/**
 * Render Dynamic Platform Status Grid during Live Stream
 */
function renderPlatformLiveGrid() {
  if (!el.platformLiveGrid) return;
  el.platformLiveGrid.innerHTML = '';

  const activeIds = new Set();

  state.activeBroadcast.destinations.forEach((dest, idx) => {
    activeIds.add(dest.id);
    const card = document.createElement('div');
    card.className = 'platform-live-card';
    card.id = `liveCard_${dest.id}`;

    const isPrimary = idx === 0;
    const isFailed = dest.status === 'failed';
    const isEnded = dest.status === 'ended';
    const icon = PLATFORM_ICONS[dest.platform] || '';

    let badgeClass = 'status-connecting';
    let badgeText = t('statusStartingBadge');
    if (isEnded) {
      badgeClass = 'status-offline';
      badgeText = t('statusEndedBadge');
    } else if (isFailed) {
      badgeClass = 'status-error';
      badgeText = t('statusFailedBadge');
    } else if (dest.isLive) {
      badgeClass = 'status-live';
      badgeText = t('statusLiveBadge');
    }

    const isConfirmingStop = pendingStopPlatformId === dest.id;

    card.innerHTML = `
      <div class="platform-live-title">
        ${icon}
        <span class="platform-live-name" title="${escapeHtml(dest.name || dest.platform.toUpperCase())}">${escapeHtml(dest.name || dest.platform.toUpperCase())}</span>
      </div>
      <div class="platform-live-actions">
        ${isEnded ? `
          <button type="button" class="btn-start-platform" id="btnStart_${dest.id}" onclick="startPlatformMidStream('${dest.id}')" title="Start streaming to this platform">
            ${t('btnGoLivePlatform')}
          </button>
        ` : `
          <button type="button" class="btn-retry-platform" id="btnRetry_${dest.id}" style="${isFailed ? 'display: inline-flex;' : 'display: none;'}" onclick="retryDestination('${dest.id}')" title="Retry this platform">
            ${t('btnRetryPlatform')}
          </button>
          ${!isPrimary ? `
            <button type="button" class="btn-stop-platform${isConfirmingStop ? ' confirming' : ''}" id="btnStop_${dest.id}" onclick="stopPlatformMidStream('${dest.id}')" title="End stream on this platform only">
              ${isConfirmingStop ? t('btnConfirmStopPlatform') : t('btnStopPlatform')}
            </button>
          ` : ''}
        `}
        <span id="liveBadge_${dest.id}" class="platform-live-badge ${badgeClass}" title="${escapeHtml(dest.errorMessage || '')}">
          <span class="live-dot">●</span>
          <span class="live-text">${badgeText}</span>
        </span>
      </div>
    `;

    el.platformLiveGrid.appendChild(card);
  });

  // Render standby destinations (configured in Dock, not yet started in this broadcast)
  state.destinations.forEach((dest) => {
    if (activeIds.has(dest.id)) return;
    if (dest.status === 'invalid' && !dest.credentials?.streamKey && !dest.streamKey) return;

    const card = document.createElement('div');
    card.className = 'platform-live-card';
    card.id = `liveCard_${dest.id}`;
    const icon = PLATFORM_ICONS[dest.platform] || '';
    card.innerHTML = `
      <div class="platform-live-title">
        ${icon}
        <span class="platform-live-name" title="${escapeHtml(dest.name || dest.platform.toUpperCase())}">${escapeHtml(dest.name || dest.platform.toUpperCase())}</span>
      </div>
      <div class="platform-live-actions">
        <button type="button" class="btn-start-platform" id="btnStart_${dest.id}" onclick="startPlatformMidStream('${dest.id}')" title="Add and start this platform mid-stream">
          ${t('btnGoLivePlatform')}
        </button>
        <span id="liveBadge_${dest.id}" class="platform-live-badge status-offline">
          <span class="live-dot">●</span>
          <span class="live-text">${t('statusStandbyBadge')}</span>
        </span>
      </div>
    `;
    el.platformLiveGrid.appendChild(card);
  });

  updateLiveHeaderDynamic();
}

/**
 * Update top header text based on active platforms
 */
function updateLiveHeaderDynamic() {
  if (!el.liveHeader) return;
  const dests = (state.activeBroadcast.destinations || []).filter((d) => d.status !== 'ended');
  if (!dests || dests.length === 0) {
    el.liveHeader.textContent = '● OBS STREAMING (PRIMARY ONLY)';
    el.liveHeader.style.color = '#38bdf8';
    if (el.metricRecord) {
      el.metricRecord.textContent = 'OBS ACTIVE';
      el.metricRecord.style.color = '#38bdf8';
    }
    return;
  }

  const liveCount = dests.filter((d) => d.isLive).length;
  const totalCount = dests.length;

  if (liveCount === totalCount && totalCount > 0) {
    el.liveHeader.textContent = `● LIVE ON ${totalCount} PLATFORM${totalCount > 1 ? 'S' : ''}`;
    el.liveHeader.style.color = '#34d399';
    if (el.metricRecord) {
      el.metricRecord.textContent = 'ONLINE';
      el.metricRecord.style.color = '#34d399';
    }
  } else if (liveCount > 0) {
    el.liveHeader.textContent = `● LIVE ON ${liveCount}/${totalCount} PLATFORMS`;
    el.liveHeader.style.color = '#f59e0b';
    if (el.metricRecord) {
      el.metricRecord.textContent = 'PARTIAL';
      el.metricRecord.style.color = '#f59e0b';
    }
  } else {
    const elapsed = Date.now() - (state.streamStartTime || Date.now());
    if (elapsed < 6000) {
      el.liveHeader.textContent = 'CONNECTING DESTINATIONS...';
      el.liveHeader.style.color = '#60a5fa';
    } else {
      el.liveHeader.textContent = 'DISCONNECTED';
      el.liveHeader.style.color = '#ef4444';
      if (el.metricRecord) {
        el.metricRecord.textContent = 'OFFLINE';
        el.metricRecord.style.color = '#ef4444';
      }
    }
  }
}

/**
 * Helper to update live badge element and toggle retry button
 */
function localizeLiveBadgeLabel(rawLabel) {
  const keyMap = {
    LIVE: 'statusLiveBadge',
    ENDED: 'statusEndedBadge',
    'STARTING...': 'statusStartingBadge',
    STARTING: 'statusStartingBadge',
    FAILED: 'statusFailedBadge',
    STANDBY: 'statusStandbyBadge',
    'NO VIDEO INGEST': 'statusNoIngestBadge',
    ERROR: 'statusErrorBadge',
  };
  const key = keyMap[String(rawLabel || '').toUpperCase()];
  return key ? t(key) : rawLabel;
}

function updateCardBadge(destId, status, label) {
  const badge = document.getElementById(`liveBadge_${destId}`);
  if (!badge) return;
  badge.className = `platform-live-badge status-${status}`;
  const textEl = badge.querySelector('.live-text');
  if (textEl) textEl.textContent = localizeLiveBadgeLabel(label);

  const retryBtn = document.getElementById(`btnRetry_${destId}`);
  if (retryBtn) {
    retryBtn.style.display = (status === 'offline' || status === 'error') ? 'inline-flex' : 'none';
  }
}

/**
 * Retry a specific failed or offline platform destination while streaming
 */
async function retryDestination(destId) {
  const dest = state.activeBroadcast.destinations.find((d) => d.id === destId);
  if (!dest) return;

  const retryBtn = document.getElementById(`btnRetry_${destId}`);
  if (retryBtn) {
    retryBtn.disabled = true;
    retryBtn.textContent = 'Retrying...';
  }
  updateCardBadge(destId, 'connecting', 'STARTING...');
  logDiag(`↻ Retrying platform destination: ${dest.name || dest.platform}...`);

  try {
    let serverUrl = dest.serverUrl;
    let streamKey = dest.streamKey;

    // 1. If Facebook or YouTube, refresh live broadcast via backend if needed
    if (dest.platform === 'facebook' || dest.platform === 'youtube') {
      try {
        const title = el.lessonTitle ? el.lessonTitle.value.trim() : 'Live Stream';
        const token = getAuthToken();
        const hwid = await syncDeviceHwidFromBridge();
        const res = await fetch(`${state.config.backendUrl}/orchestrate-live`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(hwid ? { 'x-device-hwid': hwid } : {}),
            ...(state.config.apiKey ? { 'x-api-key': state.config.apiKey } : {}),
          },
          body: JSON.stringify({
            ...(token ? { token } : {}),
            ...(hwid ? { hwid } : {}),
            title,
            destinations: [{
              id: dest.id,
              platform: dest.platform,
              name: dest.name,
              ...(dest.credentials || {}),
            }],
          }),
        });
        const resData = await res.json().catch(() => ({}));
        const targetRes = (resData.destinations || []).find((d) => d.id === dest.id && d.ok);
        if (targetRes) {
          serverUrl = targetRes.serverUrl;
          streamKey = targetRes.streamKey;
          dest.serverUrl = serverUrl;
          dest.streamKey = streamKey;
          if (targetRes.liveVideoId) dest.liveVideoId = targetRes.liveVideoId;
          if (targetRes.broadcastId) dest.broadcastId = targetRes.broadcastId;
        }
      } catch (cloudErr) {
        logDiag(`Note on cloud re-orchestration: ${cloudErr.message}`);
      }
    }

    // 2. Normalize Kick URL
    if (dest.platform === 'kick' && serverUrl && !serverUrl.includes('/app')) {
      serverUrl = serverUrl.replace(/\/+$/, '') + ':443/app';
      dest.serverUrl = serverUrl;
    }

    // 3. Dispatch updated outputs to native C plugin via bridge
    const secondaries = state.activeBroadcast.destinations.slice(1);
    const outputs = secondaries.map((s) => {
      let srv = s.serverUrl || s.credentials?.serverUrl || '';
      if (s.platform === 'kick' && srv && !srv.includes('/app')) {
        srv = srv.replace(/\/+$/, '') + ':443/app';
      }
      return {
        id: s.id,
        name: s.name || s.platform,
        server: srv,
        key: s.streamKey || s.credentials?.streamKey || '',
        enabled: true,
      };
    });

    await fetch('http://127.0.0.1:45455/save-destinations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ outputs }),
      mode: 'cors',
    });

    // 4. Signal OBS to start/restart the output
    if (dest.id === state.activeBroadcast.destinations[0]?.id) {
      await state.obs.call('StartStream');
      logDiag(`✓ Triggered StartStream for primary destination.`);
    } else {
      try {
        await state.obs.call('StartOutput', { outputName: `simple_streamer_out_${dest.id}` });
        logDiag(`✓ Triggered StartOutput for ${dest.name || dest.platform}.`);
      } catch (wsErr) {
        logDiag(`Note on output start: ${wsErr.message}`);
      }
    }

    logDiag(`✓ Re-queued ${dest.name || dest.platform} in native multi-output plugin.`);
  } catch (err) {
    logDiag(`Retry failed: ${err.message}`);
    updateCardBadge(destId, 'offline', 'FAILED');
  } finally {
    if (retryBtn) {
      retryBtn.disabled = false;
      retryBtn.textContent = '↻ Retry';
    }
  }
}
window.retryDestination = retryDestination;

/**
 * Stop a single secondary destination mid-stream with seamless inline 2-click confirm
 */
let pendingStopPlatformId = null;
let pendingStopPlatformTimer = null;

function resetPendingStopPlatform() {
  if (pendingStopPlatformTimer) {
    clearTimeout(pendingStopPlatformTimer);
    pendingStopPlatformTimer = null;
  }
  const prevId = pendingStopPlatformId;
  pendingStopPlatformId = null;
  if (prevId) {
    const prevBtn = document.getElementById(`btnStop_${prevId}`);
    if (prevBtn && !prevBtn.disabled) {
      prevBtn.classList.remove('confirming');
      prevBtn.textContent = t('btnStopPlatform');
    }
  }
}

async function stopPlatformMidStream(destId) {
  const dest = state.activeBroadcast.destinations.find((d) => d.id === destId);
  if (!dest || dest.id === state.activeBroadcast.destinations[0]?.id) return;

  const stopBtn = document.getElementById(`btnStop_${destId}`);

  // First click: arm inline confirmation directly on the button
  if (pendingStopPlatformId !== destId) {
    resetPendingStopPlatform();
    pendingStopPlatformId = destId;
    if (stopBtn) {
      stopBtn.classList.add('confirming');
      stopBtn.textContent = t('btnConfirmStopPlatform');
    }
    pendingStopPlatformTimer = setTimeout(() => resetPendingStopPlatform(), 3500);
    return;
  }

  // Second click within window: execute stop immediately
  resetPendingStopPlatform();
  const label = dest.name || dest.platform.toUpperCase();
  if (stopBtn) {
    stopBtn.disabled = true;
    stopBtn.textContent = t('btnStoppingPlatform');
  }
  try {
    try {
      await state.obs.call('StopOutput', { outputName: `simple_streamer_out_${destId}` });
    } catch (_) {}

    try {
      const token = getAuthToken();
      const hwid = await syncDeviceHwidFromBridge();
      await fetch(`${state.config.backendUrl}/end-live`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(hwid ? { 'x-device-hwid': hwid } : {}),
          ...(state.config.apiKey ? { 'x-api-key': state.config.apiKey } : {}),
        },
        body: JSON.stringify({
          ...(token ? { token } : {}),
          ...(hwid ? { hwid } : {}),
          destinations: [{
            id: dest.id,
            platform: dest.platform,
            broadcastId: dest.broadcastId,
            liveVideoId: dest.liveVideoId,
            refreshToken: dest.refreshToken || dest.credentials?.refreshToken,
            accessToken: dest.accessToken || dest.credentials?.accessToken,
          }],
        }),
      });
    } catch (endErr) {
      logDiag(`Note on cloud teardown for ${label}: ${endErr.message}`);
    }

    dest.status = 'ended';
    dest.isLive = false;
    dest.localOutputActive = false;
    dest.cloudStatus = 'ENDED';
    dest.errorMessage = null;
    logDiag(`✓ Stopped ${label} individually (other platforms remain live).`);
    renderPlatformLiveGrid();
  } catch (err) {
    logDiag(`Failed stopping ${label}: ${err.message}`);
  }
}
window.stopPlatformMidStream = stopPlatformMidStream;

/**
 * Start a standby or previously stopped destination mid-stream
 */
async function startPlatformMidStream(destId) {
  if (!state.isStreaming) return;

  const baseDest = state.destinations.find((d) => d.id === destId)
    || state.activeBroadcast.destinations.find((d) => d.id === destId);
  if (!baseDest) return;

  const label = baseDest.name || baseDest.platform.toUpperCase();
  const startBtn = document.getElementById(`btnStart_${destId}`);
  if (startBtn) {
    startBtn.disabled = true;
    startBtn.textContent = 'Starting...';
  }
  updateCardBadge(destId, 'connecting', 'STARTING...');

  try {
    // 1. Pre-flight bridge check
    let bridgeAlive = false;
    try {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), 1500);
      const bRes = await fetch('http://127.0.0.1:45455/remote-config', { mode: 'cors', signal: ctrl.signal });
      clearTimeout(tid);
      bridgeAlive = bRes.ok;
    } catch (_) {}
    if (!bridgeAlive) {
      throw new Error('Local bridge (port 45455) is not running.');
    }

    // 2. Orchestrate single destination via cloud backend
    const title = el.lessonTitle ? el.lessonTitle.value.trim() : (state.activeBroadcast.title || 'Live Stream');
    const description = el.lessonDescription ? el.lessonDescription.value.trim() : (state.activeBroadcast.description || '');
    const token = getAuthToken();
    const hwid = await syncDeviceHwidFromBridge();

    const res = await fetch(`${state.config.backendUrl}/orchestrate-live`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(hwid ? { 'x-device-hwid': hwid } : {}),
        ...(state.config.apiKey ? { 'x-api-key': state.config.apiKey } : {}),
      },
      body: JSON.stringify({
        ...(token ? { token } : {}),
        ...(hwid ? { hwid } : {}),
        title: title || 'Live Stream',
        description,
        destinations: [{
          id: baseDest.id,
          platform: baseDest.platform,
          name: baseDest.name,
          ...(baseDest.credentials || {}),
        }],
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }

    const dRes = (data.destinations || []).find((d) => d.id === baseDest.id) || data.destinations?.[0];
    let serverUrl = dRes?.serverUrl || baseDest.credentials?.serverUrl || baseDest.serverUrl || '';
    let streamKey = dRes?.streamKey || baseDest.credentials?.streamKey || baseDest.streamKey || '';

    if (dRes && dRes.ok === false && (!serverUrl || !streamKey)) {
      throw new Error(dRes.error || 'Orchestration failed');
    }
    if (baseDest.platform === 'kick' && serverUrl && !serverUrl.includes('/app')) {
      serverUrl = serverUrl.replace(/\/+$/, '') + ':443/app';
    }

    // 3. Upsert into activeBroadcast.destinations
    let activeDest = state.activeBroadcast.destinations.find((d) => d.id === baseDest.id);
    if (!activeDest) {
      activeDest = { ...baseDest };
      state.activeBroadcast.destinations.push(activeDest);
    }
    Object.assign(activeDest, {
      serverUrl,
      streamKey,
      broadcastId: dRes?.broadcastId || null,
      liveVideoId: dRes?.liveVideoId || null,
      broadcasterId: dRes?.broadcasterId || activeDest.broadcasterId || null,
      channelSlug: dRes?.channelSlug || activeDest.channelSlug || null,
      refreshToken: dRes?.refreshToken || baseDest.credentials?.refreshToken || null,
      accessToken: dRes?.accessToken || baseDest.credentials?.accessToken || null,
      userToken: dRes?.userToken || baseDest.credentials?.userToken || null,
      status: 'starting',
      isLive: false,
      localOutputActive: false,
      cloudStatus: null,
      errorMessage: null,
      startedAt: Date.now(),
    });

    // 4. Save updated secondary outputs to bridge config.json and trigger C-plugin sync hotkey
    const outputs = state.activeBroadcast.destinations
      .slice(1)
      .filter((s) => s.status !== 'ended' && s.status !== 'failed')
      .map((s) => {
        let srv = s.serverUrl || s.credentials?.serverUrl || '';
        if (s.platform === 'kick' && srv && !srv.includes('/app')) {
          srv = srv.replace(/\/+$/, '') + ':443/app';
        }
        return {
          id: s.id,
          name: s.name || s.platform,
          server: srv,
          key: s.streamKey || s.credentials?.streamKey || '',
          enabled: true,
        };
      });

    const saveRes = await fetch('http://127.0.0.1:45455/save-destinations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ outputs }),
      mode: 'cors',
    });
    if (!saveRes.ok) {
      throw new Error(`Bridge returned HTTP ${saveRes.status}`);
    }

    await state.obs.call('TriggerHotkeyByName', { hotkeyName: 'simple_streamer.sync_outputs' });
    logDiag(`✓ Triggered mid-stream start for ${label}.`);
    renderPlatformLiveGrid();
  } catch (err) {
    logDiag(`Failed starting ${label} mid-stream: ${err.message}`);
    showAlert(`FAILED TO START ${label.toUpperCase()}`, err.message);
    renderPlatformLiveGrid();
  }
}
window.startPlatformMidStream = startPlatformMidStream;

/**
 * Real-Time Stream Metrics Polling via OBS WebSocket
 */
function startMetricsPolling() {
  stopMetricsPolling();
  // Defer first cloud poll by 9s so newly created Facebook/YouTube broadcasts finish initial RTMP handshake cleanly
  state.lastCloudPoll = Date.now();
  const pollOnce = async () => {
    if (!state.obs.isConnected || !state.isStreaming) return;
    try {
      // 1. Primary Output Status
      const stats = await state.obs.call('GetStreamStatus');
      if (stats) {
        if (stats.outputBytes && stats.outputDuration) {
          const kbits = (stats.outputBytes * 8) / (stats.outputDuration / 1000) / 1000;
          if (el.metricBitrate) el.metricBitrate.textContent = `${Math.round(kbits)} kbps`;
        }
        if (stats.outputSkippedFrames !== undefined && stats.outputTotalFrames !== undefined) {
          const pct = stats.outputTotalFrames > 0 ? ((stats.outputSkippedFrames / stats.outputTotalFrames) * 100).toFixed(1) : '0';
          if (el.metricDropped) el.metricDropped.textContent = `${stats.outputSkippedFrames} (${pct}%)`;
        }

        const primaryDest = state.activeBroadcast.destinations[0];
        if (primaryDest) {
          const cloudEnded =
            primaryDest.status === 'ended' ||
            primaryDest.cloudStatus === 'complete' ||
            primaryDest.cloudStatus === 'ended' ||
            primaryDest.cloudStatus === 'ENDED' ||
            primaryDest.cloudStatus === 'VOD';
          if (cloudEnded) {
            updateCardBadge(primaryDest.id, 'offline', 'ENDED');
            primaryDest.isLive = false;
          } else if (stats.outputActive) {
            if (stats.outputReconnecting) {
              updateCardBadge(primaryDest.id, 'reconnecting', 'RECONNECT');
              primaryDest.isLive = false;
            } else {
              updateCardBadge(primaryDest.id, 'live', 'LIVE');
              primaryDest.isLive = true;
            }
          } else {
            const elapsed = Date.now() - (state.streamStartTime || Date.now());
            if (elapsed < 5000) {
              updateCardBadge(primaryDest.id, 'connecting', 'STARTING...');
            } else {
              updateCardBadge(primaryDest.id, 'offline', 'OFFLINE');
            }
            primaryDest.isLive = false;
          }
        }
      }

      // 2. Query FPS
      try {
        const obsStats = await state.obs.call('GetStats');
        if (obsStats && obsStats.activeFps && el.metricFps) {
          el.metricFps.textContent = Math.round(obsStats.activeFps);
        }
      } catch (_) {}

      // 3. Query Secondary Outputs
      const secondaries = state.activeBroadcast.destinations.slice(1);
      for (let i = 0; i < secondaries.length; i++) {
        const secDest = secondaries[i];
        if (secDest.status === 'ended') {
          secDest.localOutputActive = false;
          secDest.isLive = false;
          updateCardBadge(secDest.id, 'offline', 'ENDED');
          continue;
        }
        const outputName = `simple_streamer_out_${secDest.id}`;
        let secStatus = null;

        try {
          secStatus = await state.obs.call('GetOutputStatus', { outputName });
        } catch (_) {
          if (i === 0) {
            try {
              secStatus = await state.obs.call('GetOutputStatus', { outputName: 'simple_streamer_secondary' });
            } catch (_) {}
          }
        }

        if (secStatus && secStatus.outputActive) {
          secDest.localOutputActive = true;
          if (secStatus.outputReconnecting) {
            updateCardBadge(secDest.id, 'reconnecting', 'RECONNECT');
            secDest.isLive = false;
          } else {
            updateCardBadge(secDest.id, 'live', 'LIVE');
            secDest.isLive = true;
          }
        } else if (stats.outputActive) {
          secDest.localOutputActive = false;
          secDest.isLive = false;
          const elapsed = Date.now() - (secDest.startedAt || state.streamStartTime || Date.now());
          if (secDest.status === 'failed') {
            updateCardBadge(secDest.id, 'offline', 'FAILED');
          } else if (secDest.cloudStatus === 'ended' || secDest.cloudStatus === 'complete') {
            updateCardBadge(secDest.id, 'offline', 'ENDED');
          } else if ((secDest.cloudStatus === 'UNPUBLISHED' || secDest.cloudStatus === 'WAITING_FOR_VIDEO') && elapsed > 20000) {
            updateCardBadge(secDest.id, 'offline', 'NO VIDEO INGEST');
          } else if (secDest.cloudStatus === 'OFFLINE' && elapsed > 20000) {
            updateCardBadge(secDest.id, 'offline', 'OFFLINE');
          } else if (!secStatus && elapsed > 20000) {
            updateCardBadge(secDest.id, 'offline', 'PLUGIN NOT RUNNING');
          } else if (secStatus && !secStatus.outputActive && elapsed > 20000) {
            updateCardBadge(secDest.id, 'offline', 'NOT TRANSMITTING');
          } else {
            updateCardBadge(secDest.id, 'connecting', 'STARTING...');
          }
        } else {
          secDest.localOutputActive = false;
          secDest.isLive = false;
          const elapsed = Date.now() - (state.streamStartTime || Date.now());
          if (elapsed < 6000) {
            updateCardBadge(secDest.id, 'connecting', 'STARTING...');
          } else {
            updateCardBadge(secDest.id, 'offline', 'OFFLINE');
          }
        }
      }

      // 4. Update Header dynamically
      updateLiveHeaderDynamic();

      // 5. Periodic cloud health confirmation (every 9s during ramp-up, 20s once live)
      const now = Date.now();
      const allLive = state.activeBroadcast.destinations.length > 0 && state.activeBroadcast.destinations.every((d) => d.isLive);
      const pollInterval = allLive ? 20000 : 9000;
      if (!state.lastCloudPoll || now - state.lastCloudPoll > pollInterval) {
        state.lastCloudPoll = now;
        pollCloudStatus();
      }
    } catch (_) {}
  };
  pollOnce();
  state.metricsInterval = setInterval(pollOnce, 1500);
}

function stopMetricsPolling() {
  if (state.metricsInterval) {
    clearInterval(state.metricsInterval);
    state.metricsInterval = null;
  }
}

/**
 * Periodically verifies platform lifecycle status directly via cloud backend
 */
async function pollCloudStatus() {
  const activeCloudDests = (state.activeBroadcast?.destinations || []).filter(
    (d) =>
      d.status !== 'ended' &&
      ((d.platform === 'youtube' && d.broadcastId) || (d.platform === 'facebook' && d.liveVideoId))
  );

  if (activeCloudDests.length === 0) return;

  try {
    const res = await fetch(`${state.config.backendUrl}/broadcast-status`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(state.config.apiKey ? { 'x-api-key': state.config.apiKey } : {}),
      },
      body: JSON.stringify({
        destinations: activeCloudDests.map((d) => ({
          id: d.id,
          platform: d.platform,
          broadcastId: d.broadcastId,
          refreshToken: d.refreshToken,
          liveVideoId: d.liveVideoId,
          accessToken: d.accessToken,
        })),
      }),
    });
    if (!res.ok) return;
    const data = await res.json();
    const results = Array.isArray(data.results) ? data.results : [];

    for (const item of results) {
      const dest = activeCloudDests.find((d) => d.id === item.id);
      if (!dest) continue;

      if (dest.platform === 'facebook') {
        const elapsed = Date.now() - (dest.startedAt || state.streamStartTime || Date.now());
        const isSecondaryFB = state.activeBroadcast.destinations.indexOf(dest) > 0;
        const localOk = !isSecondaryFB || dest.localOutputActive === true;
        if (item.isLive && localOk) {
          dest.isLive = true;
          dest.cloudStatus = item.status;
          updateCardBadge(dest.id, 'live', 'LIVE');
        } else if (item.status === 'VOD' || item.status === 'ENDED') {
          dest.isLive = false;
          dest.cloudStatus = item.status;
          updateCardBadge(dest.id, 'offline', 'ENDED');
        } else if ((item.status === 'UNPUBLISHED' || item.status === 'WAITING_FOR_VIDEO') && elapsed > 20000) {
          dest.isLive = false;
          dest.cloudStatus = item.status;
          updateCardBadge(dest.id, 'offline', 'NO VIDEO INGEST');
        } else if (item.status === 'ERROR' || item.error) {
          logDiag(`Facebook Graph API notice (${dest.name}): ${item.error || item.status}`);
          if (!dest.isLive && elapsed > 20000) {
            dest.cloudStatus = 'error';
            updateCardBadge(dest.id, 'offline', 'ERROR');
          }
        }
      } else if (dest.platform === 'youtube') {
        dest.cloudStatus = item.status;
        if (item.isLive || item.status === 'ready' || item.status === 'liveStarting' || item.status === 'testing') {
          dest.isLive = true;
          updateCardBadge(dest.id, 'live', 'LIVE');
        } else if (item.status === 'complete') {
          dest.isLive = false;
          updateCardBadge(dest.id, 'offline', 'ENDED');
          if (!dest._endedAlerted && dest.status !== 'ended' && !state.isEnding) {
            dest._endedAlerted = true;
            logDiag(`ALERT: YouTube broadcast (${dest.name} / ${dest.broadcastId}) ended unexpectedly while OBS is still streaming.`);
            showAlert(
              'YouTube stream ended',
              `${dest.name} marked this broadcast as ended while OBS is still running. Check your connection or restart the stream.`,
              [],
              'error'
            );
          }
        }
      }
    }

    updateLiveHeaderDynamic();
  } catch (_) {}
}

/**
 * Post-start metadata reconciliation watchdog (Industry Best Practice)
 * Verifies titles/descriptions across all platforms 8s into the stream to catch edge cache lag
 */
async function reconcileActiveBroadcastMetadata() {
  if (!state.isStreaming || !state.activeBroadcast?.destinations?.length) return;

  logDiag('Watchdog: Verifying live stream metadata across destinations...');

  try {
    const token = getAuthToken();
    const hwid = await syncDeviceHwidFromBridge();
    const res = await fetch(`${state.config.backendUrl}/reconcile-metadata`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(hwid ? { 'x-device-hwid': hwid } : {}),
        ...(state.config.apiKey ? { 'x-api-key': state.config.apiKey } : {}),
      },
      body: JSON.stringify({
        ...(token ? { token } : {}),
        ...(hwid ? { hwid } : {}),
        title: state.activeBroadcast.title,
        description: state.activeBroadcast.description || '',
        destinations: state.activeBroadcast.destinations.map((d) => ({
          id: d.id,
          platform: d.platform,
          broadcastId: d.broadcastId,
          liveVideoId: d.liveVideoId,
          broadcasterId: d.broadcasterId,
          accessToken: d.accessToken,
          refreshToken: d.refreshToken,
          userToken: d.userToken,
        })),
      }),
    });

    if (!res.ok) return;
    const data = await res.json();
    if (data.ok) {
      const patched = (data.results || []).filter((r) => r.patched);
      if (patched.length > 0) {
        logDiag(`Watchdog: Reconciled and updated metadata on ${patched.map((p) => p.platform).join(', ')}.`);
      } else {
        logDiag('✓ Watchdog: Verified all live titles & descriptions match.');
      }
    }
  } catch (err) {
    logDiag(`Watchdog note: ${err.message}`);
  }
}

/**
 * Handle End Stream Termination
 */
async function handleEndStream() {
  if (state.isEnding) return;
  state.isEnding = true;
  sessionStorage.removeItem('simple_streamer_stream_managed');
  state.isManagedStream = false;

  el.actionBtn.disabled = true;
  el.actionBtnText.textContent = 'ENDING STREAM...';
  logDiag('Stopping stream and closing remote sessions...');

  try {
    await state.obs.call('StopStream');
  } catch (e) {
    logDiag(`StopStream note: ${e.message}`);
  }

  // Teardown remote broadcasts via backend
  if (state.activeBroadcast.destinations && state.activeBroadcast.destinations.length > 0) {
    const token = getAuthToken();
    const hwid = state.deviceHwid;
    fetch(`${state.config.backendUrl}/end-live`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(hwid ? { 'x-device-hwid': hwid } : {}),
        ...(state.config.apiKey ? { 'x-api-key': state.config.apiKey } : {}),
      },
      body: JSON.stringify({
        ...(token ? { token } : {}),
        ...(hwid ? { hwid } : {}),
        destinations: state.activeBroadcast.destinations,
      }),
    }).catch((err) => logDiag(`Teardown warning: ${err.message}`));
  }

  // Disarm secondary outputs in native plugin
  fetch('http://127.0.0.1:45455/save-destinations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ armed: false, outputs: [] }),
    mode: 'cors',
  }).catch(() => {});

  setLiveUI(false);
  clearAlert();
  logDiag('Stream terminated cleanly.');

  // Restore user's native OBS stream settings after stopping encoders
  setTimeout(restoreOriginalStreamServiceSettings, 1000);
}

/**
 * Connect to OBS WebSocket with automatic recovery and bridge synchronization
 */
async function connectObs(isRetry = false) {
  if (state.obs.isConnected) return;

  if (!isRetry && state.reconnectTimer) {
    clearTimeout(state.reconnectTimer);
    state.reconnectTimer = null;
    state.reconnectAttempts = 0;
  }

  // Auto-sync with local bridge on initial connect or every 3rd retry
  if (!state.config.obsPass || state.reconnectAttempts % 3 === 0) {
    await refreshObsConfigFromBridge();
  }

  if (!isRetry) {
    logDiag(`Connecting to OBS at ${state.config.obsUrl}...`);
  }

  try {
    await state.obs.connect(state.config.obsUrl, state.config.obsPass);
    state.reconnectAttempts = 0;
    if (state.reconnectTimer) {
      clearTimeout(state.reconnectTimer);
      state.reconnectTimer = null;
    }

    logDiag('✓ Connected to OBS WebSocket v5');
    setStatus('● CONNECTED', 'connected');
    clearAlert();
    updateActionBtnState();
    validateAllDestinations();

    const streamStatus = await state.obs.call('GetStreamStatus');
    if (streamStatus.outputActive) {
      const isManaged = sessionStorage.getItem('simple_streamer_stream_managed') === 'true';
      if (isManaged) {
        logDiag('OBS is currently streaming (Managed Simple Streamer broadcast).');
        state.isManagedStream = true;
        state.isExternalStream = false;
        setLiveUI(true);
      } else {
        logDiag('OBS is currently streaming (External broadcast detected).');
        state.isManagedStream = false;
        state.isExternalStream = true;
        setExternalLiveUI(true);
      }
    } else {
      sessionStorage.removeItem('simple_streamer_stream_managed');
      state.isManagedStream = false;
      state.isExternalStream = false;
      // If OBS was closed mid-stream or previous session had pending backup, restore native settings
      restoreOriginalStreamServiceSettings();
    }
  } catch (err) {
    if (err.message && err.message.toLowerCase().includes('auth')) {
      const updated = await refreshObsConfigFromBridge();
      if (updated) {
        try {
          await state.obs.connect(state.config.obsUrl, state.config.obsPass);
          state.reconnectAttempts = 0;
          setStatus('● CONNECTED', 'connected');
          clearAlert();
          return;
        } catch (_) {}
      }
    }

    setStatus('WAITING FOR OBS...', 'preparing');
    updateActionBtnState();
    scheduleObsReconnect();
  }
}

/**
 * Schedule background auto-reconnect to OBS WebSocket
 */
function scheduleObsReconnect() {
  if (state.reconnectTimer) {
    clearTimeout(state.reconnectTimer);
    state.reconnectTimer = null;
  }
  if (state.obs.isConnected) return;

  state.reconnectAttempts = (state.reconnectAttempts || 0) + 1;
  const delay = Math.min(1000 * state.reconnectAttempts, 3000);

  state.reconnectTimer = setTimeout(async () => {
    state.reconnectTimer = null;
    if (!state.obs.isConnected) {
      await connectObs(true);
    }
  }, delay);
}

/**
 * Refresh OBS WebSocket config from local bridge
 */
async function refreshObsConfigFromBridge() {
  try {
    const res = await fetch('http://127.0.0.1:45455/obs-config', { mode: 'cors' });
    if (res.ok) {
      const cfg = await res.json();
      let updated = false;

      if (cfg.server_password !== undefined && cfg.server_password !== state.config.obsPass) {
        state.config.obsPass = cfg.server_password || '';
        localStorage.setItem('obs_orchestrator_ws_pass', state.config.obsPass);
        updated = true;
      }

      if (cfg.server_port) {
        const expectedUrl = `ws://127.0.0.1:${cfg.server_port}`;
        if (expectedUrl !== state.config.obsUrl) {
          state.config.obsUrl = expectedUrl;
          localStorage.setItem('obs_orchestrator_ws_url', state.config.obsUrl);
          updated = true;
        }
      }
      return updated;
    }
  } catch (_) {}
  return false;
}

/**
 * Generates a cryptographically secure session ID using crypto.randomUUID().
 */
function generateSecureSessionId(prefix = 'session') {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint8Array(16);
    crypto.getRandomValues(arr);
    return `${prefix}_` + Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `${prefix}_` + Math.random().toString(36).substring(2) + Date.now().toString(36);
}

/**
 * Pre-generate session IDs and configure anchor tags for OAuth
 */
function prepareAuthSessions() {
  state.ytSessionId = generateSecureSessionId('session_yt');
  state.fbSessionId = generateSecureSessionId('session_fb');

  const ytClientId = '259167398353-p58h9lnpfcinuq8rqssn753td1n3a4n9.apps.googleusercontent.com';
  const fbAppId = '4451619335167759';

  const ytRedirectUri = encodeURIComponent(`${state.config.backendUrl}/auth/callback/youtube`);
  const ytScope = encodeURIComponent('https://www.googleapis.com/auth/youtube https://www.googleapis.com/auth/youtube.force-ssl');
  const hasExistingYt = (state.destinations || []).some((d) => d.platform === 'youtube');
  const ytPrompt = encodeURIComponent(hasExistingYt ? 'select_account consent' : 'consent');
  state.ytAuthUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${ytClientId}&redirect_uri=${ytRedirectUri}&response_type=code&scope=${ytScope}&access_type=offline&prompt=${ytPrompt}&state=${state.ytSessionId}`;

  const fbRedirectUri = encodeURIComponent(`${state.config.backendUrl}/auth/callback/facebook`);
  const fbScope = encodeURIComponent('pages_show_list,pages_manage_posts,publish_video,pages_read_engagement,public_profile,business_management');
  state.fbAuthUrl = `https://www.facebook.com/v21.0/dialog/oauth?client_id=${fbAppId}&redirect_uri=${fbRedirectUri}&scope=${fbScope}&response_type=code&auth_type=rerequest&state=${state.fbSessionId}`;
}

/**
 * Initialize Event Handlers
 */
function initEvents() {
  // Language Initialization & Dropdown Sync
  const initialLang = getLanguage();
  setLanguage(initialLang);
  if (el.langSelector) {
    el.langSelector.value = initialLang;
    el.langSelector.onchange = (e) => {
      const selected = e.target.value;
      setLanguage(selected);
      renderNavigation();
      renderTemplateOptions();
      renderDestinationsList();
      renderDestinationsPills();
      updateTitleCounter();
      updateDescCounter();
      if (state.isStreaming) renderPlatformLiveGrid();
      updateAccountUI(currentAccountSession);
      updateActionBtnState();
    };
  }

  // Close / Dismiss Alert Banner
  if (el.alertCloseBtn) {
    el.alertCloseBtn.onclick = () => clearAlert();
  }

  // Close / Dismiss Update Banner
  if (el.btnCloseUpdateBanner && el.updateBanner) {
    el.btnCloseUpdateBanner.onclick = () => {
      el.updateBanner.style.display = 'none';
      const versionText = el.updateBannerText ? el.updateBannerText.textContent : '';
      const match = versionText.match(/v(\d+\.\d+\.\d+)/);
      if (match) {
        sessionStorage.setItem('dismissed_update_version', match[1]);
      }
    };
  }

  // Check for app updates
  checkForAppUpdates();

  // Main Broadcast Action Button
  el.actionBtn.onclick = () => {
    if (state.isExternalStream) {
      showAlert(t('externalStreamAlertTitle') || 'EXTERNAL STREAM ACTIVE', t('externalStreamAlertMsg') || 'OBS is currently broadcasting via external controls or another plugin.');
      return;
    }
    if (state.isStreaming) {
      if (!pendingEndStreamConfirm) {
        pendingEndStreamConfirm = true;
        el.actionBtn.className = 'btn-primary stop confirming';
        el.actionBtnText.textContent = t('confirmEndStreamBtn');
        if (pendingEndStreamTimer) clearTimeout(pendingEndStreamTimer);
        pendingEndStreamTimer = setTimeout(resetEndStreamConfirm, 2000);
        return;
      }
      resetEndStreamConfirm();
      handleEndStream();
    } else {
      handleGoLive();
    }
  };

  // Thumbnail Dropzone & File Ingestion
  if (el.thumbnailDropzone && el.thumbnailInput) {
    el.thumbnailDropzone.onclick = (e) => {
      if (e.target === el.thumbnailClearBtn) return;
      el.thumbnailInput.click();
    };

    el.thumbnailInput.onchange = (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) processThumbnailFile(file);
    };

    el.thumbnailDropzone.ondragover = (e) => {
      e.preventDefault();
      el.thumbnailDropzone.classList.add('dragover');
    };

    el.thumbnailDropzone.ondragleave = () => {
      el.thumbnailDropzone.classList.remove('dragover');
    };

    el.thumbnailDropzone.ondrop = (e) => {
      e.preventDefault();
      el.thumbnailDropzone.classList.remove('dragover');
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) processThumbnailFile(file);
    };
  }

  if (el.thumbnailClearBtn) {
    el.thumbnailClearBtn.onclick = (e) => {
      e.stopPropagation();
      clearThumbnail();
    };
  }

  // Broadcast Preset Popover & Title Counter Init
  if (el.presetTriggerBtn) {
    renderTemplateOptions();
    el.presetTriggerBtn.onclick = (e) => {
      e.stopPropagation();
      togglePresetPopover();
    };
    if (el.btnPresetUpdateActive) {
      el.btnPresetUpdateActive.onclick = () => saveChangesToActivePreset();
    }
    if (el.btnPresetShowCreate) {
      el.btnPresetShowCreate.onclick = () => showPresetCreateForm();
    }
    if (el.btnPresetCancelCreate) {
      el.btnPresetCancelCreate.onclick = () => hidePresetCreateForm();
    }
    if (el.btnPresetConfirmCreate) {
      el.btnPresetConfirmCreate.onclick = () => createPresetFromCurrent(el.presetNameInput?.value);
    }
    if (el.presetNameInput) {
      el.presetNameInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          createPresetFromCurrent(el.presetNameInput.value);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          hidePresetCreateForm();
        }
      });
    }
    document.addEventListener('click', (e) => {
      if (
        isPresetPopoverOpen() &&
        (!el.presetPickerWrap || !el.presetPickerWrap.contains(e.target)) &&
        (!el.presetPopover || !el.presetPopover.contains(e.target))
      ) {
        closePresetPopover();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isPresetPopoverOpen()) {
        closePresetPopover();
      }
    });
    syncPresetsWithCloud(false);
  }
  if (el.btnQuickManageDest) {
    el.btnQuickManageDest.onclick = () => navigateTo('destinations');
  }
  if (el.thumbnailDropzone) {
    el.thumbnailDropzone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        el.thumbnailInput?.click();
      }
    });
  }
  updateTitleCounter();
  updateDescCounter();

  // Settings Navigation & Subpages
  if (el.toggleDiagBtn) {
    el.toggleDiagBtn.onclick = () => handleTopRightAction();
  }
  if (el.btnHeaderAccount) {
    el.btnHeaderAccount.onclick = () => navigateTo('account');
  }
  if (el.btnMenuDestinations) {
    el.btnMenuDestinations.onclick = () => navigateTo('destinations');
  }
  if (el.btnMenuRemote) {
    el.btnMenuRemote.onclick = () => navigateTo('remote');
  }
  if (el.btnMenuAccount) {
    el.btnMenuAccount.onclick = () => navigateTo('account');
  }
  if (el.btnMenuGeneral) {
    el.btnMenuGeneral.onclick = () => navigateTo('general');
  }
  if (el.btnReconnectObsSettings) {
    el.btnReconnectObsSettings.onclick = () => {
      showAlert('RECONNECTING OBS...', 'Attempting to reconnect to OBS Studio WebSocket...');
      connectObs();
    };
  }
  if (el.btnResetLocalData) {
    el.btnResetLocalData.onclick = () => resetAllLocalState();
  }
  if (el.btnOpenUninstaller) {
    el.btnOpenUninstaller.onclick = async () => {
      const isMac = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);
      const fallbackMsg = isMac
        ? 'Run "Uninstall Simple Streamer.command" inside SimpleStreamer-Setup.dmg (or ~/.simple-streamer/).'
        : 'Open Windows Settings → Apps → Simple Streamer to uninstall cleanly.';
      try {
        const res = await fetch('http://127.0.0.1:45455/open-uninstaller', { mode: 'cors' });
        const data = await res.json().catch(() => ({}));
        if (el.uninstallFallbackHint) {
          el.uninstallFallbackHint.style.display = 'block';
          el.uninstallFallbackHint.textContent = data.found
            ? (isMac ? 'Opened Finder with Uninstall Simple Streamer.command selected.' : 'Opened Explorer with unins000.exe selected.')
            : fallbackMsg;
        }
      } catch (_) {
        if (el.uninstallFallbackHint) {
          el.uninstallFallbackHint.style.display = 'block';
          el.uninstallFallbackHint.textContent = fallbackMsg;
        }
      }
    };
  }

  // Account & Device Entitlement Verification
  loadCachedAccountSession();
  verifyAccountSession();

  // Toggle Add Platform Options Grid / Popover
  const addPlatformWrap = document.getElementById('addPlatformWrap');
  const collapseAddPlatforms = () => {
    if (el.addPlatformsGrid) el.addPlatformsGrid.style.display = 'none';
    if (el.btnToggleAddPlatforms) {
      el.btnToggleAddPlatforms.textContent = t('btnAddPlatform');
      el.btnToggleAddPlatforms.setAttribute('aria-expanded', 'false');
    }
  };

  if (el.btnToggleAddPlatforms && el.addPlatformsGrid) {
    el.btnToggleAddPlatforms.onclick = (e) => {
      e.stopPropagation();
      const isHidden = el.addPlatformsGrid.style.display === 'none';
      el.addPlatformsGrid.style.display = isHidden ? 'grid' : 'none';
      el.btnToggleAddPlatforms.textContent = isHidden ? t('btnClosePlatforms') : t('btnAddPlatform');
      el.btnToggleAddPlatforms.setAttribute('aria-expanded', isHidden ? 'true' : 'false');
    };
    document.addEventListener('click', (e) => {
      if (
        el.addPlatformsGrid.style.display !== 'none' &&
        (!addPlatformWrap || !addPlatformWrap.contains(e.target))
      ) {
        collapseAddPlatforms();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && el.addPlatformsGrid.style.display !== 'none') {
        collapseAddPlatforms();
      }
    });
  }

  // Discovery Card Actions
  if (el.btnConfirmDiscovery) {
    el.btnConfirmDiscovery.onclick = () => {
      if (typeof state.discoveryCallback === 'function') {
        state.discoveryCallback();
      }
    };
  }
  if (el.btnCancelDiscovery) {
    el.btnCancelDiscovery.onclick = () => hideDiscovery();
  }
  if (el.btnCloseDiscovery) {
    el.btnCloseDiscovery.onclick = () => hideDiscovery();
  }

  // Add YouTube Channel
  if (el.btnAddYt) {
    el.btnAddYt.onclick = () => {
      collapseAddPlatforms();
      promptAddYouTube();
    };
  }

  // Add Facebook Page
  if (el.btnAddFb) {
    el.btnAddFb.onclick = () => {
      collapseAddPlatforms();
      promptAddFacebook();
    };
  }

  // Add Twitch Channel
  if (el.btnAddTwitch) {
    el.btnAddTwitch.onclick = async () => {
      collapseAddPlatforms();
      const sessionId = generateSecureSessionId('session_tw');
      const twitchUrl = `${state.config.backendUrl}/auth/twitch/start?session=${sessionId}`;
      await openExternalUrl(twitchUrl);
      logDiag('Waiting for Twitch authorization in browser...');
      startTwitchPoll(sessionId, twitchUrl);
    };
  }

  // Add Kick Channel
  if (el.btnAddKick) {
    el.btnAddKick.onclick = async () => {
      collapseAddPlatforms();
      const sessionId = generateSecureSessionId('session_kc');
      const kickUrl = `${state.config.backendUrl}/auth/kick/start?session=${sessionId}`;
      await openExternalUrl(kickUrl);
      logDiag('Waiting for Kick authorization in browser...');
      startKickPoll(sessionId, kickUrl);
    };
  }

  // Add Custom RTMP (TikTok, X / Twitter, Rumble, etc.)
  if (el.btnAddCustomRtmp) {
    el.btnAddCustomRtmp.onclick = () => {
      collapseAddPlatforms();
      promptAddCustomRtmp();
    };
  }

  // Update Live Stream Info
  if (el.btnUpdateLiveMetadata) {
    el.btnUpdateLiveMetadata.onclick = () => {
      handleUpdateLiveMetadata();
    };
  }
  if (el.btnRevertLiveMetadata) {
    el.btnRevertLiveMetadata.onclick = () => {
      handleRevertLiveMetadata();
    };
  }

  // OBS WebSocket Events
  state.obs.on('StreamStateChanged', (data) => {
    const stateStr = data.outputState || '';
    logDiag(`OBS StreamStateChanged: active=${data.outputActive}, state=${stateStr}`);

    // 0. If OBS stops while we were still preparing/connecting to RTMP, immediately unlock the button
    if (stateStr === 'OBS_WEBSOCKET_OUTPUT_STOPPED' && state.isPreparing && !state.isStreaming) {
      state.isPreparing = false;
      state.isManagedStream = false;
      sessionStorage.removeItem('simple_streamer_stream_managed');
      updateActionBtnState();
      setTimeout(restoreOriginalStreamServiceSettings, 500);
      logDiag('OBS stopped during RTMP handshake. Go Live button unlocked.');
      showAlert(
        'RTMP CONNECTION FAILED',
        'OBS could not connect to the streaming server (network/ISP stall or rejected handshake). Click Retry to try again.',
        [{ label: 'RETRY', onClick: () => handleGoLive() }],
        'error'
      );
      return;
    }

    // 1. If OBS is starting up or reconnecting, or we are still preparing the stream:
    if (
      stateStr === 'OBS_WEBSOCKET_OUTPUT_STARTING' ||
      stateStr === 'OBS_WEBSOCKET_OUTPUT_RECONNECTING' ||
      state.isPreparing
    ) {
      logDiag(`OBS output state: ${stateStr || 'starting'} (in progress)`);
      if (data.outputActive || stateStr === 'OBS_WEBSOCKET_OUTPUT_STARTED') {
        state.isPreparing = false;
        const isManaged = state.isManagedStream || sessionStorage.getItem('simple_streamer_stream_managed') === 'true';
        if (isManaged) {
          state.isManagedStream = true;
          state.isExternalStream = false;
          if (!state.isStreaming) setLiveUI(true);
        } else {
          state.isManagedStream = false;
          state.isExternalStream = true;
          setExternalLiveUI(true);
        }
      }
      return;
    }

    // 2. Stream is actively running
    if (data.outputActive || stateStr === 'OBS_WEBSOCKET_OUTPUT_STARTED') {
      state.isPreparing = false;
      const isManaged = state.isManagedStream || sessionStorage.getItem('simple_streamer_stream_managed') === 'true';
      if (isManaged) {
        state.isManagedStream = true;
        state.isExternalStream = false;
        if (!state.isStreaming) setLiveUI(true);
      } else {
        state.isManagedStream = false;
        state.isExternalStream = true;
        setExternalLiveUI(true);
      }
      return;
    }

    // 3. Stream has genuinely stopped (OBS_WEBSOCKET_OUTPUT_STOPPED)
    if (stateStr === 'OBS_WEBSOCKET_OUTPUT_STOPPED') {
      const wasActuallyStreaming = state.isStreaming;
      const wasManaged = state.isManagedStream || sessionStorage.getItem('simple_streamer_stream_managed') === 'true';
      const wasStreamingLongEnough = state.streamStartTime && (Date.now() - state.streamStartTime > 5000);
      sessionStorage.removeItem('simple_streamer_stream_managed');
      state.isManagedStream = false;

      if (wasActuallyStreaming && wasManaged && wasStreamingLongEnough) {
        // Only tear down if the broadcast was genuinely LIVE and active for > 5s
        logDiag('OBS stream stopped externally. Tearing down remote destinations...');
        if (state.activeBroadcast?.destinations?.length > 0) {
          const token = getAuthToken();
          const hwid = state.deviceHwid;
          fetch(`${state.config.backendUrl}/end-live`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
              ...(hwid ? { 'x-device-hwid': hwid } : {}),
              ...(state.config.apiKey ? { 'x-api-key': state.config.apiKey } : {}),
            },
            body: JSON.stringify({
              ...(token ? { token } : {}),
              ...(hwid ? { hwid } : {}),
              destinations: state.activeBroadcast.destinations,
            }),
          }).catch(() => {});
        }
        setLiveUI(false);
        setTimeout(restoreOriginalStreamServiceSettings, 1000);
      } else if (wasActuallyStreaming && wasManaged) {
        logDiag('OBS stopped shortly after start (<5s). Preserving remote broadcast state without destructive teardown.');
        setLiveUI(false);
        setTimeout(restoreOriginalStreamServiceSettings, 1000);
      } else if (state.isExternalStream) {
        setExternalLiveUI(false);
      }
      state.isExternalStream = false;
    }
  });

  state.obs.on('RecordStateChanged', (data) => {
    state.isRecording = data.outputActive;
    if (el.metricRecord) el.metricRecord.textContent = data.outputActive ? 'ACTIVE' : 'OFF';
  });

  state.obs.on('disconnected', () => {
    logDiag('OBS WebSocket disconnected. Scheduling auto-reconnect...');
    setStatus('WAITING FOR OBS...', 'preparing');
    updateActionBtnState();
    scheduleObsReconnect();
  });

  // Mobile Remote Custom Events Handshake
  state.obs.on('CustomEvent', async (eventData) => {
    if (!eventData || !eventData.action) return;

    if (eventData.action === 'SYNC_REQUEST') {
      const titleEl = document.getElementById('lessonTitle');
      const descEl = document.getElementById('lessonDescription');
      const curTitle = titleEl ? cleanMojibake(titleEl.value.trim()) : '';
      const curDesc = descEl ? cleanMojibake(descEl.value.trim()) : '';

      await state.obs.call('BroadcastCustomEvent', {
        eventData: {
          action: 'SYNC_RESPONSE',
          title: curTitle,
          description: curDesc,
          destinations: (state.destinations || []).map((d) => ({
            id: d.id,
            name: d.name || d.platform,
            platform: d.platform,
            enabled: d.enabled,
          })),
          isLive: state.isStreaming,
          isExternalStream: state.isExternalStream,
          isPreparing: state.isPreparing,
          pin: state.sessionPin,
        },
      }).catch(() => {});
    } else if (eventData.action === 'UPDATE_DETAILS' || eventData.action === 'UPDATE_TITLE') {
      const newTitle = eventData.title;
      const newDesc = eventData.description;
      const titleEl = document.getElementById('lessonTitle');
      const descEl = document.getElementById('lessonDescription');

      if (newTitle !== undefined && titleEl) {
        titleEl.value = newTitle;
        localStorage.setItem('dock_lessonTitle', newTitle);
        updateTitleCounter();
      }
      if (newDesc !== undefined && descEl) {
        descEl.value = newDesc;
        localStorage.setItem('dock_lessonDescription', newDesc);
      }
      if (newTitle) logDiag(`📱 Broadcast title updated from Remote: "${newTitle}"`);
      checkLiveMetadataDirty();
    } else if (eventData.action === 'TOGGLE_DESTINATION') {
      if (state.isStreaming || state.isPreparing) {
        logDiag('⚠️ Cannot toggle platforms while broadcast is active/preparing.');
        return;
      }
      const destId = eventData.id;
      const target = (state.destinations || []).find((d) => d.id === destId || d.name === destId || d.platform === destId);
      if (target) {
        target.enabled = (eventData.enabled !== undefined) ? !!eventData.enabled : !target.enabled;
        saveDestinations();
        logDiag(`📱 Platform "${target.name || target.platform}" ${target.enabled ? 'ENABLED' : 'DISABLED'} from Mobile Remote.`);
      }
    } else if (eventData.action === 'REMOTE_GO_LIVE') {
      if (state.sessionPin && eventData.pin && eventData.pin !== state.sessionPin) {
        logDiag('⚠️ Mobile Remote GO_LIVE rejected: Invalid PIN.');
        return;
      }
      if (eventData.titleOverride) {
        const titleEl = document.getElementById('lessonTitle');
        if (titleEl) {
          titleEl.value = eventData.titleOverride;
          localStorage.setItem('dock_lessonTitle', eventData.titleOverride);
          updateTitleCounter();
        }
      }
      if (!state.isStreaming && !state.isPreparing) {
        logDiag('📱 Mobile Remote triggered START BROADCAST');
        handleGoLive();
      }
    } else if (eventData.action === 'REMOTE_STOP') {
      if (state.sessionPin && eventData.pin && eventData.pin !== state.sessionPin) {
        logDiag('⚠️ Mobile Remote STOP rejected: Invalid PIN.');
        return;
      }
      if (state.isStreaming) {
        logDiag('📱 Mobile Remote triggered STOP BROADCAST');
        handleEndStream();
      }
    }
  });

/**
 * Detects and heals multi-round UTF-8 / Windows-1252 / ISO-8859-1 Mojibake
 * (e.g. Arabic text corrupted by legacy query string ANSI decoding)
 */
function stripLegacyMosqueDefault(str, isDesc = false) {
  if (!str) return '';
  if (!isDesc && str === 'Mosque Live Broadcast') return '';
  if (isDesc && str === 'Weekly Lecture from Main Prayer Hall') return '';
  return str;
}

function cleanMojibake(str) {
  if (!str || typeof str !== 'string') return str;
  if (!/[ÃØÙ]/.test(str)) return str;

  const cp1252Map = {
    0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87,
    0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A, 0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E,
    0x2018: 0x91, 0x2019: 0x92, 0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
    0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C, 0x017E: 0x9E, 0x0178: 0x9F
  };

  let current = str;
  for (let r = 0; r < 5; r++) {
    if (!/[ÃØÙ]/.test(current)) break;
    try {
      const bytes = new Uint8Array(current.length);
      let valid = true;
      for (let j = 0; j < current.length; j++) {
        const code = current.charCodeAt(j);
        if (code <= 255) {
          bytes[j] = code;
        } else if (cp1252Map[code]) {
          bytes[j] = cp1252Map[code];
        } else {
          valid = false;
          break;
        }
      }
      if (!valid) break;
      const decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      current = decoded;
    } catch (_) {
      break;
    }
  }
  return current;
}

function hasNonLatinLetters(str) {
  // Matches letters that are not Latin (e.g. Arabic, Devanagari/Hindi, CJK/Chinese, Tamil, Cyrillic, etc.)
  return /[^\p{Script=Latin}\p{P}\p{Z}\p{N}\p{M}\p{S}]/u.test(str || '');
}

function isLikelyMojibake(incoming, currentLocal) {
  if (!incoming) return false;
  const currentHasNonLatin = hasNonLatinLetters(currentLocal);
  const incomingHasNonLatin = hasNonLatinLetters(incoming);
  const incomingHasMojibake = /[ÃØÙÆÂ‹Å‚’]/.test(incoming);
  // Never overwrite clean user non-Latin text (Arabic, Chinese, Hindi, etc.) with Latin Mojibake gibberish
  if (currentHasNonLatin && !incomingHasNonLatin && incomingHasMojibake) {
    return true;
  }
  return false;
}

  // Auto-save form inputs & live sync on typing
  let syncDebounceTimer = null;
  ['lessonTitle', 'lessonDescription'].forEach((id) => {
    const input = document.getElementById(id);
    if (!input) return;
    let saved = localStorage.getItem('dock_' + id);
    if (saved && !saved.includes('[object')) {
      saved = cleanMojibake(saved);
      if (/[ÃØÙÆÂ‹Å‚’]/.test(saved) && !/[\u0600-\u06FF]/.test(saved)) {
        saved = '';
        localStorage.removeItem('dock_' + id);
      }
      input.value = saved;
    }
    updateTextDirection(input);
    if (id === 'lessonTitle') updateTitleCounter();
    if (id === 'lessonDescription') updateDescCounter();
    input.addEventListener('input', () => {
      lastLocalMetadataEditAt = Date.now();
      const val = input.value.trim();
      if (!val.includes('[object')) {
        localStorage.setItem('dock_' + id, val);
      }
      updateTextDirection(input);
      clearTimeout(syncDebounceTimer);
      syncDebounceTimer = setTimeout(() => syncMetadataToBridgeAndRemote(), 200);
      if (id === 'lessonTitle') updateTitleCounter();
      if (id === 'lessonDescription') updateDescCounter();
      if (activePresetId) renderTemplateOptions();
      checkLiveMetadataDirty();
    });
    input.addEventListener('change', () => {
      updateTextDirection(input);
      syncMetadataToBridgeAndRemote();
      checkLiveMetadataDirty();
    });
    input.addEventListener('blur', () => {
      updateTextDirection(input);
      syncMetadataToBridgeAndRemote();
      checkLiveMetadataDirty();
    });
  });

  // Pull initial title from bridge if local is empty
  fetch('http://127.0.0.1:45455/remote-config')
    .then((r) => r.json())
    .then((cfg) => {
      if (!cfg) return;
      if (cfg.authToken && cfg.authToken.trim() && cfg.authToken.trim() !== getAuthToken()) {
        localStorage.setItem('simple_streamer_auth_token', cfg.authToken.trim());
        verifyAccountSession();
      }
      const titleEl = document.getElementById('lessonTitle');
      const descEl = document.getElementById('lessonDescription');
      let healedBridge = false;
      let finalTitle = titleEl ? titleEl.value : '';
      let finalDesc = descEl ? descEl.value : '';

      if (titleEl && (!titleEl.value || titleEl.value.includes('[object')) && cfg.title && !cfg.title.includes('[object')) {
        const cleanedTitle = stripLegacyMosqueDefault(cleanMojibake(cfg.title), false);
        if (!isLikelyMojibake(cleanedTitle, '')) {
          titleEl.value = cleanedTitle;
          finalTitle = cleanedTitle;
          localStorage.setItem('dock_lessonTitle', cleanedTitle);
          updateTitleCounter();
          updateTextDirection(titleEl);
          if (cleanedTitle !== cfg.title) healedBridge = true;
        }
      }
      if (descEl && (!descEl.value || descEl.value.includes('[object')) && cfg.description !== undefined && !cfg.description.includes('[object')) {
        const cleanedDesc = stripLegacyMosqueDefault(cleanMojibake(cfg.description), true);
        if (!isLikelyMojibake(cleanedDesc, '')) {
          descEl.value = cleanedDesc;
          finalDesc = cleanedDesc;
          localStorage.setItem('dock_lessonDescription', cleanedDesc);
          updateDescCounter();
          updateTextDirection(descEl);
          if (cleanedDesc !== cfg.description) healedBridge = true;
        }
      }

      if (healedBridge) {
        fetch('http://127.0.0.1:45455/save-title', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
          body: JSON.stringify({ title: finalTitle, description: finalDesc }),
        }).catch(() => {});
      }
    })
    .catch(() => {});

  // Continuous bidirectional sync loop (only pulls genuine NEW mobile-remote edits, never reverts local presets/typing)
  let lastSeenBridgeTitle = null;
  let lastSeenBridgeDesc = null;

  setInterval(() => {
    // Respect recent local edits or preset selections so an in-flight /save-title never races and reverts fields
    if (Date.now() - lastLocalMetadataEditAt < 4000) return;

    const titleEl = document.getElementById('lessonTitle');
    const descEl = document.getElementById('lessonDescription');
    const isTypingTitle = (document.activeElement === titleEl);
    const isTypingDesc = (document.activeElement === descEl);

    fetch('http://127.0.0.1:45455/remote-config')
      .then((r) => r.json())
      .then((cfg) => {
        if (!cfg || !cfg.ok) return;
        if (Date.now() - lastLocalMetadataEditAt < 4000) return;

        if (cfg.authToken && cfg.authToken.trim() && cfg.authToken.trim() !== getAuthToken()) {
          logDiag('Auto-applying bridge license token...');
          localStorage.setItem('simple_streamer_auth_token', cfg.authToken.trim());
          verifyAccountSession();
        }
        let healedBridge = false;
        let healTitle = titleEl ? titleEl.value : '';
        let healDesc = descEl ? descEl.value : '';

        if (!isTypingTitle && titleEl && cfg.title !== undefined && !cfg.title.includes('[object')) {
          const incomingTitle = stripLegacyMosqueDefault(cleanMojibake(cfg.title), false);
          const bridgeChanged = lastSeenBridgeTitle !== null && incomingTitle !== lastSeenBridgeTitle;
          lastSeenBridgeTitle = incomingTitle;
          if (bridgeChanged && incomingTitle !== titleEl.value && !isLikelyMojibake(incomingTitle, titleEl.value)) {
            titleEl.value = incomingTitle;
            healTitle = incomingTitle;
            localStorage.setItem('dock_lessonTitle', incomingTitle);
            updateTitleCounter();
            updateTextDirection(titleEl);
            if (incomingTitle !== cfg.title) healedBridge = true;
          }
        }
        if (!isTypingDesc && descEl && cfg.description !== undefined && !cfg.description.includes('[object')) {
          const incomingDesc = stripLegacyMosqueDefault(cleanMojibake(cfg.description), true);
          const bridgeChanged = lastSeenBridgeDesc !== null && incomingDesc !== lastSeenBridgeDesc;
          lastSeenBridgeDesc = incomingDesc;
          if (bridgeChanged && incomingDesc !== descEl.value && !isLikelyMojibake(incomingDesc, descEl.value)) {
            descEl.value = incomingDesc;
            healDesc = incomingDesc;
            localStorage.setItem('dock_lessonDescription', incomingDesc);
            updateDescCounter();
            updateTextDirection(descEl);
            if (incomingDesc !== cfg.description) healedBridge = true;
          }
        }

        if (healedBridge) {
          fetch('http://127.0.0.1:45455/save-title', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json; charset=utf-8' },
            body: JSON.stringify({ title: healTitle, description: healDesc }),
          }).catch(() => {});
        }
      })
      .catch(() => {});
  }, 1500);

  // Heartbeat local rig presence to cloud orchestrator for seamless mobile remote discovery
  const ENABLE_PRESENCE_HEARTBEAT = true;
  async function heartbeatPresence() {
    if (!ENABLE_PRESENCE_HEARTBEAT) return;
    try {
      const res = await fetch('http://127.0.0.1:45455/remote-config');
      if (!res.ok) return;
      const cfg = await res.json();
      if (cfg && cfg.hostIp && cfg.hostIp !== '127.0.0.1') {
        await fetch(`${state.config.backendUrl}/api/presence`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lanIp: cfg.hostIp,
            bridgePort: cfg.bridgePort || 45455,
            obsPort: cfg.obsPort || 4455,
            sessionPin: state.sessionPin || '',
            machineName: cfg.machineName || 'OBS Workstation',
          }),
        });
      }
    } catch (_) {}
  }
  if (ENABLE_PRESENCE_HEARTBEAT) {
    setInterval(heartbeatPresence, 15000);
    setTimeout(heartbeatPresence, 2000);
  }

  if (el.btnDownloadUpdate) {
    el.btnDownloadUpdate.addEventListener('click', async (e) => {
      e.preventDefault();
      const targetUrl = el.btnDownloadUpdate.dataset.externalUrl || el.btnDownloadUpdate.href;
      if (state.isStreaming) {
        showAlert('STOP STREAM FIRST', 'Finish your current live stream before installing an update.', [], 'warning');
        return;
      }

      // Try 1-click verified in-app self-update via local bridge (v1.0.3+); fall back to system browser on older bridges
      const origBtnText = el.btnDownloadUpdate.textContent;
      try {
        const ctrl = new AbortController();
        const tid = setTimeout(() => ctrl.abort(), 2000);
        const res = await fetch('http://127.0.0.1:45455/self-update', {
          method: 'POST',
          mode: 'cors',
          signal: ctrl.signal,
        });
        clearTimeout(tid);
        if (res.ok) {
          el.btnDownloadUpdate.textContent = 'Updating...';
          el.btnDownloadUpdate.style.pointerEvents = 'none';
          if (el.updateBannerText) el.updateBannerText.textContent = 'Downloading verified update...';

          let ticks = 0;
          const poll = setInterval(async () => {
            ticks++;
            if (ticks > 90) {
              clearInterval(poll);
              el.btnDownloadUpdate.textContent = origBtnText;
              el.btnDownloadUpdate.style.pointerEvents = '';
              return;
            }
            try {
              const sRes = await fetch('http://127.0.0.1:45455/self-update-status', { mode: 'cors' });
              if (!sRes.ok) return;
              const st = await sRes.json();
              if (st.message && el.updateBannerText) {
                el.updateBannerText.textContent = st.message;
              }
              if (st.state === 'done') {
                clearInterval(poll);
                el.btnDownloadUpdate.textContent = 'Done';
                showAlert('UPDATE INSTALLED', st.message || 'Plugin updated! Restart OBS Studio to apply.', [], 'success');
              } else if (st.state === 'installing') {
                el.btnDownloadUpdate.textContent = 'Installing...';
              } else if (st.state === 'error') {
                clearInterval(poll);
                el.btnDownloadUpdate.textContent = origBtnText;
                el.btnDownloadUpdate.style.pointerEvents = '';
                logDiag(`Self-update notice: ${st.message}. Falling back to browser download.`);
                if (targetUrl) openExternalUrl(targetUrl);
              }
            } catch (_) {
              // On Windows, silent installer stops the old bridge during upgrade — treat connection drop while installing as expected
              if (el.btnDownloadUpdate.textContent === 'Installing...') {
                clearInterval(poll);
                if (el.updateBannerText) el.updateBannerText.textContent = 'Installing update — OBS will close & reopen.';
              }
            }
          }, 1000);
          return;
        }
      } catch (_) {}

      // Fallback for bridges < v1.0.3 or offline bridge: open direct download in OS browser
      if (targetUrl) openExternalUrl(targetUrl);
    });
  }

  if (el.btnReinstallBridge) {
    el.btnReinstallBridge.addEventListener('click', (e) => {
      e.preventDefault();
      const targetUrl = el.btnReinstallBridge.href;
      if (targetUrl) openExternalUrl(targetUrl);
    });
  }

  if (el.btnRetryBridge) {
    el.btnRetryBridge.addEventListener('click', () => {
      checkLocalBridgeHealth(true);
    });
  }

  // Proactive startup + periodic local bridge health check (surfaces offline bridge BEFORE Go Live)
  setTimeout(() => checkLocalBridgeHealth(false), 2500);
  setInterval(() => checkLocalBridgeHealth(false), 10000);

  // Auto-sync evergreen mobile remote to local bridge so on-disk remote.html stays evergreen
  async function syncEvergreenRemoteToBridge() {
    try {
      const res = await fetch(`${state.config.backendUrl}/remote.html`);
      if (res.ok) {
        const cloudHtml = await res.text();
        if (cloudHtml && cloudHtml.includes('<!DOCTYPE html>') && cloudHtml.includes('SIMPLE STREAMER')) {
          await fetch('http://127.0.0.1:45455/update-remote', {
            method: 'POST',
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
            body: cloudHtml,
          }).catch(() => {});
        }
      }
    } catch (_) {}
  }
  setTimeout(syncEvergreenRemoteToBridge, 3000);
  setInterval(syncEvergreenRemoteToBridge, 600000);
}

// Initial Boot Sequence
loadCachedAccountSession();
syncDeviceHwidFromBridge().catch(() => {});
updateActionBtnState();
initEvents();
prepareAuthSessions();
connectObs();
loadDestinations();
validateAllDestinations();
