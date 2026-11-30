import { useState } from 'react';

export default function AuthorManager({
  authors,
  submitting,
  busyAuthorId,
  error,
  onAddAuthor,
  onDeleteAuthor,
}) {
  const [name, setName] = useState('');
  const [born, setBorn] = useState('');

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
          {authors.map((a) => (
            <li key={a.id}>
              {a.name}
              {a.born ? ` (born ${a.born})` : ''}{' '}
              <button
                type="button"
                disabled={busyAuthorId === a.id}
                onClick={() => onDeleteAuthor(a.id)}
              >
                {busyAuthorId === a.id ? 'Working...' : 'Delete'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}