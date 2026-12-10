import React, { useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { Users, Database, History, Heart, Trash2, CheckCircle2 } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  PageHeader,
  SkeletonTable,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
  useToast,
} from '../components/ui';

interface UserRecord {
  _id: string;
  name: string;
  email: string;
  role: string;
  isVerified: boolean;
  createdAt: string;
}

interface WorkflowLog {
  _id: string;
  workflowType: string;
  status: string;
  error?: string;
  createdAt: string;
}

interface HealthSummary {
  status?: string;
  collections?: number;
  objects?: number;
}

const AdminPanel: React.FC = () => {
  const { success: toastSuccess, error: toastError } = useToast();

  const [activeSubTab, setActiveSubTab] = useState<'users' | 'health' | 'workflows'>('users');
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [workflows, setWorkflows] = useState<WorkflowLog[]>([]);
  const [health, setHealth] = useState<HealthSummary | null>(null);

  const [loading, setLoading] = useState(true);
  const [backingUp, setBackingUp] = useState(false);
  const [backupResult, setBackupResult] = useState<string>('');
  const [suspendTarget, setSuspendTarget] = useState<UserRecord | null>(null);
  const [suspending, setSuspending] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/users');
      if (res.data.success) setUsers(res.data.data || []);
    } catch {
      toastError('Failed to load users');
    } finally {
      setLoading(false);
    }
  }, [toastError]);

  const fetchWorkflows = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/workflows/logs');
      if (res.data.success) setWorkflows(res.data.data || []);
    } catch {
      toastError('Failed to load workflow logs');
    } finally {
      setLoading(false);
    }
  }, [toastError]);

  const fetchHealth = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/health');
      if (res.data.success) setHealth(res.data.database || null);
    } catch {
      toastError('Failed to load system health');
    } finally {
      setLoading(false);
    }
  }, [toastError]);

  useEffect(() => {
    if (activeSubTab === 'users') fetchUsers();
    if (activeSubTab === 'workflows') fetchWorkflows();
    if (activeSubTab === 'health') fetchHealth();
  }, [activeSubTab, fetchUsers, fetchWorkflows, fetchHealth]);

  const handleConfirmSuspend = async () => {
    if (!suspendTarget) return;
    setSuspending(true);
    try {
      const res = await api.delete(`/users/${suspendTarget._id}`);
      if (res.data.success) {
        toastSuccess('Member removed', `${suspendTarget.name} has been removed from the organization.`);
        setSuspendTarget(null);
        fetchUsers();
      }
    } catch {
      toastError('Action failed', 'Could not suspend this team member.');
    } finally {
      setSuspending(false);
    }
  };

  const handleBackup = async () => {
    setBackingUp(true);
    setBackupResult('');
    try {
      const res = await api.post('/admin/backup');
      if (res.data.success) {
        const msg = `Snapshot ready (${res.data.collectionsCount} collections · ${res.data.timestamp})`;
        setBackupResult(msg);
        toastSuccess('Database snapshot created', msg);
      }
    } catch {
      toastError('Backup failed', 'Could not create database snapshot.');
    } finally {
      setBackingUp(false);
    }
  };

  return (
    <div className="space-y-6 text-[#111827]">
      <PageHeader
        title="Admin Panel"
        description="Manage organization members, inspect database health, and audit workflow runs."
        badge={
          <Badge variant="purple" dot>
            {users.length} members
          </Badge>
        }
      />

      <Tabs
        value={activeSubTab}
        onValueChange={(v) => setActiveSubTab(v as 'users' | 'health' | 'workflows')}
        variant="segmented"
      >
        <TabsList>
          <TabsTrigger value="users" icon={<Users className="h-3.5 w-3.5" />}>
            Team Members
          </TabsTrigger>
          <TabsTrigger value="health" icon={<Heart className="h-3.5 w-3.5" />}>
            System Health
          </TabsTrigger>
          <TabsTrigger value="workflows" icon={<History className="h-3.5 w-3.5" />}>
            Workflow Logs
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {loading ? (
        <SkeletonTable rows={5} />
      ) : activeSubTab === 'users' ? (
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Member</TableHeaderCell>
                <TableHeaderCell>Email</TableHeaderCell>
                <TableHeaderCell>Role</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell align="right">Actions</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u._id}>
                  <TableCell className="font-semibold text-[#111827]">{u.name}</TableCell>
                  <TableCell className="text-[#64748B]">{u.email}</TableCell>
                  <TableCell>
                    <Badge variant={u.role === 'admin' ? 'purple' : 'muted'} size="sm">
                      {u.role}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="positive" size="sm" dot>
                      Active
                    </Badge>
                  </TableCell>
                  <TableCell align="right">
                    {u.role !== 'admin' ? (
                      <Button
                        variant="danger"
                        size="xs"
                        leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                        onClick={() => setSuspendTarget(u)}
                      >
                        Remove
                      </Button>
                    ) : (
                      <span className="text-xs text-[#64748B]">Protected</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      ) : activeSubTab === 'health' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Card padding="lg" className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-[#CCFBF1] text-[#0D9488] flex items-center justify-center">
                  <Database className="h-4.5 w-4.5" />
                </div>
                <h3 className="font-display text-base font-bold text-[#111827]">
                  MongoDB Atlas Status
                </h3>
              </div>
              <Badge variant="positive" dot>
                {health?.status || 'Connected'}
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[#F7F8FC] border border-[#E2E8F0]">
                <span className="text-[#64748B] block">Collections</span>
                <strong className="font-display text-xl text-[#111827] tabular-nums">
                  {health?.collections ?? '—'}
                </strong>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F7F8FC] border border-[#E2E8F0]">
                <span className="text-[#64748B] block">Documents</span>
                <strong className="font-display text-xl text-[#111827] tabular-nums">
                  {health?.objects ?? '—'}
                </strong>
              </div>
            </div>
          </Card>

          <Card padding="lg" className="space-y-4">
            <h3 className="font-display text-base font-bold text-[#111827]">
              Manual Backup Snapshot
            </h3>
            <p className="text-xs text-[#64748B] leading-relaxed">
              Generate an on-demand JSON verification snapshot across active organization collections.
            </p>
            <Button
              variant="primary"
              size="md"
              loading={backingUp}
              leftIcon={<Database className="h-4 w-4" />}
              onClick={handleBackup}
            >
              Create Snapshot
            </Button>
            {backupResult && (
              <div className="rounded-xl bg-[#CCFBF1]/45 border border-[#CCFBF1] px-3.5 py-2.5 text-xs font-semibold text-[#0F766E] flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{backupResult}</span>
              </div>
            )}
          </Card>
        </div>
      ) : (
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Workflow</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell>Notes</TableHeaderCell>
                <TableHeaderCell>Timestamp</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {workflows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-[#64748B] py-8">
                    No workflow execution logs recorded yet.
                  </TableCell>
                </TableRow>
              ) : (
                workflows.map((w) => (
                  <TableRow key={w._id}>
                    <TableCell className="font-semibold text-[#111827]">{w.workflowType}</TableCell>
                    <TableCell>
                      <Badge
                        variant={w.status === 'success' ? 'positive' : 'negative'}
                        size="sm"
                      >
                        {w.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-[#64748B] max-w-md truncate">
                      {w.error || 'Completed cleanly'}
                    </TableCell>
                    <TableCell className="text-xs text-[#64748B] whitespace-nowrap">
                      {new Date(w.createdAt).toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <ConfirmDialog
        open={Boolean(suspendTarget)}
        onClose={() => !suspending && setSuspendTarget(null)}
        onConfirm={handleConfirmSuspend}
        variant="danger"
        loading={suspending}
        title={`Remove ${suspendTarget?.name || 'member'}?`}
        description="This revokes workspace access for the selected user account."
        confirmLabel="Remove Member"
        cancelLabel="Cancel"
      />
    </div>
  );
};

export default AdminPanel;
