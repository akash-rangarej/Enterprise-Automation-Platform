export type RoleName = "Admin" | "Manager" | "User";

export type AuthUser = {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  roles: RoleName[];
  permissions: string[];
};

export type AuthResponse = {
  accessToken: string;
  expiresInSeconds: number;
  user: AuthUser;
};
