import type { Role } from '../../../../types';
import AdminIcon from '../../../../components/common/AdminIcon';

interface RoleTableProps {
  roles: Role[];
  loading: boolean;
  onEdit: (role: Role) => void;
  onDelete: (roleId: number | string | undefined) => void;
}

const formatDate = (value?: string) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const RoleTable = ({ roles, loading, onEdit, onDelete }: RoleTableProps) => {
  if (loading) {
    return (
      <div className="loading-spinner">
        <div style={{ fontSize: '24px', marginBottom: '8px' }}>⟳</div>
        <p>Loading roles...</p>
      </div>
    );
  }

  if (!roles || roles.length === 0) {
    return (
      <div className="empty-state">
        <p>No roles found.</p>
      </div>
    );
  }

  return (
    <div className="table-wrapper">
      <table className="roles-table">
        <thead>
          <tr>
            <th>Role Name</th>
            <th>Display Name</th>
            <th>Description</th>
            <th style={{ width: '130px' }}>System Role</th>
            <th style={{ width: '120px' }}>Created Date</th>
            <th style={{ width: '130px' }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {roles.map((role) => {
            const isSystem = Boolean(role.is_system);
            return (
              <tr key={role.id ?? role.role_id}>
                <td>
                  <span className="role-key">{role.name || '-'}</span>
                </td>
                <td>
                  <span className="role-display-name">{role.display_name || '-'}</span>
                </td>
                <td>
                  <span className="role-description" title={role.description || ''}>
                    {role.description || '-'}
                  </span>
                </td>
                <td>
                  <span className={`role-badge ${isSystem ? 'role-system' : 'role-custom'}`}>
                    {isSystem ? '🔒 System' : 'Custom'}
                  </span>
                </td>
                <td>{formatDate(role.created_at)}</td>
                <td>
                  <div className="action-buttons">
                    <button
                      className="icon-btn edit"
                      title="Edit role"
                      onClick={() => onEdit(role)}
                    >
                      <AdminIcon name="edit" />
                    </button>
                    <button
                      className="icon-btn delete"
                      title={isSystem ? 'System roles cannot be deleted' : 'Delete role'}
                      disabled={isSystem}
                      onClick={() => onDelete(role.id ?? role.role_id)}
                      style={isSystem ? { opacity: 0.4, cursor: 'not-allowed' } : undefined}
                    >
                      <AdminIcon name="delete" />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default RoleTable;

