import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from "react";
import "./App.css";
import InputField from "./components/InputField";
import AuthPage from "./features/auth/pages/AuthPage";
import { useAuth } from "./features/auth/hooks/useAuth";
import {
  initialTaskDraft,
  taskDraftReducer,
  type Priority,
} from "./features/tasks/reducers/taskDraftReducer";
import {
  createTask as createApiTask,
  deleteTask as deleteApiTask,
  getHistory,
  getTasks,
  updateTask as updateApiTask,
  type ApiHistoryItem,
  type ApiTask,
} from "./services/dataService";
import { connectSocket, disconnectSocket } from "./services/socket";

type SortBy = "newest" | "oldest" | "az" | "priority" | "dueDate";
type TaskStatus =
  | "assigned"
  | "processRequested"
  | "inProcess"
  | "completionRequested"
  | "completed";
type Theme = "light" | "dark";
type DueState = "overdue" | "soon" | "safe" | "completed";
type StatusFilter = "all" | TaskStatus;
type PriorityFilter = "all" | Priority;
type TaskId = number | string;

type Task = {
  id: TaskId;
  text: string;
  description: string;
  assignee: string;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  lastUpdatedAt: string;
  dueDate: string;
  priority: Priority;
  status: TaskStatus;
};

type TasksByUser = Record<string, Task[]>;

type Toast = {
  id: number;
  message: string;
  type: "success" | "error" | "info";
};

type EditingTask = {
  id: TaskId;
  text: string;
  description: string;
  assignee: string;
  priority: Priority;
  dueDate: string;
};

const STORAGE_KEY = "task-app-tasks";
const USER_TASKS_KEY = "task-app-tasks-by-user";
const THEME_KEY = "task-app-theme";
const ADMIN_USERNAME = "admin";

const priorityRank: Record<Priority, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

const priorities: Priority[] = ["low", "medium", "high", "critical"];
const taskStatuses: TaskStatus[] = [
  "assigned",
  "processRequested",
  "inProcess",
  "completionRequested",
  "completed",
];

const statusLabels: Record<TaskStatus, string> = {
  assigned: "Assigned",
  processRequested: "Start Requested",
  inProcess: "In Process",
  completionRequested: "Completion Requested",
  completed: "Completed",
};

const normalizeUserKey = (username: string) => username.trim().toLowerCase();
const normalizeTaskId = (taskId: TaskId) => String(taskId);

const getNow = () => new Date().toLocaleString();

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === "object" && value !== null && !Array.isArray(value);
};

const isPriority = (value: unknown): value is Priority => {
  return typeof value === "string" && priorities.includes(value as Priority);
};

const isTaskStatus = (value: unknown): value is TaskStatus => {
  return typeof value === "string" && taskStatuses.includes(value as TaskStatus);
};

const getStringValue = (value: unknown, fallback = "") => {
  return typeof value === "string" ? value : fallback;
};

const normalizeTaskRecord = (
  value: unknown,
  fallbackId: TaskId,
  fallbackAssignee: string
): Task | null => {
  if (!isRecord(value)) return null;
  if (typeof value.text !== "string" || !value.text.trim()) return null;

  const assignee =
    typeof value.assignee === "string" && value.assignee.trim()
      ? value.assignee.trim()
      : fallbackAssignee;
  const now = getNow();
  const createdAt = getStringValue(value.createdAt, now);
  const lastUpdatedAt =
    getStringValue(value.lastUpdatedAt) || getStringValue(value.updatedAt) || createdAt;

  return {
    id:
      (typeof value.id === "number" && Number.isFinite(value.id)) ||
      typeof value.id === "string"
        ? value.id
        : fallbackId,
    text: value.text.trim(),
    description: getStringValue(value.description).trim(),
    assignee,
    createdAt,
    startedAt: typeof value.startedAt === "string" ? value.startedAt : undefined,
    completedAt: typeof value.completedAt === "string" ? value.completedAt : undefined,
    lastUpdatedAt,
    dueDate: getStringValue(value.dueDate),
    priority: isPriority(value.priority) ? value.priority : "medium",
    status: isTaskStatus(value.status) ? value.status : "assigned",
  };
};

const normalizeImportedTask = (
  value: unknown,
  fallbackId: TaskId,
  fallbackAssignee: string
): Task | null => {
  return normalizeTaskRecord(value, fallbackId, fallbackAssignee);
};

const normalizeApiTask = (
  task: ApiTask,
  fallbackId: TaskId,
  fallbackAssignee: string
): Task | null => {
  return normalizeTaskRecord(task, fallbackId, fallbackAssignee);
};

const normalizeStoredTask = (task: Task): Task => {
  const now = getNow();

  return {
    ...task,
    description: task.description ?? "",
    lastUpdatedAt: task.lastUpdatedAt ?? task.createdAt ?? now,
  };
};

const bucketTasksByUser = (taskList: Task[]): TasksByUser => {
  return taskList.reduce<TasksByUser>((nextTasksByUser, task) => {
    const userKey = normalizeUserKey(task.assignee || ADMIN_USERNAME);

    nextTasksByUser[userKey] = [...(nextTasksByUser[userKey] ?? []), task];
    return nextTasksByUser;
  }, {});
};

