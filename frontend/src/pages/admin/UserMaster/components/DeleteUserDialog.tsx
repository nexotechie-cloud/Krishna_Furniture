import Modal from '../../../../components/common/Modal';
import Button from '../../../../components/common/Button';
import type { User } from '../../../../types';

interface DeleteUserDialogProps {
  open: boolean;
  user: User | null;
  onConfirm: () => void;
  onCancel: () => void;
}

const DeleteUserDialog = ({ open, user, onConfirm, onCancel }: DeleteUserDialogProps) => (
  <Modal open={open} onClose={onCancel} title="Delete User">
    <div style={{ padding: 24 }}>
      <p>Are you sure you want to delete <strong>{user?.name || user?.email || 'this user'}</strong>?</p>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button variant="danger" onClick={onConfirm}>Delete User</Button>
      </div>
    </div>
  </Modal>
);

export default DeleteUserDialog;
