import React, { useState, useEffect, useCallback } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Plus,
  RefreshCw,
  Settings2,
  Trash2,
} from 'lucide-react';
import api from '../services/api';
import { Badge, Button, Card, Modal, useToast } from './ui';

interface DetectedIssueItem {
  _id: string;
  title: string;
  description: string;
  category: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: 'open' | 'acknowledged' | 'investigating' | 'resolved';
  isUnverifiedAllegation?: boolean;
  sampleCount: number;
  ruleTriggered?: string;
  supportingUrls?: Array<{ title?: string; url?: string; source?: string }>;
  latestActivityAt: string;
}

interface ActionTaskItem {
  _id: string;
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  status: 'todo' | 'in_progress' | 'resolved';
  assignedToName?: string;
  notes?: string;
  sourceUrl?: string;
  createdAt: string;
}

interface AlertRulesConfig {
  negativeSpikePct: number;
  minSampleSize: number;
  ratingDropThreshold: number;
}

export const ActionCenterPanel: React.FC<{ brandId: string }> = ({ brandId }) => {
  const { success: toastSuccess, error: toastError } = useToast();
  const [issues, setIssues] = useState<DetectedIssueItem[]>([]);
  const [tasks, setTasks] = useState<ActionTaskItem[]>([]);
  const [rules, setRules] = useState<AlertRulesConfig>({
    negativeSpikePct: 40,
    minSampleSize: 3,
    ratingDropThreshold: 3.5,
  });
  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);

  const [showTaskModal, setShowTaskModal] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskPriority, setTaskPriority] = useState<'low' | 'medium' | 'high' | 'critical'>('medium');
  const [creatingTask, setCreatingTask] = useState(false);

  const [showRulesModal, setShowRulesModal] = useState(false);
  const [savingRules, setSavingRules] = useState(false);

  const loadActionCenter = useCallback(async () => {
    if (!brandId) return;
    setLoading(true);
    try {
      const res = await api.get(`/actions/brand/${brandId}`);
      if (res.data?.success) {
        setIssues(res.data.issues || []);
        setTasks(res.data.tasks || []);
        if (res.data.brand?.alertRules) {
          setRules(res.data.brand.alertRules);
        }
      }
    } catch {
      // Non-blocking secondary panel
    } finally {
      setLoading(false);
    }
  }, [brandId]);

  useEffect(() => {
    loadActionCenter();
  }, [loadActionCenter]);

  const handleEvaluateIssues = async () => {
    if (!brandId) return;
    setEvaluating(true);
    try {
      const res = await api.post(`/actions/brand/${brandId}/evaluate`);
      toastSuccess(res.data?.message || 'Issue rules evaluated.');
      window.dispatchEvent(new CustomEvent('refetch-notifications'));
      loadActionCenter();
    } catch (err: unknown) {
      const apiMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toastError(apiMsg || 'Evaluation failed.');
    } finally {
      setEvaluating(false);
    }
  };

  const handleIssueStatus = async (issueId: string, status: DetectedIssueItem['status']) => {
    try {
      await api.put(`/actions/issues/${issueId}`, { status });
      toastSuccess(`Issue marked as ${status}.`);
      loadActionCenter();
    } catch {
      toastError('Failed to update issue status.');
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!brandId || taskTitle.trim().length < 3) return;
    setCreatingTask(true);
    try {
      await api.post(`/actions/brand/${brandId}/tasks`, {
        title: taskTitle.trim(),
        description: taskDesc.trim(),
        priority: taskPriority,
      });
      toastSuccess('Action task saved.');
      setShowTaskModal(false);
      setTaskTitle('');
      setTaskDesc('');
      loadActionCenter();
    } catch {
      toastError('Could not create action task.');
    } finally {
      setCreatingTask(false);
    }
  };

  const handleTaskStatus = async (taskId: string, status: ActionTaskItem['status']) => {
    try {
      await api.put(`/actions/tasks/${taskId}`, { status });
      loadActionCenter();
    } catch {
      toastError('Could not update task.');
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      await api.delete(`/actions/tasks/${taskId}`);
      loadActionCenter();
    } catch {
      toastError('Could not remove task.');
    }
  };

  const handleSaveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRules(true);
    try {
      await api.put(`/actions/brand/${brandId}/rules`, rules);
      toastSuccess('Alert threshold rules saved.');
      setShowRulesModal(false);
    } catch {
      toastError('Failed to save rules.');
    } finally {
      setSavingRules(false);
    }
  };

  return (
    <Card padding="lg" className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-[#EDE9FE] text-[#635BFF] flex items-center justify-center">
            <ClipboardCheck className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="font-display text-sm font-bold text-[#111827]">
              Persistent Issue Triage &amp; Action Workflow
            </h3>
            <p className="text-[11px] text-[#64748B]">
              Database-backed issue investigation lifecycle, alert rules, and team tasks
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="xs"
            leftIcon={<Settings2 className="h-3.5 w-3.5" />}
            onClick={() => setShowRulesModal(true)}
          >
            Alert Rules
          </Button>
          <Button
            variant="secondary"
            size="xs"
            loading={evaluating}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={handleEvaluateIssues}
          >
            Evaluate Evidence
          </Button>
          <Button
            variant="primary"
            size="xs"
            leftIcon={<Plus className="h-3.5 w-3.5" />}
            onClick={() => setShowTaskModal(true)}
          >
            New Task
          </Button>
        </div>
      </div>

      {loading ? (
        <p className="text-xs text-[#64748B]">Loading persistent issues &amp; tasks...</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Detected Issues */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#111827]">Detected Issues ({issues.length})</span>
              <span className="text-[11px] text-[#64748B]">Min sample: {rules.minSampleSize}</span>
            </div>
            {issues.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#64748B]">
                No threshold breaches persisted right now. Click Evaluate Evidence after syncing new news or reviews.
              </div>
            ) : (
              issues.map((issue) => (
                <div
                  key={issue._id}
                  className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge
                          variant={
                            issue.severity === 'critical' || issue.severity === 'high'
                              ? 'negative'
                              : 'warning'
                          }
                          size="sm"
                        >
                          {issue.severity}
                        </Badge>
                        <Badge variant="muted" size="sm">
                          {issue.status}
                        </Badge>
                        {issue.isUnverifiedAllegation && (
                          <Badge variant="warning" size="sm">
                            Single-Source · Unverified
                          </Badge>
                        )}
                      </div>
                      <h4 className="text-xs font-bold text-[#111827] mt-1.5">{issue.title}</h4>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#64748B] leading-relaxed">{issue.description}</p>
                  {issue.supportingUrls && issue.supportingUrls.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-0.5">
                      {issue.supportingUrls
                        .filter((u) => u.url)
                        .slice(0, 2)
                        .map((u, i) => (
                          <a
                            key={i}
                            href={u.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#635BFF] hover:underline"
                          >
                            {u.source || 'Source'} <ExternalLink className="h-3 w-3" />
                          </a>
                        ))}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {(['open', 'acknowledged', 'investigating', 'resolved'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleIssueStatus(issue._id, st)}
                        className={`px-2 py-0.5 text-[10px] font-semibold rounded-md border transition-colors ${
                          issue.status === st
                            ? 'bg-[#635BFF] text-white border-[#635BFF]'
                            : 'bg-white text-[#64748B] border-[#E2E8F0] hover:border-[#635BFF]'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Action Tasks */}
          <div className="space-y-2.5">
            <span className="text-xs font-bold text-[#111827] block">Action Tasks ({tasks.length})</span>
            {tasks.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#64748B]">
                No follow-up tasks queued. Create a task to track team response ownership and resolution notes.
              </div>
            ) : (
              tasks.map((task) => (
                <div
                  key={task._id}
                  className="p-3.5 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <Badge
                          variant={
                            task.priority === 'critical' || task.priority === 'high'
                              ? 'negative'
                              : task.priority === 'medium'
                              ? 'warning'
                              : 'muted'
                          }
                          size="sm"
                        >
                          {task.priority}
                        </Badge>
                        <Badge
                          variant={
                            task.status === 'resolved'
                              ? 'positive'
                              : task.status === 'in_progress'
                              ? 'indigo'
                              : 'muted'
                          }
                          size="sm"
                        >
                          {task.status.replace('_', ' ')}
                        </Badge>
                      </div>
                      <h4 className="text-xs font-bold text-[#111827] mt-1">{task.title}</h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteTask(task._id)}
                      className="p-1 text-[#94A3B8] hover:text-[#E11D48]"
                      title="Delete task"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {task.description && <p className="text-[11px] text-[#64748B]">{task.description}</p>}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex gap-1.5">
                      {(['todo', 'in_progress', 'resolved'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleTaskStatus(task._id, st)}
                          className={`px-2 py-0.5 text-[10px] font-semibold rounded-md border ${
                            task.status === st
                              ? 'bg-[#10B981] text-white border-[#10B981]'
                              : 'bg-[#F8FAFC] text-[#64748B] border-[#E2E8F0] hover:border-[#10B981]'
                          }`}
                        >
                          {st === 'todo' ? 'To Do' : st === 'in_progress' ? 'In Progress' : 'Resolved'}
                        </button>
                      ))}
                    </div>
                    {task.assignedToName && (
                      <span className="text-[10px] text-[#94A3B8]">Owner: {task.assignedToName}</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* New Task Modal */}
      <Modal open={showTaskModal} onClose={() => setShowTaskModal(false)} title="Create Action Task" size="md">
        <form onSubmit={handleCreateTask} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Task Title *</label>
            <input
              type="text"
              required
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="e.g. Audit Mumbai packaging complaint escalation"
              className="w-full px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Priority</label>
            <select
              value={taskPriority}
              onChange={(e) => setTaskPriority(e.target.value as ActionTaskItem['priority'])}
              className="w-full px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg bg-white"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Notes / Plan</label>
            <textarea
              rows={3}
              value={taskDesc}
              onChange={(e) => setTaskDesc(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setShowTaskModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={creatingTask} leftIcon={<CheckCircle2 className="h-4 w-4" />}>
              Save Task
            </Button>
          </div>
        </form>
      </Modal>

      {/* Alert Rules Modal */}
      <Modal open={showRulesModal} onClose={() => setShowRulesModal(false)} title="Configure Alert Rules" size="sm">
        <form onSubmit={handleSaveRules} className="space-y-4">
          <div className="p-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[11px] text-[#92400E] flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>Alert rules require minimum corroborating evidence so single stray posts do not trigger false alarms.</span>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">
              Negative Sentiment Spike Threshold (%)
            </label>
            <input
              type="number"
              min={10}
              max={100}
              value={rules.negativeSpikePct}
              onChange={(e) => setRules({ ...rules, negativeSpikePct: Number(e.target.value) })}
              className="w-full px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">
              Minimum Corroborating Sample Size
            </label>
            <input
              type="number"
              min={2}
              max={50}
              value={rules.minSampleSize}
              onChange={(e) => setRules({ ...rules, minSampleSize: Number(e.target.value) })}
              className="w-full px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setShowRulesModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={savingRules}>
              Save Rules
            </Button>
          </div>
        </form>
      </Modal>
    </Card>
  );
};

export default ActionCenterPanel;