const getTaskSortValue = (task: Task) => {
  if (typeof task.id === "number") return task.id;

  const createdTime = Date.parse(task.createdAt);
  return Number.isNaN(createdTime) ? 0 : createdTime;
};

const getHistoryLabel = (historyItem: ApiHistoryItem) => {
  if (typeof historyItem.message === "string" && historyItem.message.trim()) {
    return historyItem.message;
  }

  if (typeof historyItem.action === "string" && historyItem.action.trim()) {
    return historyItem.action.replaceAll("_", " ");
  }

  return "Updated task";
};


const getInitialTasksByUser = (): TasksByUser => {
  const savedTasksByUser = localStorage.getItem(USER_TASKS_KEY);

  if (savedTasksByUser) {
    try {
      const parsedTasksByUser = JSON.parse(savedTasksByUser) as TasksByUser;

      return Object.entries(parsedTasksByUser).reduce<TasksByUser>(
        (nextTasksByUser, [userKey, tasks]) => {
          nextTasksByUser[userKey] = Array.isArray(tasks)
            ? tasks.map((task) => normalizeStoredTask(task))
            : [];
          return nextTasksByUser;
        },
        {}
      );
    } catch {
      return {};
    }
  }

  const legacyTasks = localStorage.getItem(STORAGE_KEY);

  if (!legacyTasks) return {};

  try {
    const parsedLegacyTasks = JSON.parse(legacyTasks) as Task[];

    if (!Array.isArray(parsedLegacyTasks)) return {};

    return parsedLegacyTasks.reduce<TasksByUser>((nextTasksByUser, task) => {
      const normalizedTask = normalizeStoredTask(task);
      const userKey = normalizeUserKey(normalizedTask.assignee || ADMIN_USERNAME);

      nextTasksByUser[userKey] = [...(nextTasksByUser[userKey] ?? []), normalizedTask];
      return nextTasksByUser;
    }, {});
  } catch {
    return {};
  }
};

