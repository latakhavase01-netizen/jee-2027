import { useCallback, useEffect, useState } from 'react';
import { getStudyDayIST } from './istTime';
import { idbGetJson, idbSetJson } from './persistentStore';
import { StudentId } from '../types';
import {
  CustomTestSnapshot,
  DailyChallengeRecord,
  MistakeNotebookCategory,
  MistakeNotebookItem,
  PracticeAttemptRecord,
  QuestionBookmarkItem,
  QuestionReportItem,
  RevisionScheduleItem,
  SpacedRevisionRating,
  StudentPracticeStore,
  UnifiedQuestion,
} from '../types/practiceEngine';
import { addDaysToIST, computeNextRevisionInterval } from './practiceQuestionBank';

const STORE_EVENT = 'jee2027_practice_store_updated';

function storageKey(studentId: StudentId): string {
  return `jee2027_practice_store_v1_${studentId}`;
}

export function createEmptyPracticeStore(studentId: StudentId): StudentPracticeStore {
  return {
    version: 1,
    studentId,
    dailyQuestionGoal: 30,
    manualQuestions: [],
    onlineFreeQuestions: [],
    libraryExtractedQuestions: [],
    snapshots: [],
    attempts: [],
    mistakes: [],
    bookmarks: [],
    personalNotes: {},
    reports: [],
    revisions: [],
    dailyChallenges: [],
    updatedAt: new Date().toISOString(),
  };
}

export function loadPracticeStoreSync(studentId: StudentId): StudentPracticeStore {
  try {
    const raw = localStorage.getItem(storageKey(studentId));
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StudentPracticeStore>;
      return {
        ...createEmptyPracticeStore(studentId),
        ...parsed,
        studentId,
      };
    }
  } catch {
    // Fallback to empty
  }
  return createEmptyPracticeStore(studentId);
}

export async function savePracticeStoreDurable(store: StudentPracticeStore): Promise<void> {
  const updated: StudentPracticeStore = {
    ...store,
    updatedAt: new Date().toISOString(),
  };
  const key = storageKey(store.studentId);
  try {
    localStorage.setItem(key, JSON.stringify(updated));
  } catch {
    // IndexedDB below handles large stores with diagrams
  }
  await idbSetJson(key, updated);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(STORE_EVENT, { detail: { studentId: store.studentId } }));
  }
}

/**
 * Cross-section bridge: Called automatically when ANY Mock Test (Rankers 1-14 or Year-wise Paper)
 * or Practice Test is submitted. Adds incorrect & skipped questions to the student's Mistake Notebook.
 */
