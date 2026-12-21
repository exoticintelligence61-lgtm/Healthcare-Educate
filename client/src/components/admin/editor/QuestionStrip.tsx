import { Copy, GripVertical, Lock, Plus, Trash2 } from "lucide-react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  horizontalListSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { PracticeMcqQuestion } from "@shared/models/practice";
import type { AnswerCounts } from "@shared/models/adminQuestionBank";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type QuestionStripProps = {
  questions: PracticeMcqQuestion[];
  activeIndex: number;
  answerCounts: AnswerCounts;
  onSelect: (index: number) => void;
  onMove: (from: number, to: number) => void;
  onAdd: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
};

function Chip({
  id,
  index,
  active,
  answered,
  onSelect,
}: {
  id: string;
  index: number;
  active: boolean;
  answered: number;
  onSelect: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("flex shrink-0 items-center rounded-md border text-sm font-medium", isDragging && "z-10 opacity-70 shadow-md",
        active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary/40")}
    >
      <button
        type="button"
        aria-label={`Drag to reorder question ${index + 1}`}
        title="Drag to reorder"
        className="cursor-grab touch-none px-1 py-2 opacity-60 hover:opacity-100"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        aria-label={`Question ${index + 1}`}
        aria-current={active}
        onClick={onSelect}
        className="flex items-center gap-1 py-2 pr-3"
      >
        {index + 1}
        {answered > 0 && <Lock className="h-3 w-3 opacity-70" aria-label={`${answered} student answers`} />}
      </button>
    </div>
  );
}

/** Row of question chips (drag to reorder) with add / duplicate / delete. */
export function QuestionStrip({ questions, activeIndex, answerCounts, onSelect, onMove, onAdd, onDuplicate, onDelete }: QuestionStripProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = questions.findIndex((q) => q.id === active.id);
    const to = questions.findIndex((q) => q.id === over.id);
    if (from >= 0 && to >= 0) onMove(from, to);
  };

  const active = questions[activeIndex];
  const activeAnswers = active ? (answerCounts[active.id] ?? 0) : 0;

  return (
    <div className="flex flex-wrap items-center gap-3" data-testid="question-strip">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={questions.map((q) => q.id)} strategy={horizontalListSortingStrategy}>
          <div className="flex max-w-full flex-wrap items-center gap-2">
            {questions.map((question, index) => (
              <Chip
                key={question.id}
                id={question.id}
                index={index}
                active={index === activeIndex}
                answered={answerCounts[question.id] ?? 0}
                onSelect={() => onSelect(index)}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
      <div className="flex items-center gap-1">
        <Button type="button" size="sm" variant="outline" onClick={onAdd}>
          <Plus className="mr-1 h-4 w-4" /> Question
        </Button>
        <Button type="button" size="sm" variant="ghost" title="Duplicate this question" aria-label="Duplicate question" onClick={onDuplicate}>
          <Copy className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="text-destructive hover:text-destructive"
          aria-label="Delete question"
          title={
            activeAnswers > 0
              ? `${activeAnswers} student${activeAnswers === 1 ? " has" : "s have"} answered this question, so it can't be deleted`
              : questions.length <= 1
                ? "A set needs at least one question"
                : "Delete this question"
          }
          disabled={activeAnswers > 0 || questions.length <= 1}
          onClick={onDelete}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
