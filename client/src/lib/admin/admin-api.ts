import type {
  AdminQuestionSetDetail,
  AdminQuestionSetSummary,
  AdminSaveQuestionSetResult,
  CloudinaryUploadSignature,
  QuestionSetRevisionDetail,
  QuestionSetRevisionSummary,
  UpdateQuestionSetInput,
} from "@shared/models/adminQuestionBank";
import type {
  CreatePracticeQuestionSetInput,
  PracticeQuestionSet,
} from "@shared/models/practice";
import type { AnalyzeImportRequest, ImportLayout } from "@shared/importOutline";
import { authenticatedRequest } from "@/lib/practice-api";

/** Parameters for sending one image straight to Cloudinary (the API secret stays on the server). */
export function analyzeImportLayout(input: AnalyzeImportRequest) {
  return authenticatedRequest<{ layout: ImportLayout }>("/api/admin/import/analyze", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function signQuestionImageUpload() {
  return authenticatedRequest<CloudinaryUploadSignature>("/api/admin/uploads/sign", {
    method: "POST",
  });
}

export function listAdminQuestionSets(filter: { categoryId?: string; subcategoryId?: string } = {}) {
  const query = new URLSearchParams();
  if (filter.categoryId) query.set("categoryId", filter.categoryId);
  if (filter.subcategoryId) query.set("subcategoryId", filter.subcategoryId);
  const suffix = query.size > 0 ? `?${query}` : "";
  return authenticatedRequest<{ questionSets: AdminQuestionSetSummary[] }>(
    `/api/admin/question-sets${suffix}`,
    { method: "GET" },
  );
}

export function getAdminQuestionSet(id: number) {
  return authenticatedRequest<AdminQuestionSetDetail>(`/api/admin/question-sets/${id}`, {
    method: "GET",
  });
}

export function createAdminQuestionSet(input: CreatePracticeQuestionSetInput) {
  return authenticatedRequest<{ questionSet: PracticeQuestionSet }>("/api/admin/question-sets", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function saveAdminQuestionSet(id: number, input: UpdateQuestionSetInput) {
  return authenticatedRequest<AdminSaveQuestionSetResult>(`/api/admin/question-sets/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export function setAdminQuestionSetPublished(id: number, isPublished: boolean) {
  return authenticatedRequest<AdminQuestionSetDetail>(`/api/admin/question-sets/${id}/publish`, {
    method: "PATCH",
    body: JSON.stringify({ isPublished }),
  });
}

export function deleteAdminQuestionSet(id: number) {
  return authenticatedRequest<{ deleted: boolean }>(`/api/admin/question-sets/${id}`, {
    method: "DELETE",
  });
}

export function listQuestionSetRevisions(id: number) {
  return authenticatedRequest<{ revisions: QuestionSetRevisionSummary[] }>(
    `/api/admin/question-sets/${id}/revisions`,
    { method: "GET" },
  );
}

export function getQuestionSetRevision(id: number, revisionId: number) {
  return authenticatedRequest<{ revision: QuestionSetRevisionDetail }>(
    `/api/admin/question-sets/${id}/revisions/${revisionId}`,
    { method: "GET" },
  );
}

export function restoreQuestionSetRevision(id: number, revisionId: number, expectedUpdatedAt: string) {
  return authenticatedRequest<AdminSaveQuestionSetResult>(
    `/api/admin/question-sets/${id}/revisions/${revisionId}/restore`,
    { method: "POST", body: JSON.stringify({ expectedUpdatedAt }) },
  );
}
