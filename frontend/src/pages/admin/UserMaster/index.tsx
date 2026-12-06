import { useState, useEffect, useCallback } from 'react';
import type { ChangeEvent } from 'react';
import type { AxiosError } from 'axios';
import {
  getUsers,
  createUser,
  updateUser,
  deleteUser,
} from '../../../api/userApi';
import UserTable from './components/UserTable';
import UserFormModal from './components/UserFormModal';
import UserSearch from './components/UserSearch';
import DeleteUserDialog from './components/DeleteUserDialog';
import Button from '../../../components/common/Button';
import AdminIcon from '../../../components/common/AdminIcon';
import type { User, UserPayload } from '../../../types';
import './UserMaster.css';

type ModalMode = 'add' | 'edit';

const UserMaster = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All statuses');
  const [roleFilter, setRoleFilter] = useState<string[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<ModalMode>('add');
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);

  const clearMessages = useCallback(() => {
    setError(null);
    setSuccess(null);
  }, []);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await getUsers();
      if (response.data.success) {
        setUsers(response.data.data);
      } else {
        setError(response.data.message || 'Failed to fetch users');
      }
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setError(axiosErr.response?.data?.message || 'Unable to load users. Please check the API connection.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intended: fetch users on mount
    fetchUsers();
  }, [fetchUsers]);

  const handleAddUser = () => {
    clearMessages();
    setModalMode('add');
    setEditingUser(null);
    setShowModal(true);
  };

  const handleEditUser = (user: User) => {
    clearMessages();
    setModalMode('edit');
    setEditingUser(user);
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingUser(null);
  };

  const handleDeleteClick = (userId: number | string | undefined) => {
    clearMessages();
    const user = users.find((u) => String(u.id ?? u.user_id) === String(userId));
    setUserToDelete(user || null);
    setShowDeleteDialog(true);
  };

  const handleSaveUser = async (data: UserPayload) => {
    clearMessages();
    try {
      if (modalMode === 'add') {
        const response = await createUser(data);
        if (response.data.success) {
          setSuccess('User created successfully');
          setShowModal(false);
          await fetchUsers();
        } else {
          throw new Error(response.data.message || 'Failed to create user');
        }
      } else {
        if (!editingUser) {
          setError('Cannot update user: no user selected');
          return;
        }
        const userId = editingUser.id ?? editingUser.user_id;
        if (userId == null) {
          setError('Cannot update user: missing user ID');
          return;
        }
        const response = await updateUser(userId, data);
        if (response.data.success) {
          setSuccess('User updated successfully');
          setShowModal(false);
          await fetchUsers();
        } else {
          throw new Error(response.data.message || 'Failed to update user');
        }
      }
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      throw new Error(axiosErr.response?.data?.message || (err instanceof Error ? err.message : 'An error occurred'), { cause: err });
    }
  };
const handleConfirmDelete = async () => {
    if (!userToDelete) return;
    clearMessages();
    const userId = userToDelete.id ?? userToDelete.user_id;
    if (userId == null) return;
    try {
      const response = await deleteUser(userId);
      if (response.data.success) {
        setSuccess('User deleted successfully');
        setShowDeleteDialog(false);
        setUserToDelete(null);
        fetchUsers();
      } else {
        setError(response.data.message || 'Failed to delete user');
      }
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setError(axiosErr.response?.data?.message || 'Failed to delete user');
    }
  };

  const handleSearchChange = (e: ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value);
  const handleStatusChange = (e: ChangeEvent<HTMLSelectElement>) => setStatusFilter(e.target.value);
  const handleReset = () => {
    setSearchTerm('');
    setStatusFilter('All statuses');
    setRoleFilter([]);
    clearMessages();
  };

  const filteredUsers = users.filter((user) => {
    const matchesSearch =
      user.user_id?.toLowerCase().includes(searchTerm.trim().toLowerCase()) ||
      user.name?.toLowerCase().includes(searchTerm.trim().toLowerCase()) ||
      user.username?.toLowerCase().includes(searchTerm.trim().toLowerCase()) ||
      user.email?.toLowerCase().includes(searchTerm.trim().toLowerCase()) ||
      user.contact_number?.toLowerCase().includes(searchTerm.trim().toLowerCase()) ||
      user.roles?.some(role => `${role.name || ''} ${role.display_name || ''}`.toLowerCase().includes(searchTerm.trim().toLowerCase())) ||
      user.role?.toLowerCase().includes(searchTerm.trim().toLowerCase());
    const matchesStatus =
      statusFilter === 'All statuses' || user.status === statusFilter;
    const userRoles = user.roles?.map(role => role.name || role.display_name || '') || [];
    const matchesRoles = !roleFilter.length || roleFilter.some(role => userRoles.includes(role));
    return matchesSearch && matchesStatus && matchesRoles;
  });

  return (
    <div className="user-master">
      <div className="master-page-heading">
       <div className="page-header">
        <h1 className="page-title">User Master</h1>
        <p className="page-subtitle">Manage admin users, role assignments, and account status.</p>
       </div>

      <Button
        variant="primary"
        className="add-button"
        onClick={handleAddUser}
      >
        Add user <AdminIcon name="plus" className="add-button-plus" />
      </Button>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">{error}</div>
      )}
      {success && (
        <div className="alert alert-success" role="alert">{success}</div>
      )}

      <section className="master-table-card" aria-label="Users">
      <UserSearch
        searchTerm={searchTerm}
        statusFilter={statusFilter}
        roleOptions={[...new Set(users.flatMap(user => user.roles?.map(role => role.name || role.display_name || '').filter(Boolean) || []))]}
        roleFilter={roleFilter}
        onRoleChange={event => setRoleFilter(Array.from(event.target.selectedOptions, option => option.value))}
        onSearchChange={handleSearchChange}
        onStatusChange={handleStatusChange}
        onReset={handleReset}
      />

      <UserTable
        users={filteredUsers}
        loading={loading}
        onEdit={handleEditUser}
        onDelete={handleDeleteClick}
      />
      {!loading && <div className="master-table-footer"><span>{filteredUsers.length} {filteredUsers.length === 1 ? 'user' : 'users'}</span><span>Demo accounts only · No authentication is configured</span></div>}
      </section>

      {showModal && <UserFormModal
        key={`${modalMode}-${editingUser?.id ?? 'new'}`}
        open={showModal}
        mode={modalMode}
        initialData={editingUser}
        onClose={handleCloseModal}
        onSubmit={handleSaveUser}
      />}

      <DeleteUserDialog
        open={showDeleteDialog}
        user={userToDelete}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          setShowDeleteDialog(false);
          setUserToDelete(null);
        }}
      />
    </div>
  );
};

export default UserMaster;
