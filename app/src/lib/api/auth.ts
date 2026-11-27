import { adapters } from "./adapters";
import { http, unwrap } from "../http";
import { sessionCookies } from "../sessionCookies";
import type {
  AuthSessionDto,
  AuthTokensDto,
  ChangePasswordPayload,
  LoginPayload,
  RegisterPayload,
  UserDto,
} from "../../types/api";

export const authApi = {
  register: async (payload: RegisterPayload) => {
    const tokens = await unwrap<AuthTokensDto>(
      http.post("/api/auth/register", payload),
      adapters.auth,
    );
    return tokens;
  },

  login: (payload: LoginPayload) =>
    unwrap<AuthTokensDto>(http.post("/api/auth/login", payload), adapters.auth),

  refresh: (refreshToken: string) =>
    unwrap<AuthTokensDto>(
      http.post("/api/auth/refresh", { refreshToken }),
      adapters.auth,
    ),

  verifyEmail: (token: string) =>
    unwrap<void>(http.get(`/api/auth/verify-email`, { params: { token } })),

  forgotPassword: (email: string) =>
    unwrap<void>(http.post("/api/auth/forgot-password", { email })),

  resetPassword: (token: string, newPassword: string) =>
    unwrap<void>(http.post("/api/auth/reset-password", { token, newPassword })),

  logout: () =>
    unwrap<void>(
      http.post("/api/auth/logout", {
        refreshToken: sessionCookies.refreshToken,
      }),
    ),

  me: () => unwrap<UserDto>(http.get("/api/users/me"), adapters.user),

  // ---- v2 §1 -------------------------------------------------------------
  /** Returns a fresh token pair (new session); every other session is revoked. */
  changePassword: (payload: ChangePasswordPayload) =>
    unwrap<AuthTokensDto>(
      http.post("/api/auth/change-password", payload),
      adapters.auth,
    ),

  sessions: () =>
    unwrap<AuthSessionDto[]>(http.get("/api/auth/sessions"), adapters.session),

  revokeSession: (sessionId: string) =>
    unwrap<void>(
      http.delete(`/api/auth/sessions/${encodeURIComponent(sessionId)}`),
    ),

  logoutAll: () => unwrap<void>(http.post("/api/auth/logout-all")),

  /** Public; always 200 (no account enumeration). */
  resendVerification: (email: string) =>
    unwrap<void>(http.post("/api/auth/resend-verification", { email })),

  /** Public; sets the password and returns a signed-in token pair. */
  acceptInvite: (token: string, newPassword: string) =>
    unwrap<AuthTokensDto>(
      http.post("/api/auth/accept-invite", { token, newPassword }),
      adapters.auth,
    ),
};
