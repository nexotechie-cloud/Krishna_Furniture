import type { ChangeEvent } from 'react';
import AdminIcon from '../../../../components/common/AdminIcon';

interface RoleSearchProps {
  searchTerm: string;
  onSearchChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onReset: () => void;
}

const RoleSearch = ({ searchTerm, onSearchChange, onReset }: RoleSearchProps) => (
  <div className="controls">
    <div className="search-wrapper">
      <input
        type="text"
        className="search-input"
        placeholder="Search by role name or display name..."
        value={searchTerm}
        onChange={onSearchChange}
      />
      <AdminIcon name="search" />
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

export default RoleSearch;
