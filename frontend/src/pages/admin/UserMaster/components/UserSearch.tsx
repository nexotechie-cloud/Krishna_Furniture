import type { ChangeEvent } from 'react';
import AdminIcon from '../../../../components/common/AdminIcon';

interface UserSearchProps {
  searchTerm: string;
  statusFilter: string;
  onSearchChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onStatusChange: (event: ChangeEvent<HTMLSelectElement>) => void;
  roleOptions: string[];
  roleFilter: string[];
  onRoleChange: (event: ChangeEvent<HTMLSelectElement>) => void;
  onReset: () => void;
}

const UserSearch = ({ searchTerm, statusFilter, onSearchChange, onStatusChange, roleOptions, roleFilter, onRoleChange, onReset }: UserSearchProps) => (
  <div className="search-filters">
    <label><span>Search users</span><AdminIcon name="search" /><input value={searchTerm} onChange={onSearchChange} placeholder="Search users..." /></label>
    <label>Status <select value={statusFilter} onChange={onStatusChange}>
      <option>All statuses</option><option>Active</option><option>Inactive</option>
    </select></label>
    <label>Roles <select multiple value={roleFilter} onChange={onRoleChange} aria-label="Filter by roles">{roleOptions.map(role => <option key={role} value={role}>{role}</option>)}</select></label>
    <button type="button" onClick={onReset}>Reset</button>
  </div>
);

export default UserSearch;
