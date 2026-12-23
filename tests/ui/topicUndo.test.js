import { describe, it, expect } from 'vitest';
import { TopicUndo } from '../../src/ui/topicUndo.js';
import { removeTopic } from '../../src/core/topicOps.js';

const rust = { id: 'r', name: 'Rust', keywords: ['tokio'], enabled: true };
const chess = { id: 'c', name: 'Chess', keywords: ['endgame'], enabled: false };
const go = { id: 'g', name: 'Go', keywords: ['joseki'], enabled: true };
const base = () => ({ topics: [rust, chess, go] });

/** Remember then delete, as the view does. */
function deleted(undo, id, settings = base()) {
  undo.remember(settings, id);
  return removeTopic(settings, id);
}

describe('TopicUndo', () => {
  it('has nothing pending at first', () => {
    expect(new TopicUndo().pending(base())).toBeNull();
  });

  it('remembers the topic and its position', () => {
    const undo = new TopicUndo();
    const after = deleted(undo, 'c');
    expect(undo.pending(after)).toEqual({ topic: chess, index: 1 });
  });

  it('forgets on an unknown id', () => {
    const undo = new TopicUndo();
    const after = deleted(undo, 'c');
    undo.remember(after, 'nope');
    expect(undo.pending(after)).toBeNull();
  });

  it('remembers only the last deletion', () => {
    const undo = new TopicUndo();
    const once = deleted(undo, 'r');
    const twice = deleted(undo, 'g', once);
    expect(undo.pending(twice)).toEqual({ topic: go, index: 1 });
  });

  it('is not pending while the topic is still there', () => {
    const undo = new TopicUndo();
    undo.remember(base(), 'r');
    expect(undo.pending(base())).toBeNull();
  });

  it('is not pending when a topic with that id is back', () => {
    const undo = new TopicUndo();
    const after = deleted(undo, 'r');
    expect(undo.pending({ topics: [...after.topics, { ...rust, name: 'Renamed' }] })).toBeNull();
  });

  it('is not pending after the user re-adds a topic of the same name', () => {
    const undo = new TopicUndo();
    const after = deleted(undo, 'r');
    expect(undo.pending({ topics: [...after.topics, { ...rust, id: 'new', name: '  RUST ' }] })).toBeNull();
  });

  it('restores the topic with its keywords at its position', () => {
    const undo = new TopicUndo();
    const after = deleted(undo, 'c');
    expect(undo.restore(after)).toEqual(base());
  });

  it('can be tried again when the write of the restored settings failed', () => {
    const undo = new TopicUndo();
    const after = deleted(undo, 'c');
    undo.restore(after); // the result never reaches storage
    expect(undo.pending(after)).toEqual({ topic: chess, index: 1 });
    expect(undo.restore(after)).toEqual(base());
  });

  it('restores once only', () => {
    const undo = new TopicUndo();
    const restored = undo.restore(deleted(undo, 'c'));
    expect(undo.pending(restored)).toBeNull();
    expect(undo.restore(restored)).toBe(restored);
  });

  it('returns the settings unchanged when nothing is pending', () => {
    const settings = base();
    expect(new TopicUndo().restore(settings)).toBe(settings);
  });

  it('clear() forgets', () => {
    const undo = new TopicUndo();
    const after = deleted(undo, 'r');
    undo.clear();
    expect(undo.pending(after)).toBeNull();
  });
});
