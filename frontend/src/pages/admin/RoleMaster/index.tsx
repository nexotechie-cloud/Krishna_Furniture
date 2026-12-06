import { useState, useEffect, useCallback } from 'react';
import type { ChangeEvent } from 'react';
import type { AxiosError } from 'axios';
import {
  getRoles,
  createRole,
  updateRole,
  deleteRole,
} from '../../../api/roleApi';
import RoleTable from './components/RoleTable';
import RoleFormModal from './components/RoleFormModal';
import RoleSearch from './components/RoleSearch';
import DeleteRoleDialog from './components/DeleteRoleDialog';
import Button from '../../../components/common/Button';
import AdminIcon from '../../../components/common/AdminIcon';
import type { Role, RolePayload } from '../../../types';
import './RoleMaster.css';

type ModalMode = 'add' | 'edit';

const RoleMaster = () => {
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<ModalMode>('add');
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [roleToDelete, setRoleToDelete] = useState<Role | null>(null);

  const clearMessages = useCallback(() => {
    setError(null);
    setSuccess(null);
  }, []);

  const fetchRoles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await getRoles();
      if (response.data.success) {
        setRoles(response.data.data);
      } else {
        setError(response.data.message || 'Failed to fetch roles');
      }
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setError(axiosErr.response?.data?.message || 'Unable to load roles. Please check the API connection.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intended: fetch roles on mount
    fetchRoles();
  }, [fetchRoles]);

  const handleAddRole = () => {
    clearMessages();
    setModalMode('add');
    setEditingRole(null);
    setShowModal(true);
  };

  const handleEditRole = (role: Role) => {
    clearMessages();
    setModalMode('edit');
    setEditingRole(role);
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingRole(null);
  };

  const handleDeleteClick = (roleId: number | string | undefined) => {
    clearMessages();
    const role = roles.find((r) => String(r.id ?? r.role_id) === String(roleId));
    if (role?.is_system) {
      setError('System roles cannot be deleted');
      return;
    }
    setRoleToDelete(role || null);
    setShowDeleteDialog(true);
  };

  const handleSaveRole = async (data: RolePayload) => {
    clearMessages();
    try {
      if (modalMode === 'add') {
        const response = await createRole(data);
        if (response.data.success) {
          setSuccess('Role created successfully');
          setShowModal(false);
          await fetchRoles();
        } else {
          throw new Error(response.data.message || 'Failed to create role');
        }
      } else {
        if (!editingRole) {
          setError('Cannot update role: no role selected');
          return;
        }
        const roleId = editingRole.id ?? editingRole.role_id;
        if (roleId == null) {
          setError('Cannot update role: missing role ID');
          return;
        }
        const response = await updateRole(roleId, data);
        if (response.data.success) {
          setSuccess('Role updated successfully');
          setShowModal(false);
          await fetchRoles();
        } else {
          throw new Error(response.data.message || 'Failed to update role');
        }
      }
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      throw new Error(axiosErr.response?.data?.message || (err instanceof Error ? err.message : 'An error occurred'), { cause: err });
    }
  };

  const handleConfirmDelete = async () => {
    if (!roleToDelete) return;
    clearMessages();
    const roleId = roleToDelete.id ?? roleToDelete.role_id;
    if (roleId == null) return;
    try {
      const response = await deleteRole(roleId);
      if (response.data.success) {
        setSuccess('Role deleted successfully');
        setShowDeleteDialog(false);
        setRoleToDelete(null);
        fetchRoles();
      } else {
        setError(response.data.message || 'Failed to delete role');
      }
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setError(axiosErr.response?.data?.message || 'Failed to delete role');
    }
  };

  const handleSearchChange = (e: ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value);

  const handleReset = () => {
    setSearchTerm('');
    clearMessages();
  };

  const filteredRoles = roles.filter((role) => {
    const term = searchTerm.trim().toLowerCase();
    return (
      role.name?.toLowerCase().includes(term) ||
      role.display_name?.toLowerCase().includes(term) ||
      role.description?.toLowerCase().includes(term)
    );
  });

  return (
    <div className="role-master">
      <div className="master-page-heading">
       <div className="page-header">
        <h1 className="page-title">Role Master</h1>
        <p className="page-subtitle">Manage system roles, display names, and access levels.</p>
       </div>

      <Button
        variant="primary"
        className="add-button"
        onClick={handleAddRole}
      >
        Add role <AdminIcon name="plus" className="add-button-plus" />
      </Button>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">{error}</div>
      )}
      {success && (
        <div className="alert alert-success" role="alert">{success}</div>
      )}

      <section className="master-table-card" aria-label="Roles">
      <RoleSearch
        searchTerm={searchTerm}
        onSearchChange={handleSearchChange}
        onReset={handleReset}
      />

      <RoleTable
        roles={filteredRoles}
        loading={loading}
        onEdit={handleEditRole}
        onDelete={handleDeleteClick}
      />
      {!loading && <div className="master-table-footer"><span>{filteredRoles.length} {filteredRoles.length === 1 ? 'role' : 'roles'}</span><span>System and custom access roles</span></div>}
      </section>

      {showModal && <RoleFormModal
        key={`${modalMode}-${editingRole?.id ?? 'new'}`}
        open={showModal}
        mode={modalMode}
        initialData={editingRole}
        onClose={handleCloseModal}
        onSubmit={handleSaveRole}
      />}

      <DeleteRoleDialog
        open={showDeleteDialog}
        role={roleToDelete}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          setShowDeleteDialog(false);
          setRoleToDelete(null);
        }}
      />
    </div>
  );
};

export default RoleMaster;
