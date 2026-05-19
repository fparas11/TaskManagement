import { ApiError } from "../../api/httpClient.js";

export function mapSharingError(error) {
  if (!(error instanceof ApiError)) {
    return error?.message || "Request failed";
  }
  const message = error.message || "";
  if (error.status === 404 && message.includes("User to share with not found")) {
    return "No user with that email.";
  }
  if (error.status === 400 && message.includes("Owner is already a member")) {
    return "You can't share a list with yourself.";
  }
  if (
    error.status === 403 &&
    (message.includes("Only owner can share list") ||
      message.includes("Only owner can remove list members") ||
      message.includes("Only owner can update member role"))
  ) {
    return "Only the owner can change members.";
  }
  return message || "Request failed";
}

export function createMembersStore() {
  let listId = null;
  let members = [];
  let loading = false;
  let error = null;
  let busy = false;
  const listeners = new Set();

  function emit() {
    for (const fn of listeners) {
      try {
        fn();
      } catch (err) {
        console.error("[membersStore] listener failed", err);
      }
    }
  }

  return {
    getListId() {
      return listId;
    },
    getAll() {
      return members.slice();
    },
    isLoading() {
      return loading;
    },
    getError() {
      return error;
    },
    isBusy() {
      return busy;
    },
    clear() {
      listId = null;
      members = [];
      loading = false;
      error = null;
      busy = false;
      emit();
    },
    clearError() {
      if (!error) return;
      error = null;
      emit();
    },
    async load(api, targetListId) {
      listId = targetListId;
      loading = true;
      error = null;
      emit();
      try {
        const result = await api.request(
          `/api/sharing/lists/${encodeURIComponent(targetListId)}/members`
        );
        if (listId !== targetListId) return;
        members = result?.members || [];
      } catch (err) {
        if (listId !== targetListId) return;
        members = [];
        error = mapSharingError(err);
      } finally {
        if (listId === targetListId) {
          loading = false;
          emit();
        }
      }
    },
    async addMember(api, targetListId, email) {
      busy = true;
      error = null;
      emit();
      try {
        await api.request(`/api/sharing/lists/${encodeURIComponent(targetListId)}/members`, {
          method: "POST",
          body: JSON.stringify({ email })
        });
        // Wait for membership.updated; load() is called as a fallback from the UI layer.
      } catch (err) {
        error = mapSharingError(err);
        throw err;
      } finally {
        busy = false;
        emit();
      }
    },
    async removeMember(api, targetListId, userId) {
      busy = true;
      error = null;
      emit();
      try {
        await api.request(
          `/api/sharing/lists/${encodeURIComponent(targetListId)}/members/${encodeURIComponent(userId)}`,
          { method: "DELETE" }
        );
      } catch (err) {
        error = mapSharingError(err);
        throw err;
      } finally {
        busy = false;
        emit();
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}
