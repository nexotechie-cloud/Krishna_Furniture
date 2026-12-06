/**
 * Shared domain types for the Krishna Furniture frontend.
 */

/** A user as returned by the backend API. */
export interface User {
  id?: number;
  user_id?: string;
  username?: string;
  first_name?: string;
  last_name?: string;
  /** Display name assembled by the backend. */
  name?: string;
  email?: string;
  contact_number?: string;
  phone?: string;
  role?: string;
  role_name?: string;
  roles?: Role[];
  /** 'Active' | 'Inactive' */
  status?: string;
  is_active?: boolean;
}

/** Payload used to create/update a user. */
export interface UserPayload {
  username: string | null;
  email: string | null;
  phone: string;
  first_name: string;
  last_name: string;
  role_name?: string;
  role_ids?: number[];
  is_active: boolean;
  password?: string;
}

/** Standard shape of the backend API response envelope. */
export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

/** A role as returned by the backend API. */
export interface Role {
  id?: number;
  role_id?: string;
  /** Unique system role key (e.g. 'administrator'). */
  name?: string;
  /** Human-readable role name. */
  display_name?: string;
  description?: string;
  /** When true, the role is a built-in role that cannot be deleted. */
  is_system?: boolean;
  is_active?: boolean;
  /** 'Active' | 'Inactive' */
  status?: string;
  created_at?: string;
  updated_at?: string;
}

/** Payload used to create/update a role. */
export interface RolePayload {
  name: string;
  display_name: string;
  description: string;
  is_system: boolean;
  permissionIds?: number[];
}

export interface Permission {
  id: number;
  name: string;
  display_name: string;
  description?: string;
  module?: string;
}
