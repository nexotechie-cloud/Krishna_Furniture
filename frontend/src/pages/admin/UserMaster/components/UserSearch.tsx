import type { ChangeEvent } from 'react';

interface UserSearchProps {
  searchTerm: string;
  statusFilter: string;
  onSearchChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onStatusChange: (event: ChangeEvent<HTMLSelectElement>) => void;
  onReset: () => void;
}

const UserSearch = ({ searchTerm, statusFilter, onSearchChange, onStatusChange, onReset }: UserSearchProps) => (
  <div className="search-filters">
    <label>Search users <input value={searchTerm} onChange={onSearchChange} placeholder="Name, email, role..." /></label>
    <label>Status <select value={statusFilter} onChange={onStatusChange}>
      <option>All statuses</option><option>Active</option><option>Inactive</option>
    </select></label>
    <button type="button" onClick={onReset}>Reset</button>
  </div>
);

export default UserSearch;
