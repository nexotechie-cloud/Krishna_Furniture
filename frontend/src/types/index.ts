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
  /** 'Active' | 'Inactive' */
  status?: string;
  is_active?: boolean;
}

/** Payload used to create/update a user. */
export interface UserPayload {
  username: string;
  email: string;
  phone: string;
  first_name: string;
  last_name: string;
  role_name: string;
  is_active: boolean;
  password?: string;
}

/** Standard shape of the backend API response envelope. */
export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}