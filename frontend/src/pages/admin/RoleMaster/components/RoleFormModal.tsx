import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { AxiosError } from 'axios';
import Button from '../../../../components/common/Button';
import Modal from '../../../../components/common/Modal';
import { getPermissions, getRolePermissions } from '../../../../api/roleApi';
import type { Permission, Role, RolePayload } from '../../../../types';

interface RoleFormModalProps {
  open: boolean;
  mode: 'add' | 'edit';
  initialData: Role | null;
  onClose: () => void;
  onSubmit: (payload: RolePayload) => Promise<void>;
}

interface PermissionNode {
  key: string;
  label: string;
  permission?: Permission;
  children: PermissionNode[];
}

const emptyForm = { name: '', display_name: '', description: '', is_system: false };

function toPermissionTree(permissions: Permission[]): PermissionNode[] {
  const roots: PermissionNode[] = [];
  const nodes = new Map<string, PermissionNode>();

  permissions.forEach(permission => {
    const parts = permission.name.split('.').filter(Boolean);
    let parent: PermissionNode | undefined;
    let path = '';
    parts.forEach((part, index) => {
      path = path ? `${path}.${part}` : part;
      let node = nodes.get(path);
      if (!node) {
        node = {
          key: path,
          label: index === parts.length - 1 ? permission.display_name : part,
          children: [],
        };
        nodes.set(path, node);
        if (parent) parent.children.push(node);
        else roots.push(node);
      }
      if (index === parts.length - 1) {
        node.permission = permission;
        node.label = permission.display_name;
      }
      parent = node;
    });
  });

  const sortNodes = (items: PermissionNode[]) => {
    items.sort((a, b) => a.label.localeCompare(b.label));
    items.forEach(item => sortNodes(item.children));
  };
  sortNodes(roots);
  return roots;
}

