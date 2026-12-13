import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { UpdateQuestionSetInput } from "@shared/models/adminQuestionBank";
import type { CreatePracticeQuestionSetInput } from "@shared/models/practice";
import {
  createAdminQuestionSet,
  deleteAdminQuestionSet,
  getAdminQuestionSet,
  getQuestionSetRevision,
  listQuestionSetRevisions,
  restoreQuestionSetRevision,
  listAdminQuestionSets,
  saveAdminQuestionSet,
  setAdminQuestionSetPublished,
} from "@/lib/admin/admin-api";

const ADMIN_SETS_KEY = ["/api/admin/question-sets"] as const;

/** After an admin change, anything students (or this admin) have cached for practice is stale. */
function invalidateStudentContent(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ["/api/practice/content"] });
  queryClient.invalidateQueries({ queryKey: ["/api/practice/session"] });
  queryClient.invalidateQueries({ queryKey: ["/api/practice/attempt"] });
  queryClient.invalidateQueries({ queryKey: ["/api/practice/progress"] });
  queryClient.invalidateQueries({ queryKey: ["/api/practice/stats"] });
}

export function useAdminQuestionSets(filter: { categoryId?: string; subcategoryId?: string }) {
  return useQuery({
    queryKey: [...ADMIN_SETS_KEY, "list", filter.categoryId ?? "", filter.subcategoryId ?? ""],
    queryFn: () => listAdminQuestionSets(filter),
    staleTime: 0,
  });
}

export function useAdminQuestionSet(id: number | undefined) {
  return useQuery({
    queryKey: [...ADMIN_SETS_KEY, "detail", id],
    queryFn: () => getAdminQuestionSet(id as number),
    enabled: id !== undefined,
    staleTime: 0,
    gcTime: 0,
  });
}

export function useCreateAdminQuestionSet() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePracticeQuestionSetInput) => createAdminQuestionSet(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ADMIN_SETS_KEY });
      invalidateStudentContent(queryClient);
    },
  });
}

export function useSaveAdminQuestionSet(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateQuestionSetInput) => saveAdminQuestionSet(id, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...ADMIN_SETS_KEY, "list"] });
      invalidateStudentContent(queryClient);
    },
  });
}

export function usePublishAdminQuestionSet() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isPublished }: { id: number; isPublished: boolean }) =>
      setAdminQuestionSetPublished(id, isPublished),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ADMIN_SETS_KEY });
      invalidateStudentContent(queryClient);
    },
  });
}

export function useDeleteAdminQuestionSet() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteAdminQuestionSet(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ADMIN_SETS_KEY });
      invalidateStudentContent(queryClient);
    },
  });
}

export function useQuestionSetRevisions(setId: number, enabled: boolean) {
  return useQuery({
    queryKey: [...ADMIN_SETS_KEY, "revisions", setId],
    queryFn: () => listQuestionSetRevisions(setId),
    enabled,
    staleTime: 0,
  });
}

export function useQuestionSetRevision(setId: number, revisionId: number | null) {
  return useQuery({
    queryKey: [...ADMIN_SETS_KEY, "revision", setId, revisionId],
    queryFn: () => getQuestionSetRevision(setId, revisionId as number),
    enabled: revisionId !== null,
  });
}

export function useRestoreQuestionSetRevision(setId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ revisionId, expectedUpdatedAt }: { revisionId: number; expectedUpdatedAt: string }) =>
      restoreQuestionSetRevision(setId, revisionId, expectedUpdatedAt),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ADMIN_SETS_KEY });
      invalidateStudentContent(queryClient);
    },
  });
}
