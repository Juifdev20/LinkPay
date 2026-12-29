import axios from 'axios';
import { useNetwork, useNeedsNetwork, OUTBOX_SEND_TIMEOUT_MS } from './network';
import { useOutbox } from './outbox';
import { useOtpPrompt } from './otp-prompt';
import { useAppCodePrompt } from './app-code-prompt';
import { useCashUnlockPrompt } from './cash-unlock-prompt';
import { useStockPasswordPrompt, rememberStockPassword, recalledStockPassword, forgetStockPassword } from './stock-password-prompt';
import { getConfirmToken, setConfirmToken, clearConfirmToken } from './confirm-token';
import { useSubscriptionPrompt } from './subscription-prompt';
import { getToken, hasSession, getRememberMe, setTokens, clearTokens, TOKEN_ACCESS_KEY, TOKEN_REFRESH_KEY } from './token-storage';
import { COOKIE_AUTH, COOKIE_HEADERS } from './auth-mode';
import { clientPlatform, useDeviceUntrusted } from './client-platform';

const rawUrl = (import.meta.env.VITE_API_URL || '/api/v1').toString().replace(/\/$/, '');
const API_URL = rawUrl.endsWith('/api/v1') ? rawUrl : `${rawUrl}/api/v1`;

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
  // No request waits for ever on a silent network (the longest one, a Mobile Money initiation, answers within seconds).
  timeout: 45_000,
  // Cookie mode: the browser attaches the HttpOnly session cookies; our headers tell the API so (and satisfy its CSRF check).
  ...(COOKIE_AUTH ? { withCredentials: true } : {}),
});

