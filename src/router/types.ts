/** SPA view ids (legacy name kept for the shell's state.view). */
export type ViewId =
  | "home"
  | "login"
  | "register"
  | "forgot"
  | "reset"
  | "verify"
  | "deck"
  | "recommendations"
  | "likes"
  | "matches"
  | "chat"
  | "profile"
  | "edit-profile"
  | "consents"
  | "plus"
  | "onboard"
  | "person"
  | "delete-account"
  | "support"
  | "notifications"
  | "archive"
  | "blog";

export type MatchedRoute = {
  view: ViewId;
  /** Chat or person profile id from URL. */
  id?: number;
  /** Invite code captured from /r/:code (caller should persist). */
  inviteRef?: string;
};

export type GuestSession = {
  loggedIn: false;
};

export type UserSession = {
  loggedIn: true;
  isGuest: boolean;
  needsProfileSetup?: boolean;
};

export type Session = GuestSession | UserSession;

export type RoutePlan =
  | { kind: "show"; view: ViewId }
  | { kind: "login"; pendingPath: string }
  | { kind: "feed" }
  | { kind: "person"; id: number }
  | { kind: "chat"; id: number };
