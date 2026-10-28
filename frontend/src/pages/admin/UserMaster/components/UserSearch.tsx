import type { ChangeEvent } from 'react';

interface UserSearchProps {
  searchTerm: string;
  statusFilter: string;
  onSearchChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onStatusChange: (e: ChangeEvent<HTMLSelectElement>) => void;
  onReset: () => void;
}

const UserSearch = ({
  searchTerm,
  statusFilter,
  onSearchChange,
  onStatusChange,
  onReset,
}: UserSearchProps) => {
  const statusOptions = ['All statuses', 'Active', 'Inactive'];

  return (
    <div className="controls">
      <div className="search-wrapper">
        <input
          type="text"
          className="search-input"
          placeholder="Search users..."
          value={searchTerm}
          onChange={onSearchChange}
        />
      </div>
      <div className="status-filter">
        <label>Status</label>
        <select
          className="status-select"
          value={statusFilter}
          onChange={onStatusChange}
        >
          {statusOptions.map((opt) => (
            <option key={opt} value={opt}>{opt}</option>
          ))}
        </select>
      </div>
      <button
        type="button"
        onClick={onReset}
        style={{ padding: '8px 16px', border: '1px solid #e5e4e7', borderRadius: '8px', fontSize: '13px', background: '#fff', color: '#333', cursor: 'pointer' }}
      >
        Reset
      </button>
    </div>
  );
};

export default UserSearch;