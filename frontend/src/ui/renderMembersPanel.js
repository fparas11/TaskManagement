import { styles, escapeHtml } from "./styles.js";

function roleBadgeStyle(role) {
  return role === "owner" ? styles.badgeOwner : styles.badgeCollab;
}

export function renderMembersPanelHtml({ list, members, loading, membersError, busy }) {
  const isOwner = list.access_role === "owner";

  let memberRows = "";
  if (loading) {
    memberRows = `<p style="${styles.muted}">Loading members…</p>`;
  } else if (members.length === 0) {
    memberRows = `<p style="${styles.muted}">No members found.</p>`;
  } else {
    memberRows = members
      .map((member) => {
        const displayName = (member.displayName || "").trim() || member.email;
        const canRemove = isOwner && member.role !== "owner";
        // Role updates can be added here if the backend role enum grows beyond owner/collaborator.
        return `
          <div style="${styles.listItem}">
            <div>
              <div><strong>${escapeHtml(member.email)}</strong></div>
              <div style="${styles.muted}">${escapeHtml(displayName)}</div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <span style="${styles.badge} ${roleBadgeStyle(member.role)}">${escapeHtml(member.role)}</span>
              ${
                canRemove
                  ? `<button type="button" data-action="remove-member" data-user-id="${escapeHtml(member.userId)}" style="${styles.buttonDanger}" ${busy ? "disabled" : ""}>Remove</button>`
                  : ""
              }
            </div>
          </div>
        `;
      })
      .join("");
  }

  const addForm = isOwner
    ? `
      <form id="addMemberForm" style="margin-top:12px;">
        <h4 style="margin:0 0 8px;">Add member by email</h4>
        <div style="${styles.formRow}">
          <input id="memberEmail" type="email" placeholder="collaborator@example.com" required style="${styles.input}" ${busy ? "disabled" : ""} />
          <button type="submit" style="${styles.button}" ${busy ? "disabled" : ""}>Add</button>
        </div>
      </form>
    `
    : "";

  return `
    <section id="membersPanel" style="${styles.card}">
      <h3 style="margin-top:0;">Members</h3>
      ${membersError ? `<div style="${styles.errorBox}">${escapeHtml(membersError)}</div>` : ""}
      ${memberRows}
      ${addForm}
    </section>
  `;
}

export function bindMembersPanel(container, { list, membersStore, api, loadMembers }) {
  const panel = container.querySelector("#membersPanel");
  if (!panel) return;

  const form = panel.querySelector("#addMemberForm");
  if (form) {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (membersStore.isBusy()) return;
      const emailInput = panel.querySelector("#memberEmail");
      const email = emailInput?.value.trim();
      if (!email) return;
      membersStore.clearError();
      try {
        await membersStore.addMember(api, list.id, email);
        emailInput.value = "";
        await loadMembers();
      } catch {
        // Error is stored on membersStore and shown in the panel.
      }
    });
  }

  panel.querySelectorAll("[data-action='remove-member']").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (membersStore.isBusy()) return;
      const userId = btn.getAttribute("data-user-id");
      const member = membersStore.getAll().find((m) => m.userId === userId);
      const label = member?.email || "this member";
      if (!window.confirm(`Remove ${label} from this list?`)) return;
      membersStore.clearError();
      try {
        await membersStore.removeMember(api, list.id, userId);
        await loadMembers();
      } catch {
        // Error surfaced via membersStore.
      }
    });
  });
}