const App = () => {
  const [taskDraft, dispatchTaskDraft] = useReducer(
    taskDraftReducer,
    initialTaskDraft
  );
  const [tasksByUser, setTasksByUser] = useState<TasksByUser>(() => getInitialTasksByUser());
  const [search, setSearch] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("all");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortBy>("newest");
  const [editingTask, setEditingTask] = useState<EditingTask | null>(null);
  const [isOverInProcess, setIsOverInProcess] = useState<boolean>(false);
  const [isOverCompleted, setIsOverCompleted] = useState<boolean>(false);
  const { user: currentUser, logout: logoutUser } = useAuth();
  const [theme, setTheme] = useState<Theme>(() => {
    return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  });
  const [importMessage, setImportMessage] = useState<string>("");
  const [historyItems, setHistoryItems] = useState<ApiHistoryItem[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const currentUsername = currentUser ?? "";
  const currentUserKey = normalizeUserKey(currentUsername);
  const isAdmin = currentUserKey === ADMIN_USERNAME;
  const allTasks = Object.values(tasksByUser).flat();
  const tasks = isAdmin ? allTasks : tasksByUser[currentUserKey] ?? [];
  const assigneeOptions = Array.from(
    new Set(
      allTasks
        .map((task) => task.assignee)
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b))
    )
  );
  const historyByTask = useMemo(() => {
    return historyItems.reduce<Record<string, ApiHistoryItem[]>>(
      (nextHistoryByTask, historyItem) => {
        if (historyItem.entityType !== "task" || historyItem.entityId == null) {
          return nextHistoryByTask;
        }

        const taskId = normalizeTaskId(historyItem.entityId);
        nextHistoryByTask[taskId] = [
          ...(nextHistoryByTask[taskId] ?? []),
          historyItem,
        ];
        return nextHistoryByTask;
      },
      {}
    );
  }, [historyItems]);

  useEffect(() => {
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(USER_TASKS_KEY, JSON.stringify(tasksByUser));
  }, [tasksByUser]);

  const showToast = useCallback((message: string, type: Toast["type"] = "success") => {
    const id = Date.now();

    setToasts((currentToasts) => [...currentToasts, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((currentToasts) => currentToasts.filter((toast) => toast.id !== id));
    }, 2800);
  }, []);

  const refreshHistory = useCallback(async () => {
    const nextHistory = await getHistory();
    setHistoryItems(nextHistory);
  }, []);

  const addTaskToBuckets = (task: Task) => {
    const userKey = normalizeUserKey(task.assignee || ADMIN_USERNAME);

    setTasksByUser((currentTasksByUser) => ({
      ...currentTasksByUser,
      [userKey]: [...(currentTasksByUser[userKey] ?? []), task],
    }));
  };

  const replaceTaskInBuckets = (updatedTask: Task) => {
    setTasksByUser((currentTasksByUser) => {
      const nextTasksByUser: TasksByUser = {};
      let foundTask = false;

      Object.entries(currentTasksByUser).forEach(([userKey, userTasks]) => {
        userTasks.forEach((task) => {
          const nextTask =
            normalizeTaskId(task.id) === normalizeTaskId(updatedTask.id)
              ? updatedTask
              : task;
          const nextUserKey = normalizeUserKey(nextTask.assignee || userKey);

          if (normalizeTaskId(task.id) === normalizeTaskId(updatedTask.id)) {
            foundTask = true;
          }
          nextTasksByUser[nextUserKey] = [...(nextTasksByUser[nextUserKey] ?? []), nextTask];
        });
      });

      if (!foundTask) {
        const userKey = normalizeUserKey(updatedTask.assignee || ADMIN_USERNAME);
        nextTasksByUser[userKey] = [...(nextTasksByUser[userKey] ?? []), updatedTask];
      }

      return nextTasksByUser;
    });
  };

  useEffect(() => {
    if (!currentUser) return;

    let ignore = false;
    const socket = connectSocket();

    socket.on("task.created", (task: ApiTask) => {
      const normalizedTask = normalizeApiTask(task, Date.now(), currentUsername);
      if (normalizedTask) addTaskToBuckets(normalizedTask);
    });

    socket.on("task.updated", (task: ApiTask) => {
      const normalizedTask = normalizeApiTask(task, Date.now(), currentUsername);
      if (normalizedTask) replaceTaskInBuckets(normalizedTask);
    });

    Promise.all([getTasks(), getHistory()])
      .then(([apiTasks, apiHistory]) => {
        if (ignore) return;

        const nextTasks = apiTasks.reduce<Task[]>((validTasks, apiTask, index) => {
          const normalizedTask = normalizeApiTask(
            apiTask,
            Date.now() + index,
            currentUsername
          );

          return normalizedTask ? [...validTasks, normalizedTask] : validTasks;
        }, []);

        setTasksByUser(bucketTasksByUser(nextTasks));
        setHistoryItems(apiHistory);
      })
      .catch((error: unknown) => {
        if (ignore) return;

        showToast(
          error instanceof Error
            ? error.message
            : "Could not load backend task data.",
          "error"
        );
      });

    return () => {
      ignore = true;
      disconnectSocket();
    };
  }, [currentUser, currentUsername, showToast]);

  const deleteTaskFromBuckets = (taskId: TaskId) => {
    setTasksByUser((currentTasksByUser) =>
      Object.entries(currentTasksByUser).reduce<TasksByUser>(
        (nextTasksByUser, [userKey, userTasks]) => {
          const filteredTasks = userTasks.filter(
            (task) => normalizeTaskId(task.id) !== normalizeTaskId(taskId)
          );

          if (filteredTasks.length > 0) nextTasksByUser[userKey] = filteredTasks;
          return nextTasksByUser;
        },
        {}
      )
    );
  };

  const saveTaskUpdate = async (
    taskId: TaskId,
    updater: (task: Task) => Task,
    successMessage: string,
    successType: Toast["type"] = "info"
  ) => {
    const currentTask = allTasks.find(
      (task) => normalizeTaskId(task.id) === normalizeTaskId(taskId)
    );

    if (!currentTask) {
      showToast("Task not found.", "error");
      return false;
    }

    const nextTask = updater(currentTask);

    try {
      const savedTask = await updateApiTask(taskId, nextTask);
      const normalizedTask = normalizeApiTask(
        savedTask,
        nextTask.id,
        nextTask.assignee
      );

      replaceTaskInBuckets(normalizedTask ?? nextTask);
      await refreshHistory();
      showToast(successMessage, successType);
      return true;
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Task update failed.",
        "error"
      );
      return false;
    }
  };

  const toggleTheme = () => {
    setTheme((currentTheme) => (currentTheme === "light" ? "dark" : "light"));
  };

  const handleExportTasks = () => {
    const safeUserName = (currentUser || "tasks").replace(/[^a-z0-9-]/gi, "-");
    const fileName = `task-manager-${safeUserName}-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    const taskJson = JSON.stringify(tasks, null, 2);
    const blob = new Blob([taskJson], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setImportMessage(`Exported ${tasks.length} task${tasks.length === 1 ? "" : "s"}.`);
    showToast("Tasks exported", "success");
  };

  const handleImportButtonClick = () => {
    if (!isAdmin) {
      showToast("Only admin can import tasks.", "error");
      return;
    }

    fileInputRef.current?.click();
  };

  const handleImportTasks = (e: ChangeEvent<HTMLInputElement>) => {
    if (!isAdmin) {
      showToast("Only admin can import tasks.", "error");
      e.target.value = "";
      return;
    }

    const file = e.target.files?.[0];

    if (!file) return;

    const reader = new FileReader();

    reader.onload = async () => {
      try {
        const parsedTasks: unknown = JSON.parse(String(reader.result));

        if (!Array.isArray(parsedTasks)) {
          setImportMessage("Import failed. JSON must be an array of tasks.");
          showToast("Import failed", "error");
          return;
        }

        const existingIds = new Set(allTasks.map((task) => normalizeTaskId(task.id)));
        const importedTasks = parsedTasks.reduce<Task[]>((validTasks, importedTask, index) => {
          const normalizedTask = normalizeImportedTask(
            importedTask,
            Date.now() + index,
            currentUsername
          );

          if (!normalizedTask) return validTasks;

          const nextTask = {
            ...normalizedTask,
            assignee: isAdmin ? normalizedTask.assignee : currentUsername,
            id: existingIds.has(normalizeTaskId(normalizedTask.id))
              ? Date.now() + index
              : normalizedTask.id,
            lastUpdatedAt: getNow(),
          };

          existingIds.add(normalizeTaskId(nextTask.id));
          return [...validTasks, nextTask];
        }, []);

        if (importedTasks.length === 0) {
          setImportMessage("Import failed. No valid tasks were found in the file.");
          showToast("Import failed", "error");
          return;
        }

        const savedTasks = await Promise.all(
          importedTasks.map(async (task) => {
            const savedTask = await createApiTask(task);
            return normalizeApiTask(savedTask, task.id, task.assignee) ?? task;
          })
        );

        setTasksByUser((currentTasksByUser) => {
          const nextTasksByUser = { ...currentTasksByUser };

          savedTasks.forEach((task) => {
            const userKey = normalizeUserKey(task.assignee);
            nextTasksByUser[userKey] = [...(nextTasksByUser[userKey] ?? []), task];
          });

          return nextTasksByUser;
        });
        await refreshHistory();
        setImportMessage(
          `Imported ${savedTasks.length} task${savedTasks.length === 1 ? "" : "s"}.`
        );
        showToast("Tasks imported", "success");
      } catch {
        setImportMessage("Import failed. Choose a valid JSON file.");
        showToast("Import failed", "error");
      } finally {
        e.target.value = "";
      }
    };

    reader.onerror = () => {
      setImportMessage("Import failed. The file could not be read.");
      showToast("Import failed", "error");
      e.target.value = "";
    };

    reader.readAsText(file);
  };

  const assignedCount = tasks.filter((task) => task.status === "assigned").length;
  const inProcessCount = tasks.filter((task) => task.status === "inProcess").length;
  const completedCount = tasks.filter((task) => task.status === "completed").length;
  const progress =
    tasks.length === 0 ? 0 : Math.round((completedCount / tasks.length) * 100);

  const getDueState = (task: Task): DueState => {
    if (!task.dueDate || task.status === "completed") {
      return task.status === "completed" ? "completed" : "safe";
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const due = new Date(task.dueDate);
    due.setHours(0, 0, 0, 0);

    const daysUntilDue = Math.ceil((due.getTime() - today.getTime()) / 86400000);

    if (daysUntilDue < 0) return "overdue";
    if (daysUntilDue <= 2) return "soon";
    return "safe";
  };

  const getDueLabel = (task: Task) => {
    const dueState = getDueState(task);

    if (dueState === "completed") return "Completed";
    if (!task.dueDate) return "No due date";
    if (dueState === "overdue") return "Overdue";
    if (dueState === "soon") return "Due soon";
    return "Safe";
  };

  const getSortedTasks = (taskList: Task[]) => {
    return [...taskList].sort((a, b) => {
      if (sortBy === "oldest") return getTaskSortValue(a) - getTaskSortValue(b);
      if (sortBy === "az") return a.text.localeCompare(b.text);
      if (sortBy === "priority") return priorityRank[b.priority] - priorityRank[a.priority];
      if (sortBy === "dueDate") {
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
      }

      return getTaskSortValue(b) - getTaskSortValue(a);
    });
  };

  const filteredTasks = tasks.filter((task) => {
    const searchText = `${task.text} ${task.description} ${task.assignee} ${task.priority} ${task.status}`;
    const matchesSearch = searchText.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "all" || task.status === statusFilter;
    const matchesPriority = priorityFilter === "all" || task.priority === priorityFilter;
    const matchesAssignee = assigneeFilter === "all" || task.assignee === assigneeFilter;

    return matchesSearch && matchesStatus && matchesPriority && matchesAssignee;
  });

  const assignedTasks = getSortedTasks(
    filteredTasks.filter((task) => task.status === "assigned")
  );
  const processRequestedTasks = getSortedTasks(
    filteredTasks.filter((task) => task.status === "processRequested")
  );
  const inProcessTasks = getSortedTasks(
    filteredTasks.filter((task) => task.status === "inProcess")
  );
  const completionRequestedTasks = getSortedTasks(
    filteredTasks.filter((task) => task.status === "completionRequested")
  );
  const completedTasks = getSortedTasks(
    filteredTasks.filter((task) => task.status === "completed")
  );

  const handleDragStart = (e: DragEvent<HTMLTableRowElement>, id: TaskId) => {
    e.dataTransfer.setData("taskId", normalizeTaskId(id));
  };

  const handleDropStatus = async (e: DragEvent<HTMLElement>, status: TaskStatus) => {
    e.preventDefault();
    setIsOverInProcess(false);
    setIsOverCompleted(false);

    const taskId = e.dataTransfer.getData("taskId");

    if (!taskId) return;

    if (!isAdmin && status === "inProcess") {
      await handleRequestProcess(taskId);
      return;
    }

    if (!isAdmin && status === "completed") {
      showToast(
        "Task completion requires an admin approval request.",
        "error"
      );
      return;
    }

    await saveTaskUpdate(
      taskId,
      (task) => {
        const now = getNow();

        return {
          ...task,
          status,
          startedAt:
            status === "inProcess" && !task.startedAt ? now : task.startedAt,
          completedAt: status === "completed" ? now : undefined,
          lastUpdatedAt: now,
        };
      },
      status === "completed" ? "Task completed" : "Task updated",
      status === "completed" ? "success" : "info"
    );
  };

  const handleDragOver = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
  };

  const handleAddTask = async (e: FormEvent) => {
    e.preventDefault();

    if (!isAdmin) {
      showToast("Only admin can assign tasks", "error");
      return;
    }

    if (!taskDraft.todo.trim() || !taskDraft.assignee.trim()) return;

    const now = getNow();
    const newTask: Task = {
      id: Date.now(),
      text: taskDraft.todo.trim(),
      description: taskDraft.description.trim(),
      assignee: taskDraft.assignee.trim(),
      createdAt: now,
      lastUpdatedAt: now,
      dueDate: taskDraft.dueDate,
      priority: taskDraft.priority,
      status: "assigned",
    };
    const userKey = normalizeUserKey(newTask.assignee);

   try {
      const savedTask = await createApiTask(newTask);
      const normalizedTask = normalizeApiTask(savedTask, newTask.id, newTask.assignee);

      dispatchTaskDraft({ type: "reset" });
      await refreshHistory();
      showToast("Task created", "success");
    } catch (error) {
      
      setTasksByUser((currentTasksByUser) => ({
        ...currentTasksByUser,
        [userKey]: [...(currentTasksByUser[userKey] ?? []), newTask],
      }));
      dispatchTaskDraft({ type: "reset" });
      showToast(
        error instanceof Error
          ? error.message
          : "Task saved locally but did not reach the backend.",
        "error"
      );
    }
  };

  const handleDeleteTask = async (id: TaskId) => {
    if (!isAdmin) {
      showToast("Only admin can delete tasks.", "error");
      return;
    }

    try {
      await deleteApiTask(id);
      deleteTaskFromBuckets(id);
      await refreshHistory();
      showToast("Task deleted", "info");
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Task delete failed.",
        "error"
      );
    }
  };

  const handleRequestProcess = async (id: TaskId) => {
    await saveTaskUpdate(
      id,
      (task) => ({
        ...task,
        status: "processRequested",
        completedAt: undefined,
        lastUpdatedAt: getNow(),
      }),
      "Start requested. Waiting for admin approval.",
      "info"
    );
  };

  const handleRequestCompletion = async (id: TaskId) => {
    await saveTaskUpdate(
      id,
      (task) => ({
        ...task,
        status: "completionRequested",
        lastUpdatedAt: getNow(),
      }),
      "Completion requested. Waiting for admin approval.",
      "info"
    );
  };

  const handleApproveCompletion = async (id: TaskId) => {
    await saveTaskUpdate(
      id,
      (task) => ({
        ...task,
        status: "completed",
        completedAt: getNow(),
        lastUpdatedAt: getNow(),
      }),
      "Task completed",
      "success"
    );
  };

  const handleClearCompleted = async () => {
    if (!isAdmin) {
      showToast("Only admin can clear completed tasks.", "error");
      return;
    }

    const completedTaskIds = tasks
      .filter((task) => task.status === "completed")
      .map((task) => task.id);

    if (completedTaskIds.length === 0) return;

    try {
      await Promise.all(completedTaskIds.map((taskId) => deleteApiTask(taskId)));

      setTasksByUser((currentTasksByUser) =>
        Object.entries(currentTasksByUser).reduce<TasksByUser>(
          (nextTasksByUser, [userKey, userTasks]) => {
            const filteredTasks = userTasks.filter(
              (task) => task.status !== "completed"
            );

            if (filteredTasks.length > 0) nextTasksByUser[userKey] = filteredTasks;
            return nextTasksByUser;
          },
          {}
        )
      );
      await refreshHistory();
      showToast("Completed tasks cleared", "info");
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Could not clear completed tasks.",
        "error"
      );
    }
  };

  const handleStartEdit = (task: Task) => {
    if (!isAdmin) {
      showToast("Only admin can edit tasks.", "error");
      return;
    }

    setEditingTask({
      id: task.id,
      text: task.text,
      description: task.description,
      assignee: task.assignee,
      priority: task.priority,
      dueDate: task.dueDate,
    });
  };

  const handleSaveEdit = async () => {
    if (!editingTask || !editingTask.text.trim()) return;

    if (!isAdmin) {
      showToast("Only admin can edit tasks.", "error");
      setEditingTask(null);
      return;
    }

    const didSave = await saveTaskUpdate(
      editingTask.id,
      (task) => {
        const nextAssignee = isAdmin ? editingTask.assignee.trim() : task.assignee;

        return {
          ...task,
          text: editingTask.text.trim(),
          description: editingTask.description.trim(),
          assignee: nextAssignee || task.assignee,
          priority: editingTask.priority,
          dueDate: editingTask.dueDate,
          lastUpdatedAt: getNow(),
        };
      },
      "Task updated",
      "success"
    );

    if (didSave) setEditingTask(null);
  };

  const handleCancelEdit = () => {
    setEditingTask(null);
  };

  const handleMoveToAssigned = async (id: TaskId) => {
    await saveTaskUpdate(
      id,
      (task) => ({
        ...task,
        status: "assigned",
        completedAt: undefined,
        lastUpdatedAt: getNow(),
      }),
      "Task updated",
      "info"
    );
  };

  const handleMoveToInProcess = async (id: TaskId) => {
    if (!isAdmin) {
      await handleRequestProcess(id);
      return;
    }

    await saveTaskUpdate(
      id,
      (task) => {
        const now = getNow();

        return {
          ...task,
          status: "inProcess",
          startedAt: task.startedAt ?? now,
          completedAt: undefined,
          lastUpdatedAt: now,
        };
      },
      "Task updated",
      "info"
    );
  };

  const handleMoveToCompleted = async (id: TaskId) => {
    if (!isAdmin) {
      await handleRequestCompletion(id);
      return;
    }

    await saveTaskUpdate(
      id,
      (task) => ({
        ...task,
        status: "completed",
        completedAt: getNow(),
        lastUpdatedAt: getNow(),
      }),
      "Task completed",
      "success"
    );
  };

  const renderTaskRows = (
    taskList: Task[],
    emptyText: string,
    actions: (task: Task) => ReactNode
  ) => {
    if (taskList.length === 0) {
      return (
        <tr>
          <td colSpan={9}>{emptyText}</td>
        </tr>
      );
    }

    return taskList.map((task, index) => {
      const dueState = getDueState(task);
      const isEditing = editingTask?.id === task.id;
      const taskHistory = [...(historyByTask[normalizeTaskId(task.id)] ?? [])]
        .filter(
          (historyItem) =>
            historyItem.action !== "created" && historyItem.action !== "updated"
        )
        .sort(
          (a, b) =>
            Date.parse(b.createdAt ?? "") - Date.parse(a.createdAt ?? "")
        )
        .slice(0, 3);

      const canDragTask =
        isAdmin ||
        (normalizeUserKey(task.assignee) === currentUserKey &&
          (task.status === "assigned" || task.status === "inProcess"));

      return (
        <tr
          key={task.id}
          className={`task-row task-row--${dueState}`}
          draggable={canDragTask}
          onDragStart={(e) => handleDragStart(e, task.id)}
        >
          <td>{index + 1}</td>
          <td>
            {isEditing ? (
              <input
                className="edit-task-input"
                type="text"
                value={editingTask.text}
                onChange={(e) =>
                  setEditingTask({ ...editingTask, text: e.target.value })
                }
              />
            ) : (
              task.text
            )}
          </td>
          <td>
            {isEditing ? (
              <textarea
                className="edit-task-input edit-task-input--textarea"
                value={editingTask.description}
                onChange={(e) =>
                  setEditingTask({ ...editingTask, description: e.target.value })
                }
              />
            ) : (
              task.description || "No description"
            )}
          </td>
          <td>
            {isEditing && isAdmin ? (
              <input
                className="edit-task-input"
                type="text"
                value={editingTask.assignee}
                onChange={(e) =>
                  setEditingTask({ ...editingTask, assignee: e.target.value })
                }
              />
            ) : (
              task.assignee || "Unassigned"
            )}
          </td>
          <td>
            {isEditing ? (
              <select
                className="edit-task-input"
                value={editingTask.priority}
                onChange={(e) =>
                  setEditingTask({
                    ...editingTask,
                    priority: e.target.value as Priority,
                  })
                }
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            ) : (
              <span className={`priority-badge priority-badge--${task.priority}`}>
                {task.priority}
              </span>
            )}
          </td>
          <td>
            {isEditing ? (
              <input
                className="edit-task-input"
                type="date"
                value={editingTask.dueDate}
                onChange={(e) =>
                  setEditingTask({ ...editingTask, dueDate: e.target.value })
                }
              />
            ) : (
              <>
                <span>{task.dueDate || "No due date"}</span>
                <span className={`due-badge due-badge--${dueState}`}>
                  {getDueLabel(task)}
                </span>
              </>
            )}
          </td>
          <td>
            <div className="task-history">
              {taskHistory.length > 0 ? (
                taskHistory.map((historyItem, index) => (
                  <div
                    key={`${historyItem.id ?? index}-${index}`}
                    className="task-history__item"
                  >
                    <span>{getHistoryLabel(historyItem)}</span>
                    {historyItem.createdAt ? (
                      <small>{new Date(historyItem.createdAt).toLocaleDateString()}</small>
                    ) : null}
                  </div>
                ))
              ) : (
                <span>No recent changes</span>
              )}
            </div>
          </td>
          <td>{statusLabels[task.status]}</td>
          <td>
            {isEditing ? (
              <div className="task-actions">
                <button
                  type="button"
                  className="task-action task-action--edit"
                  onClick={handleSaveEdit}
                >
                  Save
                </button>

                <button
                  type="button"
                  className="task-action task-action--delete"
                  onClick={handleCancelEdit}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="task-actions">{actions(task)}</div>
            )}
          </td>
        </tr>
      );
    });
  };

  if (!currentUser) {
    return <AuthPage theme={theme} onToggleTheme={toggleTheme} />;
  }

  return (
    <div className={`App App--${theme}`}>
      <div className="toast-stack" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast--${toast.type}`}>
            {toast.message}
          </div>
        ))}
      </div>

      <nav className="navbar">
        <div className="navbar__brand">
          <span className="navbar__logo">TM</span>
          <span>Task Manager</span>
        </div>

        <div className="navbar__user">
          <span className="navbar__avatar">{currentUser.charAt(0).toUpperCase()}</span>
          <span className="navbar__username">
            {currentUser}
            {isAdmin ? " (admin)" : ""}
          </span>
          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
          >
            {theme === "light" ? "Dark" : "Light"}
          </button>
          <button type="button" onClick={logoutUser}>
            Log Out
          </button>
        </div>
      </nav>

      <main className="task-panel">
        <header className="page-header">
          <span className="page-header__eyebrow">
            {isAdmin ? "Admin Workspace" : "My Workspace"}
          </span>
          <h1 className="heading">Tasks</h1>
          <p>
            {isAdmin
              ? "Assign work, track progress, and manage every user's task board."
              : "Track the tasks assigned to you and move work from idea to done."}
          </p>
        </header>

        {isAdmin ? (
          <InputField
            todo={taskDraft.todo}
            setTodo={(value) =>
              dispatchTaskDraft({ type: "field/set", field: "todo", value })
            }
            description={taskDraft.description}
            setDescription={(value) =>
              dispatchTaskDraft({
                type: "field/set",
                field: "description",
                value,
              })
            }
            priority={taskDraft.priority}
            setPriority={(value) =>
              dispatchTaskDraft({ type: "priority/set", value })
            }
            dueDate={taskDraft.dueDate}
            setDueDate={(value) =>
              dispatchTaskDraft({ type: "field/set", field: "dueDate", value })
            }
            assignee={taskDraft.assignee}
            setAssignee={(value) =>
              dispatchTaskDraft({ type: "field/set", field: "assignee", value })
            }
            handleAddTask={handleAddTask}
          />
        ) : (
          <div className="admin-notice">Only admin can create and assign tasks.</div>
        )}

        <div className="task-stats">
          <span>{assignedCount} assigned</span>
          <span>{inProcessCount} in process</span>
          <span>{completedCount} completed</span>
          <span>{tasks.length} total</span>
          <span>{progress}% complete</span>
        </div>

        <div className="progress-bar">
          <div className="progress-bar__fill" style={{ width: `${progress}%` }} />
        </div>

        <div className="task-controls task-controls--advanced">
          <input
            className="search-box"
            type="text"
            placeholder="Search title, description, people, priority..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            className="sort-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
          >
            <option value="all">All statuses</option>
            <option value="assigned">Assigned</option>
            <option value="processRequested">Start requested</option>
            <option value="inProcess">In process</option>
            <option value="completionRequested">Pending approval</option>
            <option value="completed">Completed</option>
          </select>

          <select
            className="sort-select"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as PriorityFilter)}
          >
            <option value="all">All priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>

          <select
            className="sort-select"
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
          >
            <option value="all">All assignees</option>
            {assigneeOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>

          <select
            className="sort-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortBy)}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="az">A-Z</option>
            <option value="priority">Priority</option>
            <option value="dueDate">Due date</option>
          </select>
        </div>

        <div className="import-export">
          <div className="import-export__actions">
            <button type="button" className="utility-button" onClick={handleExportTasks}>
              Export JSON
            </button>

            {isAdmin && (
              <button type="button" className="utility-button" onClick={handleImportButtonClick}>
                Import JSON
              </button>
            )}
          </div>

          <input
            ref={fileInputRef}
            className="file-input"
            type="file"
            accept="application/json,.json"
            onChange={handleImportTasks}
          />

          {importMessage && <p className="import-export__message">{importMessage}</p>}
        </div>

        <section className="task-section">
          <h2>Assigned Tasks ({assignedTasks.length})</h2>

          <table className="task-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Title</th>
                <th>Description</th>
                <th>Assigned To</th>
                <th>Priority</th>
                <th>Due</th>
                <th>History</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {renderTaskRows(assignedTasks, "No assigned tasks yet.", (task) => (
                <>
                  {isAdmin && (
                    <button
                      type="button"
                      className="task-action task-action--edit"
                      onClick={() => handleStartEdit(task)}
                    >
                      Edit
                    </button>
                  )}

                  <button
                    type="button"
                    className="task-action task-action--move"
                    onClick={() => handleMoveToInProcess(task.id)}
                  >
                    {isAdmin ? "Start" : "Request start"}
                  </button>

                  {isAdmin && (
                    <button
                      type="button"
                      className="task-action task-action--delete"
                      onClick={() => handleDeleteTask(task.id)}
                    >
                      Delete
                    </button>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </section>

        <section className="task-section task-section--pending">
          <h2>Start Requests ({processRequestedTasks.length})</h2>

          <table className="task-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Title</th>
                <th>Description</th>
                <th>Assigned To</th>
                <th>Priority</th>
                <th>Due</th>
                <th>History</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {renderTaskRows(processRequestedTasks, "No start requests.", (task) => (
                <>
                  {isAdmin && (
                    <button
                      type="button"
                      className="task-action task-action--edit"
                      onClick={() => handleStartEdit(task)}
                    >
                      Edit
                    </button>
                  )}

                  <button
                    type="button"
                    className="task-action task-action--edit"
                    onClick={() => handleMoveToAssigned(task.id)}
                  >
                    Undo request
                  </button>

                  {isAdmin && (
                    <button
                      type="button"
                      className="task-action task-action--move"
                      onClick={() => handleMoveToInProcess(task.id)}
                    >
                      Approve
                    </button>
                  )}

                  {isAdmin && (
                    <button
                      type="button"
                      className="task-action task-action--delete"
                      onClick={() => handleDeleteTask(task.id)}
                    >
                      Delete
                    </button>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </section>

        <section
          className={`task-section task-section--in-process ${
            isOverInProcess ? "task-section--over" : ""
          }`}
          onDrop={(e) => handleDropStatus(e, "inProcess")}
          onDragOver={handleDragOver}
          onDragEnter={() => setIsOverInProcess(true)}
          onDragLeave={() => setIsOverInProcess(false)}
        >
          <h2>In Process ({inProcessTasks.length})</h2>

          <table className="task-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Title</th>
                <th>Description</th>
                <th>Assigned To</th>
                <th>Priority</th>
                <th>Due</th>
                <th>History</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {renderTaskRows(inProcessTasks, "Drop tasks in process here.", (task) => (
                <>
                  {isAdmin && (
                    <button
                      type="button"
                      className="task-action task-action--edit"
                      onClick={() => handleStartEdit(task)}
                    >
                      Edit
                    </button>
                  )}

                  {isAdmin && (
                    <button
                      type="button"
                      className="task-action task-action--edit"
                      onClick={() => handleMoveToAssigned(task.id)}
                    >
                      Back
                    </button>
                  )}

                  <button
                    type="button"
                    className="task-action task-action--move"
                    onClick={() => handleMoveToCompleted(task.id)}
                  >
                    {isAdmin ? "Complete" : "Request completion"}
                  </button>

                  {isAdmin && (
                    <button
                      type="button"
                      className="task-action task-action--delete"
                      onClick={() => handleDeleteTask(task.id)}
                    >
                      Delete
                    </button>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </section>

        <section className="task-section task-section--pending">
          <h2>Completion Requests ({completionRequestedTasks.length})</h2>

          <table className="task-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Title</th>
                <th>Description</th>
                <th>Assigned To</th>
                <th>Priority</th>
                <th>Due</th>
                <th>History</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {renderTaskRows(completionRequestedTasks, "No completion requests.", (task) => (
                <>
                  {isAdmin && (
                    <button
                      type="button"
                      className="task-action task-action--edit"
                      onClick={() => handleStartEdit(task)}
                    >
                      Edit
                    </button>
                  )}

                  <button
                    type="button"
                    className="task-action task-action--edit"
                    onClick={() => handleMoveToInProcess(task.id)}
                  >
                    Undo request
                  </button>

                  {isAdmin ? (
                    <button
                      type="button"
                      className="task-action task-action--move"
                      onClick={() => handleApproveCompletion(task.id)}
                    >
                      Approve
                    </button>
                  ) : null}

                  {isAdmin && (
                    <button
                      type="button"
                      className="task-action task-action--delete"
                      onClick={() => handleDeleteTask(task.id)}
                    >
                      Delete
                    </button>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </section>

        <section
          className={`task-section task-section--completed ${
            isOverCompleted ? "task-section--over" : ""
          }`}
          onDrop={isAdmin ? (e) => handleDropStatus(e, "completed") : undefined}
          onDragOver={handleDragOver}
          onDragEnter={() => setIsOverCompleted(true)}
          onDragLeave={() => setIsOverCompleted(false)}
        >
          <div className="task-section-header">
            <h2>Completed Tasks ({completedTasks.length})</h2>

            {isAdmin && (
              <button
                type="button"
                className="clear-completed"
                onClick={handleClearCompleted}
                disabled={completedCount === 0}
              >
                Clear Completed
              </button>
            )}
          </div>

          <table className="task-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Title</th>
                <th>Description</th>
                <th>Assigned To</th>
                <th>Priority</th>
                <th>Due</th>
                <th>History</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {renderTaskRows(completedTasks, "Drop completed tasks here.", (task) => (
                <>
                  {isAdmin && (
                    <button
                      type="button"
                      className="task-action task-action--edit"
                      onClick={() => handleStartEdit(task)}
                    >
                      Edit
                    </button>
                  )}

                  {isAdmin && (
                    <button
                      type="button"
                      className="task-action task-action--edit"
                      onClick={() => handleMoveToInProcess(task.id)}
                    >
                      Undo
                    </button>
                  )}

                  {isAdmin && (
                    <button
                      type="button"
                      className="task-action task-action--delete"
                      onClick={() => handleDeleteTask(task.id)}
                    >
                      Delete
                    </button>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </section>
      </main>
    </div>
  );
};

export default App;
