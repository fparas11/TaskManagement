export async function resolveListAccess(pool, { listId, userId }) {
  const ownerRow = await pool.query(
    `SELECT owner_id FROM lists WHERE id = $1`,
    [listId]
  );

  if (ownerRow.rowCount === 0) {
    return { exists: false, role: null };
  }

  if (ownerRow.rows[0].owner_id === userId) {
    return { exists: true, role: "owner" };
  }

  const memberRow = await pool.query(
    `SELECT role FROM list_members WHERE list_id = $1 AND user_id = $2`,
    [listId, userId]
  );

  if (memberRow.rowCount === 0) {
    return { exists: true, role: null };
  }

  return { exists: true, role: memberRow.rows[0].role };
}
