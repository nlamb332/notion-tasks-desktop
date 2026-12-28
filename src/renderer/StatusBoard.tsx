import { useState } from 'react';
import type { AppState, Task } from '../shared/types';
import { boardStatuses, sourceViews, formatTaskDue } from './utils';

interface Props {
  state: AppState;
  tasks: Task[];
  viewId: string;
  onSelect(task: Task): void;
  onUpdate(task: Task): void;
  onNotice(message: string): void;
}

export function StatusBoard({ state, tasks, viewId, onSelect, onUpdate, onNotice }: Props) {
  const [drag, setDrag] = useState<Task | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const selected = sourceViews(state.sources).find(view => view.id === viewId);
  const sources = selected ? [selected.source] : state.sources;
  const choices = new Map(sources.map(s => [s.id, boardStatuses(s)]));
  const columns = new Set([...sources.flatMap(boardStatuses), ...tasks.map(t => t.status)]);
  const enabled = (task: Task) => !pending && state.sync.onlineSources.includes(task.sourceId);
  function canMove(task: Task, status: string) {
    return enabled(task) && task.status !== status && choices.get(task.sourceId)?.includes(status);
  }

  async function move(task: Task, status: string) {
    setDrag(null);
    if (!canMove(task, status)) return;
    setPending(task.id);
    try {
      const result = await window.desktop.updateTask(task.id, { status }, task);
      onUpdate(result.task);
      if (result.conflict) onNotice('This task changed remotely. Review the latest status before moving it again.');
    } catch (error) {
      onNotice(error instanceof Error ? error.message : 'Unable to change status.');
    } finally {
      setPending(null);
    }
  }

  if (!columns.size) return <p className="muted">Connect a task source to see its statuses.</p>;
  return <div className="status-board" aria-label="Tasks by status">
    {[...columns].map(status => {
      const cards = tasks.filter(task => task.status === status);
      const target = drag && canMove(drag, status);
      return <section key={status} className={target ? 'lane droppable' : 'lane'}
        onDragOver={event => { if (target) event.preventDefault(); }}
        onDrop={event => { event.preventDefault(); if (target && drag) void move(drag, status); }}>
        <h3>{status || 'No status'} <span>{cards.length}</span></h3>
        {!cards.length && <small>{target ? 'Drop here' : 'No tasks'}</small>}
        {cards.map(task => {
          const options = choices.get(task.sourceId) ?? [];
          const source = sources.find(s => s.id === task.sourceId);
          return <article key={task.id} draggable={enabled(task) && !!options.length}
            onDragStart={event => {
              event.dataTransfer.setData('text/plain', task.id);
              event.dataTransfer.effectAllowed = 'move';
              setDrag(task);
            }} onDragEnd={() => setDrag(null)}>
            <button onClick={() => onSelect(task)}>{task.name || 'Untitled task'}</button>
            <small>{[source?.name, task.section, formatTaskDue(task).label].filter(Boolean).join(' · ')}</small>
            <select aria-label={'Move ' + task.name} value={task.status}
              disabled={!enabled(task) || !options.length} onChange={event => void move(task, event.target.value)}>
              {!options.includes(task.status) && <option value={task.status} disabled>{task.status || 'No status'}</option>}
              {options.map(name => <option key={name}>{name}</option>)}
            </select>
            {pending === task.id && <small role="status">Saving…</small>}
          </article>;
        })}
      </section>;
    })}
  </div>;
}
