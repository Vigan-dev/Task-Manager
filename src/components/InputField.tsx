import type { FormEvent } from "react";
import "./styles.css";

type Priority = "low" | "medium" | "high" | "critical";

interface Props {
  todo: string;
  setTodo: (value: string) => void;
  description: string;
  setDescription: (value: string) => void;
  priority: Priority;
  setPriority: (value: Priority) => void;
  dueDate: string;
  setDueDate: (value: string) => void;
  assignee: string;
  setAssignee: (value: string) => void;
  handleAddTask: (e: FormEvent) => void;
}

const InputField = ({
  todo,
  setTodo,
  description,
  setDescription,
  priority,
  setPriority,
  dueDate,
  setDueDate,
  assignee,
  setAssignee,
  handleAddTask,
}: Props) => {
  return (
    <form className="input" onSubmit={handleAddTask}>
      <input
        type="text"
        placeholder="Task title"
        className="input__box"
        value={todo}
        onChange={(e) => setTodo(e.target.value)}
      />

      <textarea
        placeholder="Task description"
        className="input__box input__textarea"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />

      <input
        type="text"
        placeholder="Assign to"
        className="input__box input__box--assignee"
        value={assignee}
        onChange={(e) => setAssignee(e.target.value)}
      />

      <select
        className="input__select"
        value={priority}
        onChange={(e) => setPriority(e.target.value as Priority)}
      >
        <option value="low">Low</option>
        <option value="medium">Medium</option>
        <option value="high">High</option>
        <option value="critical">Critical</option>
      </select>

      <input
        className="input__date"
        type="date"
        value={dueDate}
        onChange={(e) => setDueDate(e.target.value)}
      />

      <button
        className="input__submit"
        type="submit"
        disabled={!todo.trim() || !assignee.trim()}
      >
        Go
      </button>
    </form>
  );
};

export default InputField;
