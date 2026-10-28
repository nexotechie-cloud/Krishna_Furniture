import Modal from '../../../../components/common/Modal';
import Button from '../../../../components/common/Button';
import type { User } from '../../../../types';

interface DeleteUserDialogProps {
  open: boolean;
  user: User | null;
  onConfirm: () => void;
  onCancel: () => void;
}

const DeleteUserDialog = ({ open, user, onConfirm, onCancel }: DeleteUserDialogProps) => {
  const userLabel = user ? `${user.name || user.username || 'this user'}` : 'this user';

  return (
    <Modal open={open} onClose={onCancel} title="Delete User">
      <div style={{ textAlign: 'center', color: '#333', marginBottom: '20px' }}>
        <p style={{ fontSize: '15px', margin: '0 0 8px 0' }}>Are you sure you want to delete <strong>{userLabel}</strong>?</p>
        <p style={{ fontSize: '13px', color: '#6b6375', margin: 0 }}>This action cannot be undone.</p>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="danger" onClick={onConfirm}>
          Delete User
        </Button>
      </div>
    </Modal>
  );
};

export default DeleteUserDialog;