const RoleFormModal = ({ open, mode, initialData, onClose, onSubmit }: RoleFormModalProps) => {
  const [form, setForm] = useState(mode === 'edit' && initialData ? {
    name: initialData.name || '',
    display_name: initialData.display_name || '',
    description: initialData.description || '',
    is_system: Boolean(initialData.is_system),
  } : emptyForm);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [expandedKeys, setExpandedKeys] = useState<Set<string> | null>(null);
  const [tab, setTab] = useState<'details' | 'permissions'>('details');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const locked = mode === 'edit' && Boolean(initialData?.is_system);

  useEffect(() => {
    if (!open) return;
    let active = true;
    Promise.all([
      getPermissions(),
      mode === 'edit' && initialData?.id != null
        ? getRolePermissions(initialData.id)
        : Promise.resolve(null),
    ]).then(([catalogue, assigned]) => {
      if (!catalogue.data.success || (assigned && !assigned.data.success)) {
        throw new Error(catalogue.data.message || assigned?.data.message || 'Unable to load permissions');
      }
      if (!active) return;
      const available = catalogue.data.data || [];
      setPermissions(available);
      setSelectedIds(assigned?.data.data.map(permission => permission.id) || []);
    }).catch((error: unknown) => {
      if (!active) return;
      const axiosError = error as AxiosError<{ message?: string }>;
      setLoadError(axiosError.response?.data?.message || (error instanceof Error ? error.message : 'Unable to load permissions'));
    }).finally(() => {
      if (active) setLoading(false);
    });

    return () => { active = false; };
  }, [open, mode, initialData]);

  const tree = useMemo(() => toPermissionTree(permissions), [permissions]);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const searchTerm = search.trim().toLocaleLowerCase();

  const matchingTree = useMemo(() => {
    if (!searchTerm) return tree;
    const filterNodes = (items: PermissionNode[]): PermissionNode[] => items.flatMap(node => {
      const children = filterNodes(node.children);
      const ownText = `${node.label} ${node.key} ${node.permission?.description || ''}`.toLocaleLowerCase();
      return ownText.includes(searchTerm) || children.length ? [{ ...node, children }] : [];
    });
    return filterNodes(tree);
  }, [tree, searchTerm]);

  const visiblePermissionIds = useMemo(() => {
    const collect = (items: PermissionNode[]): number[] => items.flatMap(node => [
      ...(node.permission ? [node.permission.id] : []),
      ...collect(node.children),
    ]);
    return collect(matchingTree);
  }, [matchingTree]);
  const visibleAllSelected = visiblePermissionIds.length > 0 && visiblePermissionIds.every(id => selectedSet.has(id));
  const expandableKeys = useMemo(() => {
    const collect = (items: PermissionNode[]): string[] => items.flatMap(node => [
      ...(node.children.length ? [node.key] : []),
      ...collect(node.children),
    ]);
    return collect(tree);
  }, [tree]);

  const togglePermission = (id: number) => setSelectedIds(ids =>
    ids.includes(id) ? ids.filter(value => value !== id) : [...ids, id]);

  const toggleBranch = (node: PermissionNode) => {
    const collect = (item: PermissionNode): number[] => [
      ...(item.permission ? [item.permission.id] : []),
      ...item.children.flatMap(collect),
    ];
    const branchIds = collect(node);
    const shouldSelect = branchIds.some(id => !selectedSet.has(id));
    setSelectedIds(ids => {
      const next = new Set(ids);
      branchIds.forEach(id => shouldSelect ? next.add(id) : next.delete(id));
      return [...next];
    });
  };

  const renderNode = (node: PermissionNode, depth = 0) => {
    const branchIds = (() => {
      const collect = (item: PermissionNode): number[] => [
        ...(item.permission ? [item.permission.id] : []),
        ...item.children.flatMap(collect),
      ];
      return collect(node);
    })();
    const checkedCount = branchIds.filter(id => selectedSet.has(id)).length;
    const checked = branchIds.length > 0 && checkedCount === branchIds.length;
    const indeterminate = checkedCount > 0 && !checked;
    const expanded = expandedKeys === null || expandedKeys.has(node.key);

    return (
      <div className="permission-tree-node" key={node.key}>
        <div className={`permission-tree-row ${depth === 0 ? 'permission-tree-root' : ''}`} style={{ paddingLeft: 12 + depth * 22 }}>
          {node.children.length > 0 && <button
            type="button"
            className="permission-expand-button"
            aria-expanded={expanded}
            aria-label={`${expanded ? 'Collapse' : 'Expand'} ${node.label}`}
            onClick={() => setExpandedKeys(current => {
              const next = new Set(current ?? expandableKeys);
              if (next.has(node.key)) next.delete(node.key);
              else next.add(node.key);
              return next;
            })}
          >{expanded ? '⌄' : '›'}</button>}
          {branchIds.length > 0 && (
            <input
              aria-label={`Select ${node.label} permissions`}
              type="checkbox"
              checked={checked}
              ref={element => { if (element) element.indeterminate = indeterminate; }}
              onChange={() => toggleBranch(node)}
            />
          )}
          {node.permission && node.children.length > 0 && <input
            aria-label={`Grant ${node.permission.name}`}
            title={`Grant ${node.permission.name}`}
            type="checkbox"
            checked={selectedSet.has(node.permission.id)}
            onChange={() => togglePermission(node.permission!.id)}
          />}
          <span className="permission-tree-label">{node.label}</span>
          {node.permission && <code>{node.permission.name}</code>}
          {node.children.length > 0 && <small>{checkedCount}/{branchIds.length}</small>}
        </div>
        {node.permission?.description && <p className="permission-description" style={{ marginLeft: 46 + depth * 22 }}>{node.permission.description}</p>}
        {node.children.length > 0 && expanded && <div className="permission-tree-children">{node.children.map(child => renderNode(child, depth + 1))}</div>}
      </div>
    );
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading || loadError || submitting) return;
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = 'Role name is required';
    if (!form.display_name.trim()) next.display_name = 'Display name is required';
    setErrors(next);
    setSubmitError('');
    if (Object.keys(next).length) { setTab('details'); return; }

    setSubmitting(true);
    try {
      await onSubmit({
        ...form,
        name: form.name.trim(),
        display_name: form.display_name.trim(),
        description: form.description.trim(),
        permissionIds: selectedIds,
      });
    } catch (error) {
      const axiosError = error as AxiosError<{ message?: string }>;
      setSubmitError(axiosError.response?.data?.message || 'Failed to save role. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle = { width: '100%', padding: 10, boxSizing: 'border-box' as const };
  return (
    <Modal open={open} onClose={onClose} title={mode === 'add' ? 'Create Role' : 'Edit Role'} size="large" className="master-dialog">
      <form className="master-form" onSubmit={submit}>
        <div className="master-tabs" role="tablist" aria-label="Role form sections">
          <Button type="button" variant={tab === 'details' ? 'primary' : 'ghost'} onClick={() => setTab('details')}>Details</Button>
          <Button type="button" variant={tab === 'permissions' ? 'primary' : 'ghost'} onClick={() => setTab('permissions')}>Permissions ({loading ? 'Loading…' : selectedIds.length})</Button>
        </div>

        {submitError && <p className="master-form-error" role="alert">{submitError}</p>}

        {tab === 'details' ? (
          <div className="master-form-grid">
            <label>Role Name<input value={form.name} maxLength={100} onChange={event => setForm({ ...form, name: event.target.value })} style={inputStyle} />{errors.name && <small className="field-error">{errors.name}</small>}</label>
            <label>Display Name<input value={form.display_name} maxLength={150} onChange={event => setForm({ ...form, display_name: event.target.value })} style={inputStyle} />{errors.display_name && <small className="field-error">{errors.display_name}</small>}</label>
            <label className="master-form-span">Description<textarea value={form.description} maxLength={255} onChange={event => setForm({ ...form, description: event.target.value })} rows={3} style={inputStyle} /></label>
            <label className="master-form-span master-inline-checkbox"><input type="checkbox" checked={form.is_system} disabled={locked} onChange={event => setForm({ ...form, is_system: event.target.checked })} /> System Role</label>
          </div>
        ) : (
          <section className="permission-panel" aria-label="Role permissions">
            {loading && <p className="master-form-muted">Loading permissions…</p>}
            {loadError && <p className="master-form-error" role="alert">{loadError}</p>}
            {!loading && !loadError && permissions.length === 0 && <p className="master-form-muted">No permissions are available.</p>}
            {!loading && !loadError && permissions.length > 0 && <>
              <div className="permission-toolbar">
                <label className="permission-search-label">
                  <span>Search permissions</span>
                  <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search by name, key, or description" />
                </label>
                <div className="permission-actions">
                  <span>{selectedIds.length} of {permissions.length} selected</span>
                  <Button type="button" variant="ghost" onClick={() => setExpandedKeys(new Set(expandableKeys))}>Expand All</Button>
                  <Button type="button" variant="ghost" onClick={() => setExpandedKeys(new Set())}>Collapse All</Button>
                  <Button type="button" variant="ghost" onClick={() => {
                    const next = new Set(selectedIds);
                    visiblePermissionIds.forEach(id => visibleAllSelected ? next.delete(id) : next.add(id));
                    setSelectedIds([...next]);
                  }}>{visibleAllSelected ? (searchTerm ? 'Deselect Results' : 'Deselect All') : (searchTerm ? 'Select Results' : 'Select All')}</Button>
                </div>
              </div>
              <div className="permission-tree" role="group" aria-label="Permission hierarchy">
                {matchingTree.length ? matchingTree.map(node => renderNode(node)) : <p className="master-form-muted">No permissions match “{search}”.</p>}
              </div>
            </>}
          </section>
        )}

        <div className="master-form-footer">
          <Button type="button" variant="ghost" onClick={onClose} disabled={submitting}>Cancel</Button>
          <Button variant="primary" type="submit" disabled={submitting || loading || Boolean(loadError)}>{submitting ? 'Saving…' : mode === 'add' ? 'Create Role' : 'Save Changes'}</Button>
        </div>
      </form>
    </Modal>
  );
};

export default RoleFormModal;
