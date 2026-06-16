export type Priority = "low" | "medium" | "high" | "critical";

export type TaskDraft = {
  todo: string;
  description: string;
  assignee: string;
  priority: Priority;
  dueDate: string;
};

type TaskDraftTextField = Exclude<keyof TaskDraft, "priority">;

type TaskDraftAction =
  | { type: "field/set"; field: TaskDraftTextField; value: string }
  | { type: "priority/set"; value: Priority }
  | { type: "reset" };

export const initialTaskDraft: TaskDraft = {
  todo: "",
  description: "",
  assignee: "",
  priority: "medium",
  dueDate: "",
};

export const taskDraftReducer = (
  state: TaskDraft,
  action: TaskDraftAction
): TaskDraft => {
  switch (action.type) {
    case "field/set":
      return { ...state, [action.field]: action.value };

    case "priority/set":
      return { ...state, priority: action.value };

    case "reset":
      return initialTaskDraft;

    default:
      return state;
  }
};
