import { useState } from 'react';

export default function AuthorManager({
  authors,
  submitting,
  busyAuthorId,
  error,
  canManage,
  onAddAuthor,
  onUpdateAuthor,
  onDeleteAuthor,
}) {
  const [name, setName] = useState('');
  const [born, setBorn] = useState('');
  // Only admins (canManage) see Edit and Delete. The server checks the role
  // again, and its 403 message is shown in the error box if it ever refuses.
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editBorn, setEditBorn] = useState('');

  function startEdit(author) {
    setEditingId(author.id);
    setEditName(author.name);
    setEditBorn(author.born ? String(author.born) : '');
  }

  async function handleEditSubmit(e) {
    e.preventDefault();
    const payload = {
      name: editName,
      born: editBorn.trim() === '' ? null : Number(editBorn),
    };
    const ok = await onUpdateAuthor(editingId, payload);
    if (ok) {
      setEditingId(null);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;

    const payload = { name };
    if (born.trim() !== '') {
      payload.born = Number(born);
    }

    const ok = await onAddAuthor(payload);
    if (ok) {
      setName('');
      setBorn('');
    }
  }

  return (
    <section aria-label="Authors">
      <h2>Authors</h2>

      {error && (
        <div role="alert">
          <strong>Error:</strong> {error.message}
          {error.details?.length > 0 && (
            <ul>
              {error.details.map((d, i) => (
                <li key={`${i}-${d}`}>{d}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div>
          <label htmlFor="author-name">Name: </label>
          <input
            id="author-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={submitting}
            required
          />
        </div>
        <div>
          <label htmlFor="author-born">Born (optional): </label>
          <input
            id="author-born"
            type="number"
            value={born}
            onChange={(e) => setBorn(e.target.value)}
            disabled={submitting}
          />
        </div>
        <button type="submit" disabled={submitting}>
          {submitting ? 'Saving...' : 'Add Author'}
        </button>
      </form>

      {authors.length === 0 ? (
        <p>No authors yet.</p>
      ) : (
        <ul>
          {authors.map((a) =>
            editingId === a.id ? (
              <li key={a.id}>
                <form onSubmit={handleEditSubmit}>
                  <label htmlFor="edit-author-name">Name: </label>
                  <input
                    id="edit-author-name"
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    disabled={busyAuthorId === a.id}
                    required
                  />{' '}
                  <label htmlFor="edit-author-born">Born: </label>
                  <input
                    id="edit-author-born"
                    type="number"
                    value={editBorn}
                    onChange={(e) => setEditBorn(e.target.value)}
                    disabled={busyAuthorId === a.id}
                  />{' '}
                  <button type="submit" disabled={busyAuthorId === a.id}>
                    {busyAuthorId === a.id ? 'Saving...' : 'Save'}
                  </button>{' '}
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    disabled={busyAuthorId === a.id}
                  >
                    Cancel
                  </button>
                </form>
              </li>
            ) : (
              <li key={a.id}>
                {a.name}
                {a.born ? ` (born ${a.born})` : ''}
                {canManage && (
                  <>
                    {' '}
                    <button
                      type="button"
                      disabled={busyAuthorId === a.id}
                      onClick={() => startEdit(a)}
                    >
                      Edit
                    </button>{' '}
                    <button
                      type="button"
                      disabled={busyAuthorId === a.id}
                      onClick={() => onDeleteAuthor(a.id)}
                    >
                      {busyAuthorId === a.id ? 'Working...' : 'Delete'}
                    </button>
                  </>
                )}
              </li>
            )
          )}
        </ul>
      )}
    </section>
  );
}