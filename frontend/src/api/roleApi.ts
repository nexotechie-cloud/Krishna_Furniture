import type { AxiosResponse } from 'axios';
import api from './axios';
import type { ApiResponse, Permission, Role, RolePayload } from '../types';

/**
 * Fetch all roles from the API.
 * @returns Promise resolving to { success, message, data: Role[] }
 */
export const getRoles = (): Promise<AxiosResponse<ApiResponse<Role[]>>> =>
  api.get('/roles');

/**
 * Fetch a single role by ID.
 * @param id - Role ID
 * @returns Promise resolving to { success, message, data: Role }
 */
export const getRoleById = (id: string | number): Promise<AxiosResponse<ApiResponse<Role>>> =>
  api.get(`/roles/${id}`);

/**
 * Create a new role.
 * @param data - Role creation payload
 * @returns Promise resolving to { success, message, data: Role }
 */
export const createRole = (data: RolePayload): Promise<AxiosResponse<ApiResponse<Role>>> =>
  api.post('/roles', data);

/**
 * Update an existing role.
 * @param id - Role ID
 * @param data - Role update payload
 * @returns Promise resolving to { success, message, data: Role }
 */
export const updateRole = (
  id: string | number,
  data: Partial<RolePayload>,
): Promise<AxiosResponse<ApiResponse<Role>>> =>
  api.put(`/roles/${id}`, data);

/**
 * Delete a role.
 * @param id - Role ID
 * @returns Promise resolving to { success, message }
 */
export const deleteRole = (id: string | number): Promise<AxiosResponse<ApiResponse<unknown>>> =>
  api.delete(`/roles/${id}`);

export const getPermissions = (): Promise<AxiosResponse<ApiResponse<Permission[]>>> =>
  api.get('/roles/permissions');

export const getRolePermissions = (id: string | number): Promise<AxiosResponse<ApiResponse<Permission[]>>> =>
  api.get(`/roles/${id}/permissions`);

export const updateRolePermissions = (id: string | number, permissionIds: number[]): Promise<AxiosResponse<ApiResponse<Permission[]>>> =>
  api.put(`/roles/${id}/permissions`, { permissionIds });