export async function recordMistakesIntoPracticeStore(params: {
  studentId: StudentId;
  sourceContext: 'mock_test' | 'practice';
  sourceTestName: string;
  items: Array<{
    question: UnifiedQuestion;
    reason: 'incorrect' | 'skipped' | 'bookmarked' | 'reported';
  }>;
}): Promise<number> {
  if (params.items.length === 0) return 0;
  const key = storageKey(params.studentId);
  const idbData = await idbGetJson<StudentPracticeStore>(key);
  const current = idbData ? { ...createEmptyPracticeStore(params.studentId), ...idbData } : loadPracticeStoreSync(params.studentId);

  const now = new Date().toISOString();
  const byQId = new Map<string, MistakeNotebookItem>(current.mistakes.map((m) => [m.questionId, m]));
  let addedOrUpdated = 0;

  for (const entry of params.items) {
    const existing = byQId.get(entry.question.id);
    if (existing) {
      byQId.set(entry.question.id, {
        ...existing,
        question: entry.question,
        reason: entry.reason === 'incorrect' ? 'incorrect' : existing.reason,
        sourceContext: params.sourceContext,
        sourceTestName: params.sourceTestName,
        wrongCount: existing.wrongCount + (entry.reason === 'incorrect' ? 1 : 0),
        skipCount: existing.skipCount + (entry.reason === 'skipped' ? 1 : 0),
        resolved: false,
        lastSeenAt: now,
      });
    } else {
      byQId.set(entry.question.id, {
        id: `mst_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        questionId: entry.question.id,
        question: entry.question,
        reason: entry.reason,
        sourceContext: params.sourceContext,
        sourceTestName: params.sourceTestName,
        mistakeCategory:
          entry.reason === 'skipped' ? 'Time Management Mistakes' : 'Conceptual Mistakes',
        personalNote: '',
        wrongCount: entry.reason === 'incorrect' ? 1 : 0,
        skipCount: entry.reason === 'skipped' ? 1 : 0,
        resolved: false,
        lastSeenAt: now,
        createdAt: now,
      });
    }
    addedOrUpdated++;
  }

  const nextMistakes = Array.from(byQId.values()).sort((a, b) =>
    b.lastSeenAt.localeCompare(a.lastSeenAt)
  );
  await savePracticeStoreDurable({ ...current, mistakes: nextMistakes });
  return addedOrUpdated;
}

export function usePracticeStore(studentId: StudentId) {
  const [store, setStore] = useState<StudentPracticeStore>(() => loadPracticeStoreSync(studentId));
  const [hydrated, setHydrated] = useState(false);

  const reloadFromDurable = useCallback(async () => {
    const idbData = await idbGetJson<StudentPracticeStore>(storageKey(studentId));
    if (idbData) {
      setStore({ ...createEmptyPracticeStore(studentId), ...idbData, studentId });
    } else {
      setStore(loadPracticeStoreSync(studentId));
    }
    setHydrated(true);
  }, [studentId]);

  useEffect(() => {
    void reloadFromDurable();
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<{ studentId: StudentId }>).detail;
      if (!detail || detail.studentId === studentId) {
        void reloadFromDurable();
      }
    };
    window.addEventListener(STORE_EVENT, handler);
    return () => window.removeEventListener(STORE_EVENT, handler);
  }, [studentId, reloadFromDurable]);

  const mutate = useCallback(
    (updater: (prev: StudentPracticeStore) => StudentPracticeStore) => {
      setStore((prev) => {
        const next = updater(prev);
        void savePracticeStoreDurable(next);
        return next;
      });
    },
    []
  );

  const addManualQuestion = useCallback(
    (q: UnifiedQuestion) => {
      mutate((prev) => ({
        ...prev,
        manualQuestions: [q, ...prev.manualQuestions.filter((x) => x.id !== q.id)],
      }));
    },
    [mutate]
  );

  const deleteManualQuestion = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        manualQuestions: prev.manualQuestions.filter((x) => x.id !== id),
      }));
    },
    [mutate]
  );

  const addOnlineFreeQuestion = useCallback(
    (q: UnifiedQuestion) => {
      mutate((prev) => ({
        ...prev,
        onlineFreeQuestions: [q, ...prev.onlineFreeQuestions.filter((x) => x.id !== q.id)],
      }));
    },
    [mutate]
  );

  const deleteOnlineFreeQuestion = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        onlineFreeQuestions: prev.onlineFreeQuestions.filter((x) => x.id !== id),
      }));
    },
    [mutate]
  );

  const addLibraryExtractedQuestions = useCallback(
    (qs: UnifiedQuestion[]) => {
      mutate((prev) => {
        const existingHashes = new Set(prev.libraryExtractedQuestions.map((x) => x.dedupeHash));
        const fresh = qs.filter((q) => !existingHashes.has(q.dedupeHash));
        return {
          ...prev,
          libraryExtractedQuestions: [...fresh, ...prev.libraryExtractedQuestions],
        };
      });
    },
    [mutate]
  );

  const updateLibraryExtractedQuestion = useCallback(
    (id: string, patch: Partial<UnifiedQuestion>) => {
      mutate((prev) => ({
        ...prev,
        libraryExtractedQuestions: prev.libraryExtractedQuestions.map((q) =>
          q.id === id ? { ...q, ...patch } : q
        ),
      }));
    },
    [mutate]
  );

  const deleteLibraryExtractedQuestion = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        libraryExtractedQuestions: prev.libraryExtractedQuestions.filter((x) => x.id !== id),
      }));
    },
    [mutate]
  );

  const saveSnapshot = useCallback(
    (snap: CustomTestSnapshot) => {
      mutate((prev) => ({
        ...prev,
        snapshots: [snap, ...prev.snapshots.filter((s) => s.id !== snap.id)].slice(0, 120),
      }));
    },
    [mutate]
  );

  const toggleSnapshotOffline = useCallback(
    (snapshotId: string) => {
      mutate((prev) => ({
        ...prev,
        snapshots: prev.snapshots.map((s) =>
          s.id === snapshotId ? { ...s, offlineSaved: !s.offlineSaved } : s
        ),
      }));
    },
    [mutate]
  );

  const upsertAttempt = useCallback(
    (attempt: PracticeAttemptRecord) => {
      mutate((prev) => ({
        ...prev,
        attempts: [attempt, ...prev.attempts.filter((a) => a.id !== attempt.id)].slice(0, 200),
      }));
    },
    [mutate]
  );

  const deleteAttempt = useCallback(
    (attemptId: string) => {
      mutate((prev) => ({
        ...prev,
        attempts: prev.attempts.filter((a) => a.id !== attemptId),
      }));
    },
    [mutate]
  );

  const addOrUpdateMistakes = useCallback(
    (
      sourceContext: 'mock_test' | 'practice',
      sourceTestName: string,
      items: Array<{ question: UnifiedQuestion; reason: MistakeNotebookItem['reason'] }>
    ) => {
      if (items.length === 0) return;
      const now = new Date().toISOString();
      mutate((prev) => {
        const byQId = new Map<string, MistakeNotebookItem>(
          prev.mistakes.map((m) => [m.questionId, m])
        );
        for (const entry of items) {
          const existing = byQId.get(entry.question.id);
          if (existing) {
            byQId.set(entry.question.id, {
              ...existing,
              question: entry.question,
              reason: entry.reason === 'incorrect' ? 'incorrect' : existing.reason,
              sourceContext,
              sourceTestName,
              wrongCount: existing.wrongCount + (entry.reason === 'incorrect' ? 1 : 0),
              skipCount: existing.skipCount + (entry.reason === 'skipped' ? 1 : 0),
              resolved: false,
              lastSeenAt: now,
            });
          } else {
            byQId.set(entry.question.id, {
              id: `mst_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
              questionId: entry.question.id,
              question: entry.question,
              reason: entry.reason,
              sourceContext,
              sourceTestName,
              mistakeCategory:
                entry.reason === 'skipped' ? 'Time Management Mistakes' : 'Conceptual Mistakes',
              personalNote: '',
              wrongCount: entry.reason === 'incorrect' ? 1 : 0,
              skipCount: entry.reason === 'skipped' ? 1 : 0,
              resolved: false,
              lastSeenAt: now,
              createdAt: now,
            });
          }
        }
        return {
          ...prev,
          mistakes: Array.from(byQId.values()).sort((a, b) =>
            b.lastSeenAt.localeCompare(a.lastSeenAt)
          ),
        };
      });
    },
    [mutate]
  );

  const updateMistakeItem = useCallback(
    (
      id: string,
      patch: Partial<Pick<MistakeNotebookItem, 'mistakeCategory' | 'personalNote' | 'resolved'>>
    ) => {
      mutate((prev) => ({
        ...prev,
        mistakes: prev.mistakes.map((m) => (m.id === id ? { ...m, ...patch } : m)),
      }));
    },
    [mutate]
  );

  const deleteMistakeItem = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        mistakes: prev.mistakes.filter((m) => m.id !== id),
      }));
    },
    [mutate]
  );

  const toggleBookmark = useCallback(
    (question: UnifiedQuestion, autoAddMistake = true) => {
      const now = new Date().toISOString();
      mutate((prev) => {
        const exists = prev.bookmarks.some((b) => b.questionId === question.id);
        const nextBookmarks: QuestionBookmarkItem[] = exists
          ? prev.bookmarks.filter((b) => b.questionId !== question.id)
          : [{ questionId: question.id, question, note: prev.personalNotes[question.id] || '', createdAt: now }, ...prev.bookmarks];

        let nextMistakes = prev.mistakes;
        if (!exists && autoAddMistake && !prev.mistakes.some((m) => m.questionId === question.id)) {
          nextMistakes = [
            {
              id: `mst_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
              questionId: question.id,
              question,
              reason: 'bookmarked',
              sourceContext: 'practice',
              sourceTestName: question.sourceLabel,
              mistakeCategory: 'Conceptual Mistakes',
              personalNote: prev.personalNotes[question.id] || '',
              wrongCount: 0,
              skipCount: 0,
              resolved: false,
              lastSeenAt: now,
              createdAt: now,
            },
            ...prev.mistakes,
          ];
        }
        return { ...prev, bookmarks: nextBookmarks, mistakes: nextMistakes };
      });
    },
    [mutate]
  );

  const setPersonalNote = useCallback(
    (questionId: string, note: string) => {
      mutate((prev) => ({
        ...prev,
        personalNotes: { ...prev.personalNotes, [questionId]: note },
        bookmarks: prev.bookmarks.map((b) =>
          b.questionId === questionId ? { ...b, note } : b
        ),
        mistakes: prev.mistakes.map((m) =>
          m.questionId === questionId ? { ...m, personalNote: note } : m
        ),
      }));
    },
    [mutate]
  );

  const reportQuestion = useCallback(
    (question: UnifiedQuestion, reason: string) => {
      const now = new Date().toISOString();
      const item: QuestionReportItem = {
        id: `rep_${Date.now().toString(36)}`,
        questionId: question.id,
        questionPreview: question.questionText.slice(0, 120),
        sourceLabel: question.sourceLabel,
        reason,
        createdAt: now,
      };
      mutate((prev) => {
        const hasMistake = prev.mistakes.some((m) => m.questionId === question.id);
        return {
          ...prev,
          reports: [item, ...prev.reports],
          mistakes: hasMistake
            ? prev.mistakes
            : [
                {
                  id: `mst_${Date.now().toString(36)}_r`,
                  questionId: question.id,
                  question,
                  reason: 'reported',
                  sourceContext: 'practice',
                  sourceTestName: question.sourceLabel,
                  mistakeCategory: 'Conceptual Mistakes',
                  personalNote: `Reported: ${reason}`,
                  wrongCount: 0,
                  skipCount: 0,
                  resolved: false,
                  lastSeenAt: now,
                  createdAt: now,
                },
                ...prev.mistakes,
              ],
        };
      });
    },
    [mutate]
  );

  const scheduleRevision = useCallback(
    (question: UnifiedQuestion, rating: SpacedRevisionRating, wasCorrect: boolean) => {
      const todayIST = getStudyDayIST();
      const now = new Date().toISOString();
      mutate((prev) => {
        const existing = prev.revisions.find((r) => r.questionId === question.id);
        const intervalDays = computeNextRevisionInterval(rating, existing?.intervalDays, wasCorrect);
        const dueDateIST = addDaysToIST(todayIST, intervalDays);
        const nextItem: RevisionScheduleItem = {
          questionId: question.id,
          question,
          rating,
          intervalDays,
          dueDateIST,
          reviewCount: (existing?.reviewCount || 0) + 1,
          correctStreak: wasCorrect ? (existing?.correctStreak || 0) + 1 : 0,
          lastReviewedAt: now,
        };
        return {
          ...prev,
          revisions: [nextItem, ...prev.revisions.filter((r) => r.questionId !== question.id)],
        };
      });
    },
    [mutate]
  );

  const upsertDailyChallenge = useCallback(
    (record: DailyChallengeRecord) => {
      mutate((prev) => ({
        ...prev,
        dailyChallenges: [
          record,
          ...prev.dailyChallenges.filter((d) => d.studyDayIST !== record.studyDayIST),
        ].sort((a, b) => b.studyDayIST.localeCompare(a.studyDayIST)),
      }));
    },
    [mutate]
  );

  const setDailyQuestionGoal = useCallback(
    (goal: number) => {
      mutate((prev) => ({
        ...prev,
        dailyQuestionGoal: Math.max(5, Math.min(300, Math.round(goal))),
      }));
    },
    [mutate]
  );

  return {
    store,
    hydrated,
    reloadFromDurable,
    addManualQuestion,
    deleteManualQuestion,
    addOnlineFreeQuestion,
    deleteOnlineFreeQuestion,
    addLibraryExtractedQuestions,
    updateLibraryExtractedQuestion,
    deleteLibraryExtractedQuestion,
    saveSnapshot,
    toggleSnapshotOffline,
    upsertAttempt,
    deleteAttempt,
    addOrUpdateMistakes,
    updateMistakeItem,
    deleteMistakeItem,
    toggleBookmark,
    setPersonalNote,
    reportQuestion,
    scheduleRevision,
    upsertDailyChallenge,
    setDailyQuestionGoal,
  };
}
