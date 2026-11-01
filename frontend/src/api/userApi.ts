import type { AxiosResponse } from 'axios';
import api from './axios';
import type { ApiResponse, Role, User, UserPayload } from '../types';

/**
 * Fetch all users from the API.
 * @returns Promise resolving to { success, message, data: User[] }
 */
export const getUsers = (): Promise<AxiosResponse<ApiResponse<User[]>>> =>
  api.get('/users');

/**
 * Fetch a single user by ID.
 * @param id - User ID
 * @returns Promise resolving to { success, message, data: User }
 */
export const getUserById = (id: string | number): Promise<AxiosResponse<ApiResponse<User>>> =>
  api.get(`/users/${id}`);

/**
 * Create a new user.
 * @param data - User creation payload
 * @returns Promise resolving to { success, message, data: User }
 */
export const createUser = (data: UserPayload): Promise<AxiosResponse<ApiResponse<User>>> =>
  api.post('/users', data);

/**
 * Update an existing user.
 * @param id - User ID
 * @param data - User update payload
 * @returns Promise resolving to { success, message, data: User }
 */
export const updateUser = (
  id: string | number,
  data: Partial<UserPayload>,
): Promise<AxiosResponse<ApiResponse<User>>> =>
  api.put(`/users/${id}`, data);

/**
 * Delete (soft-delete) a user.
 * @param id - User ID
 * @returns Promise resolving to { success, message }
 */
export const deleteUser = (id: string | number): Promise<AxiosResponse<ApiResponse<unknown>>> =>
  api.delete(`/users/${id}`);

export const getUserRoles = (id: string | number): Promise<AxiosResponse<ApiResponse<Role[]>>> =>
  api.get(`/users/${id}/roles`);
