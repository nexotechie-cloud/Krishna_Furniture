import Modal from '../../../../components/common/Modal';
import Button from '../../../../components/common/Button';
import type { Role } from '../../../../types';

interface DeleteRoleDialogProps {
  open: boolean;
  role: Role | null;
  onConfirm: () => void;
  onCancel: () => void;
}

const DeleteRoleDialog = ({ open, role, onConfirm, onCancel }: DeleteRoleDialogProps) => {
  const roleLabel = role ? `${role.display_name || role.name || 'this role'}` : 'this role';

  return (
    <Modal open={open} onClose={onCancel} title="Delete Role">
      <div style={{ textAlign: 'center', color: '#333', marginBottom: '20px' }}>
        <p style={{ fontSize: '15px', margin: '0 0 8px 0' }}>Are you sure you want to delete <strong>{roleLabel}</strong>?</p>
        <p style={{ fontSize: '13px', color: '#6b6375', margin: 0 }}>This action cannot be undone.</p>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="danger" onClick={onConfirm}>
          Delete Role
        </Button>
      </div>
    </Modal>
  );
};

export default DeleteRoleDialog;