api.interceptors.request.use((config) => {
  // The outbox is sending: a request that gets no answer gives up sooner, so the next attempt is not far.
  if (useOutbox.getState().flushing && (!config.timeout || config.timeout > OUTBOX_SEND_TIMEOUT_MS)) config.timeout = OUTBOX_SEND_TIMEOUT_MS;
  // Where this session runs (the API applies its device-integrity rule to Android-app sessions).
  config.headers['x-client-platform'] = clientPlatform();
  if (COOKIE_AUTH) {
    Object.entries(COOKIE_HEADERS).forEach(([k, v]) => { config.headers[k] = v; });
    // "Se souvenir de moi" off = session cookies that die with the browser.
    config.headers['x-auth-remember'] = getRememberMe() ? '1' : '0';
  } else {
    const token = getToken(TOKEN_ACCESS_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  // Sent whenever the user confirmed with their access code in the last 5 minutes.
  const confirm = getConfirmToken();
  if (confirm) config.headers['x-confirm-token'] = confirm;
  // The patron's stock password, if it was given in the last few minutes.
  const stockPassword = recalledStockPassword();
  if (stockPassword && !config.headers['x-stock-password']) config.headers['x-stock-password'] = stockPassword;
  return config;
});

api.interceptors.response.use(
  (response) => {
    useNetwork.getState().reachable();
    return response;
  },
  async (error) => {
    // Any HTTP answer means the server is reachable; no answer at all means offline.
    if (error?.response) useNetwork.getState().reachable();
    else if (error?.code !== 'ERR_CANCELED') useNetwork.getState().unreachable();
    // An action that needs the server and could not reach it says so, instead of failing without a word. Not for
    // reads (the screen keeps what it has), nor for what has its own offline path or is the outbox sending.
    if (!error?.response && error?.code !== 'ERR_CANCELED' && (error?.config?.method ?? 'get').toLowerCase() !== 'get'
      && !error?.config?.offlineFallback && !useOutbox.getState().flushing) {
      useNeedsNetwork.getState().show(error?.code === 'ECONNABORTED'
        ? "Le serveur n'a pas répondu à temps. Vérifiez dans l'historique si l'action est passée avant de la refaire."
        : "Pas de connexion : cette action a besoin d'Internet et n'a pas été envoyée. Réessayez dès que le réseau revient.");
    }
    if (error.response?.status === 403) {
      const code = error.response.data?.code;
      // Sensitive admin action: ask for a fresh authenticator code, then repeat
      // the request with it (up to 3 tries if the code is wrong).
      if ((code === 'OTP_STEP_UP_REQUIRED' || code === 'OTP_STEP_UP_INVALID') && (error.config._otpTries ?? 0) < 3) {
        error.config._otpTries = (error.config._otpTries ?? 0) + 1;
        const otp = await useOtpPrompt.getState().ask(code === 'OTP_STEP_UP_INVALID');
        if (otp) {
          error.config.headers['x-otp-code'] = otp;
          return api(error.config);
        }
      }
      // Adding stock, recording a movement, validating an inventory: the API
      // wants the patron's shared stock password. Ask, then repeat the request.
      if ((code === 'STOCK_PASSWORD_REQUIRED' || code === 'STOCK_PASSWORD_INVALID') && !error.config._stockAsked) {
        forgetStockPassword();
        const password = await useStockPasswordPrompt.getState().ask();
        if (password) {
          rememberStockPassword(password);
          error.config._stockAsked = true;
          error.config.headers['x-stock-password'] = password;
          return api(error.config);
        }
      }
      // Sensitive action (till): ask for the user's own
      // access code, trade it for a 5-minute confirmation token, then repeat
      // the request. Up to 3 wrong codes before giving up. (Used for the till.)
      if (code === 'APP_CODE_CONFIRM_REQUIRED' && !error.config._confirmed) {
        clearConfirmToken();
        let message = '';
        for (let attempt = 0; attempt < 3; attempt++) {
          const typed = await useAppCodePrompt.getState().ask(message);
          if (!typed) break;
          try {
            const { data } = await api.post('/auth/app-code/confirm', { code: typed });
            setConfirmToken(data.confirmation_token, data.expires_in);
            error.config._confirmed = true;
            error.config.headers['x-confirm-token'] = data.confirmation_token;
            return api(error.config);
          } catch (confirmErr: any) {
            const d = confirmErr?.response?.data;
            if (d?.code === 'SESSION_TERMINATED') { clearTokens(); window.location.href = '/login'; break; }
            message = d?.message || 'Code incorrect.';
            if (confirmErr?.response?.status === 429) break; // locked: the error below tells the user
          }
        }
      }
      // The day's cash is closed (shop closed): offer the emergency unlock (secret code + reason), then repeat the request once.
      if (code === 'CASH_DAY_CLOSED' && !error.config._unlockAsked && error.response.data?.closing_id) {
        error.config._unlockAsked = true;
        const d = error.response.data;
        const unlocked = await useCashUnlockPrompt.getState().ask({ merchantId: d.merchant_id, closingId: d.closing_id, message: d.message });
        if (unlocked) return api(error.config);
      }
      // Android app: money can't leave without a recent device verification. Do it, then repeat the request once.
      if (code === 'DEVICE_INTEGRITY_REQUIRED' && !error.config._attested) {
        error.config._attested = true;
        // Loaded on demand: device-integrity itself uses this client.
        const { runDeviceCheck } = await import('./device-integrity');
        if (await runDeviceCheck(true)) return api(error.config);
      }
      if (code === 'DEVICE_UNTRUSTED' || code === 'DEVICE_INTEGRITY_REQUIRED') {
        useDeviceUntrusted.getState().show(error.response.data?.message);
      }
      // The business has no active subscription: tell the user and lead them to pay.
      if (code === 'SUBSCRIPTION_REQUIRED') {
        useSubscriptionPrompt.getState().show(error.response.data);
      }
      // An administrator session without the second factor can only set it up.
      if (code === 'MFA_REQUIRED' && window.location.pathname !== '/admin-2fa') {
        window.location.href = '/admin-2fa';
      }
    }
    if (error.response?.status === 401) {
      const refreshToken = COOKIE_AUTH ? (hasSession() ? 'cookie' : null) : getToken(TOKEN_REFRESH_KEY);
      if (refreshToken && !error.config._retry) {
        error.config._retry = true;
        try {
          // Cookie mode: the refresh cookie is sent by the browser and the new session comes back as cookies.
          const { data } = COOKIE_AUTH
            ? await axios.post(`${API_URL}/auth/refresh`, {}, { withCredentials: true, headers: { ...COOKIE_HEADERS, 'x-auth-remember': getRememberMe() ? '1' : '0' } })
            : await axios.post(`${API_URL}/auth/refresh`, { refresh_token: refreshToken });
          if (!COOKIE_AUTH) {
            setTokens(data.access_token, data.refresh_token);
            error.config.headers.Authorization = `Bearer ${data.access_token}`;
          }
          return api(error.config);
        } catch (refreshErr: any) {
          // Only a real rejection from the server (the refresh token is
          // actually dead — explicit logout or an admin reset happened)
          // means this device should be logged out. A network-level
          // failure (offline, timeout, DNS, a momentary 5xx) never reached
          // the server at all — the refresh token is still perfectly
          // valid, we just couldn't ask right now. Wiping the session on
          // every dropped connection is exactly what was silently
          // "forgetting" users on flaky mobile networks — keep the tokens
          // and let the next request retry naturally instead.
          if (refreshErr.response?.status === 401) {
            clearTokens();
            window.location.href = '/login';
          }
        }
      } else if (!refreshToken) {
        // No refresh token ever existed — genuinely not logged in.
        clearTokens();
        if (window.location.pathname !== '/login' && !window.location.pathname.startsWith('/p/')) {
          window.location.href = '/login';
        }
      }
      // else: this request had already been retried once after a refresh
      // and still got a 401 — don't force a logout for what may be a
      // transient/isolated failure; just let it surface to the caller.
    }
    return Promise.reject(error);
  },
);

export default api;
