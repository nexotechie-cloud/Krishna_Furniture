import type { User } from '../../../../types';
import AdminIcon from '../../../../components/common/AdminIcon';

interface UserTableProps {
  users: User[];
  loading: boolean;
  onEdit: (user: User) => void;
  onDelete: (userId: number | string | undefined) => void;
}

const UserTable = ({ users, loading, onEdit, onDelete }: UserTableProps) => {
  if (loading) {
    return (
      <div className="loading-spinner">
        <div style={{ fontSize: '24px', marginBottom: '8px' }}>⟳</div>
        <p>Loading users...</p>
      </div>
    );
  }

  if (!users || users.length === 0) {
    return (
      <div className="empty-state">
        <p>No users found.</p>
      </div>
    );
  }

  return (
    <div className="table-wrapper">
      <table className="users-table">
        <thead>
          <tr>
            <th style={{ width: '100px' }}>User ID</th>
            <th>Name</th>
            <th>Phone</th>
            <th>Username</th>
            <th>Email</th>
            <th style={{ width: '140px' }}>Role</th>
            <th style={{ width: '100px' }}>Status</th>
            <th style={{ width: '130px' }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id || user.user_id}>
              <td>
                <span className="user-id">{user.user_id || (user.id != null ? `USR-${String(user.id).padStart(3, '0')}` : '-')}</span>
              </td>
              <td>{user.name || '-'}</td>
              <td>{user.contact_number || '-'}</td>
              <td>{user.username || '-'}</td>
              <td>{user.email || '-'}</td>
              <td>
                {user.roles?.length ? user.roles.map(role => role.display_name || role.name).filter(Boolean).join(', ') : user.role || '-'}
              </td>
              <td>
                <span
                  className={`status-badge ${(user.is_active ?? user.status !== 'Inactive') ? 'status-active' : 'status-inactive'}`}
                >
                  {user.is_active === false || user.status === 'Inactive' ? 'Inactive' : 'Active'}
                </span>
              </td>
              <td>
                <div className="action-buttons">
                  <button
                    className="icon-btn edit"
                    title="Edit user"
                    onClick={() => onEdit(user)}
                  >
                    <AdminIcon name="edit" />
                  </button>
                  <button
                    className="icon-btn delete"
                    title="Delete user"
                    onClick={() => onDelete(user.id ?? user.user_id)}
                  >
                    <AdminIcon name="delete" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default UserTable;


