import { Alert } from 'react-native';
import { useTaskStore, type CreateTaskResult, type TaskCreateInput } from '../stores/taskStore';

/**
 * Creates a task, and on failure offers "Try again" until it saves or the
 * user cancels. Resolves with the final result, so a caller can tell a saved
 * task from a cancelled one.
 *
 * Shared by the task form (useTaskForm) and onboarding's "Plan your first
 * task", so both fail the same way.
 */
export async function createTaskWithRetry(data: TaskCreateInput): Promise<CreateTaskResult> {
  const result = await useTaskStore.getState().createTask(data);
  if (!result.error) return result;
  return new Promise((resolve) => {
    Alert.alert('Task not saved', result.error ?? undefined, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(result) },
      { text: 'Try again', onPress: () => { void createTaskWithRetry(data).then(resolve); } },
    ], { onDismiss: () => resolve(result) });
  });
}
